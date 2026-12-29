/**
 * A human head as one smooth surface, for the hologram of JARVIS and the face
 * under Batman's cowl. Units are those of the agent drawings: x to the right,
 * y up (so negative), z towards the viewer, about 84 high.
 */
import { BufferAttribute, BufferGeometry } from 'three';

/** Smooth curve through [y, value] pairs. */
const profile = (list) => (y) => {
    if (y <= list[0][0]) return list[0][1];
    for (let i = 0; i < list.length - 1; i++) {
        const [a, va] = list[i];
        const [b, vb] = list[i + 1];
        if (y > b) continue;
        const prev = list[i - 1] ?? list[i];
        const next = list[i + 2] ?? list[i + 1];
        const t = (y - a) / (b - a);
        const ma = ((vb - prev[1]) / (b - prev[0])) * (b - a);
        const mb = ((next[1] - va) / (next[0] - a)) * (b - a);
        const t2 = t * t;
        const t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * va + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * vb + (t3 - t2) * mb;
    }
    return list[list.length - 1][1];
};

const wide = profile([[8, 0], [9, 8], [13, 17], [20, 24], [30, 28.5], [40, 29.5], [48, 29], [56, 28.4], [64, 27], [72, 24.4], [79, 19.5], [85, 13], [89, 7], [91, 0]]);
const front = profile([[8, 0], [9, 9], [13, 18.5], [20, 26], [30, 30.5], [38, 32], [43, 32], [48, 29.5], [56, 29.5], [64, 30], [70, 30.5], [74, 29.5], [79, 30], [84, 28], [88, 20], [91, 6]]);
const back = profile([[8, 0], [9, 10], [13, 22], [20, 31], [30, 37], [42, 38], [54, 34], [64, 27], [74, 19], [84, 12], [91, 4]]);
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

/** @returns {number[]} x, y (down) and z of the skin at an angle around the neck; 0 looks forward */
export const skin = (angle, y) => {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const x = wide(y) * Math.sign(s) * Math.abs(s) ** 0.88;
    let z = (c > 0 ? front(y) : back(y)) * Math.sign(c) * Math.abs(c) ** 0.8;
    if (c > 0) {
        const a = Math.abs(x);
        const nose = y < 60 ? Math.max(0, (y - 42) / 18) ** 1.4 : Math.max(0, 1 - (y - 60) / 4.5);
        z += 9.5 * nose * Math.exp(-((a / (2.6 + nose * 1.7)) ** 2)); // nose
        z += 2.4 * bump(a, y, 4.2, 61, 2, 2.6);
        z += 2.6 * bump(a, y, 11, 41.5, 8, 3); // brow
        z -= 5.4 * bump(a, y, 11.5, 48.5, 6.2, 4.4); // eye sockets
        z += 2.4 * bump(a, y, 11.8, 49, 4, 2.6); // eyes
        z += 2.6 * bump(a, y, 16, 58, 7, 6); // cheekbones
        z -= 1.6 * bump(a, y, 14, 69, 6, 6);
        z += 2.6 * bump(a, y, 0, 70.4, 7, 1.7) + 2.9 * bump(a, y, 0, 74.4, 6, 1.9); // lips
        z -= 1.6 * bump(a, y, 0, 72.5, 7.5, 0.8) + 1.6 * bump(a, y, 0, 77.6, 7, 1.7);
        z += 2.4 * bump(a, y, 0, 83, 6.5, 4); // chin
    }
    return [x, y, z];
};

/** Depth of the skin at a point seen from the front. */
export const skinDepth = (x, y) => skin(Math.asin(Math.min(1, Math.abs(x) / wide(y)) ** (1 / 0.88)), y)[2];

/**
 * @param {Object} [o]
 * @param {number} [o.cx]
 * @param {number} [o.from] first and last height
 * @param {number} [o.to]
 * @param {(x: number, y: number, z: number) => number} [o.grow] distance from the skin
 * @param {(x: number, y: number, z: number) => boolean} [o.keep] which part of the surface to build
 */
export const humanHead = ({ cx = 50, from = 8.2, to = 91, grow = () => 0, keep = () => true, rows = 110, turns = 120 } = {}) => {
    const grid = [];
    for (let r = 0; r <= rows; r++) {
        const y = from + ((to - from) * r) / rows;
        const row = [];
        for (let i = 0; i <= turns; i++) row.push(skin(-Math.PI + (i / turns) * Math.PI * 2, y));
        grid.push(row);
    }
    const position = [];
    const index = [];
    const cut = [];
    for (let r = 0; r <= rows; r++) {
        for (let i = 0; i <= turns; i++) {
            const [x, y, z] = grid[r][i];
            const l = Math.hypot(x, z * 0.8, (y - 48) * 0.5) || 1;
            const g = grow(x, y, z);
            position.push(cx + x + (x / l) * g, -(y + ((y - 48) * 0.5 * g) / l), z + ((z * 0.8) / l) * g);
            cut.push(keep(x, y, z));
        }
    }
    const at = (r, i) => r * (turns + 1) + i;
    for (let r = 0; r < rows; r++) {
        for (let i = 0; i < turns; i++) {
            const [a, b, c, d] = [at(r, i), at(r + 1, i), at(r + 1, i + 1), at(r, i + 1)];
            if (!(cut[a] || cut[b] || cut[c] || cut[d])) continue;
            index.push(a, b, c, a, c, d);
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
};

/** Neck, shoulders and chest as one surface, for the hologram. */
export const humanBust = ({ cx = 50 } = {}) => {
    const half = profile([[80, 13], [90, 13.5], [96, 18], [100, 34], [105, 52], [112, 60], [122, 62], [136, 58], [160, 52]]);
    const deep = profile([[80, 13], [90, 13], [96, 14], [102, 18], [112, 23], [124, 27], [140, 26], [160, 24]]);
    const rows = 70;
    const turns = 110;
    const position = [];
    const index = [];
    for (let r = 0; r <= rows; r++) {
        const y = 82 + (78 * r) / rows;
        for (let i = 0; i <= turns; i++) {
            const a = -Math.PI + (i / turns) * Math.PI * 2;
            const s = Math.sin(a);
            const c = Math.cos(a);
            const x = half(y) * Math.sign(s) * Math.abs(s) ** 0.8;
            const pecs = c > 0 ? 3.4 * bump(Math.abs(x), y, 19, 122, 15, 11) - 2.2 * bump(x, y, 0, 122, 5, 18) : 0;
            position.push(cx + x, -y, deep(y) * Math.sign(c) * Math.abs(c) ** 0.7 + pecs - 5);
        }
    }
    const at = (r, i) => r * (turns + 1) + i;
    for (let r = 0; r < rows; r++) for (let i = 0; i < turns; i++) index.push(at(r, i), at(r + 1, i), at(r + 1, i + 1), at(r, i), at(r + 1, i + 1), at(r, i + 1));
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
};
