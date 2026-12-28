/**
 * A small simulated LiDAR. Beams leave one sensor position and stop at the
 * first surface they hit, so the result has the scan lines, the gaps and the
 * shadows of a real sweep. Units are metres, y is up, the sensor looks to -z.
 */
export const CLASS = { ground: 0, building: 1, tree: 2, car: 3, person: 4 };

export const SENSOR = [0, 1.75, 4.2];

/** Slab test. `yaw` turns the box around its own centre. */
const hitBox = (o, d, [cx, cy, cz, sx, sy, sz, yaw = 0]) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const px = o[0] - cx;
    const pz = o[2] - cz;
    const ro = [px * c - pz * s, o[1] - cy, px * s + pz * c];
    const rd = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    const half = [sx / 2, sy / 2, sz / 2];
    let near = 1e-3;
    let far = Infinity;
    for (let a = 0; a < 3; a++) {
        const inv = 1 / (rd[a] || 1e-9);
        let t0 = (-half[a] - ro[a]) * inv;
        let t1 = (half[a] - ro[a]) * inv;
        if (t0 > t1) [t0, t1] = [t1, t0];
        near = Math.max(near, t0);
        far = Math.min(far, t1);
        if (near > far) return Infinity;
    }
    return near;
};

const hitBall = (o, d, [cx, cy, cz, r, sy = 1]) => {
    // sy squashes the ball, which is enough for heads, wheels and tree crowns
    const ox = o[0] - cx;
    const oy = (o[1] - cy) / sy;
    const oz = o[2] - cz;
    const dy = d[1] / sy;
    const a = d[0] * d[0] + dy * dy + d[2] * d[2];
    const b = ox * d[0] + oy * dy + oz * d[2];
    const disc = b * b - a * (ox * ox + oy * oy + oz * oz - r * r);
    if (disc < 0) return Infinity;
    const t = (-b - Math.sqrt(disc)) / a;
    return t > 1e-3 ? t : Infinity;
};

const hitRod = (o, d, [ax, ay, az, bx, by, bz, r]) => {
    // capsule from a to b
    const ba = [bx - ax, by - ay, bz - az];
    const oa = [o[0] - ax, o[1] - ay, o[2] - az];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const baba = dot(ba, ba);
    const bard = dot(ba, d);
    const baoa = dot(ba, oa);
    const rdoa = dot(d, oa);
    const oaoa = dot(oa, oa);
    const a = baba - bard * bard;
    const b = baba * rdoa - baoa * bard;
    const c = baba * oaoa - baoa * baoa - r * r * baba;
    const h = b * b - a * c;
    if (h < 0) return Infinity;
    const t = (-b - Math.sqrt(h)) / a;
    const y = baoa + t * bard;
    if (y > 0 && y < baba && t > 1e-3) return t;
    const end = y <= 0 ? [ax, ay, az] : [bx, by, bz];
    return hitBall(o, d, [...end, r]);
};

const car = (x, z, yaw) => {
    const at = (fx, fz) => [x + fx * Math.cos(yaw) + fz * Math.sin(yaw), z - fx * Math.sin(yaw) + fz * Math.cos(yaw)];
    const wheel = (fx, fz) => { const [wx, wz] = at(fx, fz); return [hitBall, [wx, 0.33, wz, 0.34]]; };
    const [hx, hz] = at(-0.15, 0);
    return {
        cls: CLASS.car, label: 'car', box: [x, 0.76, z, 4.5, 1.52, 1.9, yaw],
        parts: [
            [hitBox, [x, 0.66, z, 4.3, 0.66, 1.78, yaw]],
            [hitBox, [hx, 1.2, hz, 2.1, 0.52, 1.5, yaw]],
            [hitBox, [hx, 1.06, hz, 2.7, 0.3, 1.6, yaw]],
            wheel(1.35, 0.8), wheel(-1.35, 0.8), wheel(1.35, -0.8), wheel(-1.35, -0.8),
        ],
    };
};

const person = (x, z, side, lift = 0) => ({
    cls: CLASS.person, label: 'person', lift, box: [x, 0.9, z, 0.95, 1.8, 0.8, 0],
    parts: [
        [hitBall, [x, 1.62, z, 0.115, 1.2]],
        [hitRod, [x, 0.98, z, x, 1.36, z, 0.17]],
        [hitRod, [x, 0.92, z, x + 0.24 * side, 0.5, z + 0.1, 0.085]],
        [hitRod, [x + 0.24 * side, 0.5, z + 0.1, x + 0.26 * side, 0.08, z + 0.05, 0.06]],
        [hitRod, [x, 0.92, z, x - 0.16 * side, 0.5, z, 0.085]],
        [hitRod, [x - 0.16 * side, 0.5, z, x - 0.4 * side, 0.12, z, 0.06]],
        [hitRod, [x, 1.36, z + 0.17, x - 0.2 * side, 0.92, z + 0.2, 0.05]],
        [hitRod, [x, 1.36, z - 0.17, x + 0.22 * side, 0.94, z - 0.2, 0.05]],
    ],
});

