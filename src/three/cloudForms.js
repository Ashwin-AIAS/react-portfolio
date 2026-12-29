/**
 * What the cloud behind the headline can be: a car, walking people, trees, the
 * ground and the houses, and pages of text. Everything is points. Units are
 * metres, y is up, the viewer looks to -z. A car looks along its own +x.
 */
export const KIND = { ground: 0, city: 1, tree: 2, car: 3, person: 4 };
/** How a point moves by itself: not at all, with a limb, with a wheel. */
export const RIG = { none: 0, limb: 1, wheel: 2 };

/** Deterministic noise, so every visitor gets the same picture. */
const random = (() => {
    let s = 20260;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
})();
const between = (a, b) => a + (b - a) * random();

const line = (list) => (x) => {
    if (x <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) {
        const [b, vb] = list[i];
        const [a, va] = list[i - 1];
        if (x <= b) { const t = (x - a) / (b - a); const k = t * t * (3 - 2 * t); return va + (vb - va) * (k * 0.5 + t * 0.5); }
    }
    return list[list.length - 1][1];
};

/** One point: place, own movement [kind, pivot x, pivot y, amount], brightness. */
const point = (x, y, z, glow = 0.6, rig = [0, 0, 0, 0]) => ({ x, y, z, glow, rig });

const roof = line([[-2.24, 0.5], [-2.2, 0.8], [-2.05, 1.0], [-1.7, 1.05], [-1.05, 1.36], [-0.45, 1.46], [0.1, 1.44], [0.5, 1.34], [1.12, 0.99], [1.8, 0.86], [2.12, 0.74], [2.22, 0.52]]);
const belt = line([[-2.2, 0.9], [-1.5, 0.99], [1.1, 0.95], [2.2, 0.7]]);
const sill = line([[-2.24, 0.36], [-2, 0.26], [2, 0.24], [2.22, 0.34]]);
const AXLES = [-1.36, 1.38];
/** Half width of the body at a point of its side. */
const half = (x, y) => {
    const plan = 0.93 - 0.2 * Math.abs(x / 2.24) ** 5 - (x > 1.6 ? (x - 1.6) * 0.12 : 0);
    const up = y - belt(x);
    if (up > 0) return plan - 0.04 - up * 0.52;
    return plan - 0.09 * ((belt(x) - y) / 0.7 - 0.35) ** 2;
};

/** @param {number} n number of points */
export const carPoints = (n) => {
    const out = [];
    const side = () => (random() < 0.5 ? -1 : 1);
    const rows = 34;
    while (out.length < n * 0.42) { // flanks, in the rows of a scanner
        const x = between(-2.22, 2.2);
        const y = sill(x) + ((Math.floor(random() * rows) + 0.5) / rows) * (roof(x) - sill(x));
        if (AXLES.some((a) => Math.hypot(x - a, y - 0.35) < 0.43)) continue;
        const glass = y > belt(x) + 0.04 && y < roof(x) - 0.07 && x > -1.62 && x < 1.0 && Math.abs(x + 0.28) > 0.045;
        if (glass && random() < 0.72) continue;
        const s = side();
        out.push(point(x, y, s * half(x, y), glass ? 0.25 : 0.55));
    }
    while (out.length < n * 0.64) { // bonnet, roof, boot
        const x = between(-2.24, 2.22);
        const y = roof(x);
        const w = half(x, y);
        const z = (Math.floor(random() * 30) / 29 - 0.5) * 2 * w;
        const pane = (x > 0.5 && x < 1.1) || (x < -1.06 && x > -1.66);
        if (pane && random() < 0.6) continue;
        out.push(point(x, y + 0.05 * (1 - (z / w) ** 2), z, pane ? 0.3 : 0.55));
    }
    const edges = [
        () => { const x = between(-2.2, 2.2); const s = side(); return [x, roof(x), s * half(x, roof(x))]; },
        () => { const x = between(-2.15, 2.15); const s = side(); return [x, belt(x), s * half(x, belt(x)) * 1.005]; },
        () => { const x = between(-2.1, 2.1); const s = side(); return [x, sill(x) + 0.03, s * half(x, sill(x))]; },
        () => { const x = [-1.06, -0.28, 0.62][Math.floor(random() * 3)]; const t = random(); const s = side(); const y = belt(x) + (roof(x) - belt(x)) * t; return [x - (x > 0 ? t * 0.5 - 0.4 : x < -1 ? -t * 0.4 + 0.5 : 0), y, s * half(x, y)]; },
        () => { const a = random() * Math.PI; const c = AXLES[Math.floor(random() * 2)]; const s = side(); const [x, y] = [c + Math.cos(a) * 0.44, 0.33 + Math.sin(a) * 0.44]; return [x, y, s * half(x, y)]; },
    ];
    while (out.length < n * 0.82) out.push(point(...edges[Math.floor(random() * edges.length)](), 1));
    while (out.length < n * 0.94) { // wheels with five spokes
        const a = AXLES[Math.floor(random() * 2)];
        const s = side();
        const t = random() * Math.PI * 2;
        const spoke = random() < 0.4;
        const r = spoke ? between(0.05, 0.23) : [0.34, 0.33, 0.25][Math.floor(random() * 3)];
        const at = spoke ? (Math.floor(random() * 5) / 5) * Math.PI * 2 + between(-0.05, 0.05) : t;
        out.push(point(a + Math.cos(at) * r, 0.35 + Math.sin(at) * r, s * (0.86 + (spoke ? 0.01 : between(-0.1, 0.02))), 0.8, [RIG.wheel, a, 0.35, 1]));
    }
    while (out.length < n) { // lamps
        const s = side();
        const front = random() < 0.5;
        out.push(front
            ? point(2.1 - random() * 0.06, between(0.6, 0.69), s * between(0.42, 0.72), 2.2)
            : point(-2.23, between(0.74, 0.86), s * between(0.3, 0.74), 2.6));
    }
    return out;
};