const tree = (x, z) => ({
    cls: CLASS.tree,
    parts: [[hitRod, [x, 0, z, x, 2.4, z, 0.13]], [hitBall, [x, 3.3, z, 1.25, 0.95]], [hitBall, [x + 0.6, 2.8, z + 0.3, 0.8]]],
});

// Wide screens keep the middle free for the headline. Tall ones put the
// objects close together, and the camera shows them below the text.
const building = { cls: CLASS.building, parts: [[hitBox, [-9.5, 3.6, -15, 11, 7.2, 3]], [hitBox, [10.5, 3.0, -16, 12, 6, 3]], [hitBox, [0.5, 2.2, -24, 11, 4.4, 2]]] };
const WIDE = [
    car(-4.9, -3.4, 0.42),
    person(4.3, -2.0, -1),
    person(7.2, -5.2, 1, 0.4), // its label sits higher, clear of the first one
    tree(-9.2, -6.5),
    tree(9.6, -4.4),
    building,
];
const TALL = [car(-1.25, -5.2, 0.7), person(1.3, -1.9, -1), tree(4.2, -8.5), building];

/** Deterministic noise, so every visitor gets the same picture. */
const noise = (i) => {
    const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
};

/**
 * @returns {{ position: Float32Array, cls: Float32Array, turn: Float32Array,
 *             boxes: { box: number[], label: string, cls: number, distance: number }[] }}
 *   `turn` is 0..1, how far the sensor had turned when it saw the point.
 */
export const scanStreet = ({ beams = 72, steps = 800, tall = false } = {}) => {
    const street = tall ? TALL : WIDE;
    const position = [];
    const cls = [];
    const turn = [];
    // The bearing and half width of every object, so that a beam only tests
    // what lies in its direction. This makes the scan about four times faster.
    const targets = street.flatMap(({ cls: kind, parts }) => parts.map(([test, shape]) => {
        const x = test === hitRod ? (shape[0] + shape[3]) / 2 : shape[0];
        const z = test === hitRod ? (shape[2] + shape[5]) / 2 : shape[2];
        const reach = test === hitBox ? Math.hypot(shape[3], shape[5]) / 2
            : test === hitRod ? Math.hypot(shape[0] - shape[3], shape[2] - shape[5]) / 2 + shape[6] : shape[3];
        const dx = x - SENSOR[0];
        const dz = SENSOR[2] - z;
        const far = Math.hypot(dx, dz);
        return { kind, test, shape, bearing: Math.atan2(dx, dz), spread: far > reach ? Math.asin(reach / far) : Math.PI };
    }));
    for (let b = 0; b < beams; b++) {
        // Beams are packed around the horizon, like on real sensors.
        const u = b / (beams - 1);
        const pitch = (-25 + 37 * u ** 0.72) * (Math.PI / 180);
        for (let s = 0; s < steps; s++) {
            const f = (s + noise(b) * 0.9) / steps;
            const a = (f - 0.5) * Math.PI * 1.5;
            const d = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), -Math.cos(a) * Math.cos(pitch)];
            let best = d[1] < 0 ? -SENSOR[1] / d[1] : Infinity;
            let kind = CLASS.ground;
            for (const it of targets) {
                if (Math.abs(a - it.bearing) > it.spread) continue;
                const t = it.test(SENSOR, d, it.shape);
                if (t < best) { best = t; kind = it.kind; }
            }
            if (best > 34) continue;
            const r = best + (noise(b * 977 + s) - 0.5) * 0.035; // range noise, about 2 cm
            position.push(SENSOR[0] + d[0] * r, SENSOR[1] + d[1] * r, SENSOR[2] + d[2] * r);
            cls.push(kind);
            turn.push(f);
        }
    }
    const boxes = street.filter((t) => t.box).map(({ box, label, cls: c, lift = 0 }) => ({
        box, label, lift, cls: c, distance: Math.hypot(box[0] - SENSOR[0], box[2] - SENSOR[2]),
    }));
    return { position: new Float32Array(position), cls: new Float32Array(cls), turn: new Float32Array(turn), boxes };
};