/** @param {number} n @param {number} way walks to +x (1) or -x (-1) */
export const personPoints = (n, way) => {
    const parts = [ // from, to, radii, share, limb [pivot height, swing]
        [[0, 1.0], [0, 1.4], 0.15, 0.17, 0.26],
        [[0, 1.4], [0, 1.5], 0.17, 0.06, 0.06],
        [[0, 0.95], [0.03, 0.52], 0.095, 0.07, 0.12, 0.95, 0.52, 0.09],
        [[0.03, 0.52], [-0.03, 0.08], 0.07, 0.045, 0.09, 0.95, 0.52, 0.09],
        [[-0.03, 0.06], [0.13, 0.05], 0.05, 0.04, 0.04, 0.95, 0.52, 0.09],
        [[0, 0.95], [0.03, 0.52], 0.095, 0.07, 0.12, 0.95, -0.52, -0.09],
        [[0.03, 0.52], [-0.03, 0.08], 0.07, 0.045, 0.09, 0.95, -0.52, -0.09],
        [[-0.03, 0.06], [0.13, 0.05], 0.05, 0.04, 0.04, 0.95, -0.52, -0.09],
        [[0, 1.42], [-0.02, 1.12], 0.05, 0.045, 0.045, 1.42, -0.5, 0.22],
        [[-0.02, 1.12], [0.1, 0.88], 0.042, 0.035, 0.035, 1.42, -0.5, 0.22],
        [[0, 1.42], [-0.02, 1.12], 0.05, 0.045, 0.045, 1.42, 0.5, -0.22],
        [[-0.02, 1.12], [0.1, 0.88], 0.042, 0.035, 0.035, 1.42, 0.5, -0.22],
    ];
    const out = [];
    for (const [[x0, y0], [x1, y1], r0, r1, share, pivot, swing, z0 = 0] of parts) {
        const rows = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.03));
        for (let i = 0; i < n * share; i++) {
            const t = (Math.floor(random() * rows) + 0.5) / rows;
            const a = random() * Math.PI * 2;
            const r = r0 + (r1 - r0) * t;
            const deep = swing ? 1 : 1.25;
            const x = x0 + (x1 - x0) * t + Math.cos(a) * r * (swing ? 1 : 0.72);
            out.push(point(x * way, y0 + (y1 - y0) * t, z0 + Math.sin(a) * r * deep, 0.75, swing ? [RIG.limb, 0, pivot, swing * way] : undefined));
        }
    }
    while (out.length < n) { // head
        const u = between(-1, 1);
        const a = random() * Math.PI * 2;
        const w = Math.sqrt(1 - u * u);
        out.push(point(Math.cos(a) * w * 0.11 + 0.02 * way, 1.66 + u * 0.14, Math.sin(a) * w * 0.095, 1));
    }
    return out;
};

export const treePoints = (n, x, z, size = 1) => {
    const balls = [[0, 3.4, 0, 1.1], [0.75, 2.9, 0.3, 0.75], [-0.7, 3.0, -0.2, 0.8], [0.2, 4.1, 0, 0.7]];
    return Array.from({ length: n }, (_, i) => {
        if (i < n * 0.1) { const a = random() * 6.28; return point(x + Math.cos(a) * 0.1, between(0, 2.4 * size), z + Math.sin(a) * 0.1, 0.6); }
        const [bx, by, bz, r] = balls[i % balls.length];
        const u = between(-1, 1);
        const a = random() * Math.PI * 2;
        const w = Math.sqrt(1 - u * u);
        const k = r * (0.82 + 0.18 * random()) * size;
        return point(x + bx * size + Math.cos(a) * w * k, by * size + u * k, z + bz * size + Math.sin(a) * w * k, 0.3 + 0.5 * random() * (u + 1) / 2 + 0.5);
    });
};

/** Rings around the sensor, close together near it. */
export const groundPoints = (n, [sx, sz]) => {
    const rings = 46;
    return Array.from({ length: n }, () => {
        const k = Math.floor(random() ** 0.72 * rings) / rings;
        const r = 2.1 + 26 * k ** 1.9;
        const a = between(-0.78, 0.78) * Math.PI;
        return point(sx + Math.sin(a) * r, 0, sz - Math.cos(a) * r, 0.8);
    });
};

/** Fronts of houses, their windows brighter than the walls. */
export const cityPoints = (n) => {
    const fronts = [[-16, -13, 9, 6.4], [-7.6, -19, 8, 8.2], [0.6, -25, 8, 5.2], [8.6, -19, 8, 7.2], [17, -13, 9, 6]];
    return Array.from({ length: n }, () => {
        const [cx, z, w, h] = fronts[Math.floor(random() * fronts.length)];
        const u = random();
        const v = (Math.floor(random() * 26) + 0.5) / 26; // rows of a scanner
        const [gx, gy] = [(u * w) / 1.3, (v * h) / 1.5];
        const pane = Math.abs((gx % 1) - 0.5) < 0.3 && Math.abs((gy % 1) - 0.5) < 0.3;
        const on = pane && Math.sin(Math.floor(gx) * 12.9 + Math.floor(gy) * 78.2 + cx) > 0.1;
        return point(cx + (u - 0.5) * w, v * h, z, on ? 1.1 : pane ? 0.1 : 0.7);
    });
};

const PAPER = { w: 512, h: 560, pad: 40 };
/**
 * Draws a page twice: the plain text, and only the words that matter.
 * @param {{ name: string, lines: string[] }} page words in [brackets] matter
 */
export const drawPage = ({ name, lines }) => {
    const make = () => { const c = document.createElement('canvas'); c.width = PAPER.w; c.height = PAPER.h; return c; };
    const [plain, marked] = [make(), make()];
    const [a, b] = [plain, marked].map((c) => c.getContext('2d', { willReadFrequently: true }));
    a.fillStyle = b.fillStyle = '#fff';
    a.font = '600 23px "IBM Plex Mono", ui-monospace, Menlo, monospace';
    a.fillText(name, PAPER.pad, 58);
    a.fillRect(PAPER.pad, 82, PAPER.w - PAPER.pad * 2, 2);
    const size = 30;
    lines.forEach((text, row) => {
        const y = 140 + row * 58;
        let x = PAPER.pad;
        for (const piece of text.split(/(\[[^\]]+\])/).filter(Boolean)) {
            const key = piece.startsWith('[');
            const word = key ? piece.slice(1, -1) : piece;
            a.font = b.font = `${key ? 600 : 400} ${size}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
            (key ? b : a).fillText(word, x, y);
            const w = a.measureText(word).width;
            if (key) { b.globalAlpha = 0.16; b.fillRect(x - 6, y - size, w + 12, size + 12); b.globalAlpha = 1; }
            x += w;
        }
    });
    return { plain, marked };
};

/** @returns {{ x: number, y: number, key: number }[]} places on a page of 1 x 1, from its middle */
export const pagePoints = ({ plain, marked }, n) => {
    const read = (c) => c.getContext('2d').getImageData(0, 0, PAPER.w, PAPER.h).data;
    const [a, b] = [read(plain), read(marked)];
    const spots = [];
    for (let y = 0; y < PAPER.h; y += 2) {
        for (let x = 0; x < PAPER.w; x += 2) {
            const i = (y * PAPER.w + x) * 4 + 3;
            const key = b[i] > 120 ? 1 : 0;
            if (key || a[i] > 120) spots.push({ x: x / PAPER.w - 0.5, y: 0.5 - y / PAPER.h, key });
        }
    }
    return Array.from({ length: n }, () => {
        if (random() < 0.12 || !spots.length) { // the edge of the sheet
            const t = random() - 0.5;
            const s = random() < 0.5 ? -0.5 : 0.5;
            return random() < 0.55 ? { x: s, y: t, key: 0 } : { x: t, y: s, key: 0 };
        }
        return spots[Math.floor(random() * spots.length)];
    });
};
export const PAGE_RATIO = PAPER.h / PAPER.w;
