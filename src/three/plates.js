/**
 * Turns the flat plates of the guide drawings (src/voice-guide/components/) into
 * curved armour. A head is one closed, domed solid; every plate is extruded,
 * cut into small triangles and bent over that dome. Coordinates are the ones of
 * the drawings: x to the right, y down, and z towards the viewer.
 */
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, Shape } from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CREASE = 0.55; // radians; flatter angles are shaded smooth
const MAX_EDGE = 5;

/** "50,6 84,20" to [[50, 6], [84, 20]] */
export const pts = (text) => text.trim().split(/\s+/).map((pair) => pair.split(',').map(Number));
export const mirror = (points, cx) => points.map(([x, y]) => [2 * cx - x, y]).reverse();

/** One cubic bezier as points, without its start. */
export const curve = ([ax, ay], [bx, by], [cx, cy], [dx, dy], n = 10) => Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n;
    const u = 1 - t;
    const at = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
    return [at(ax, bx, cx, dx), at(ay, by, cy, dy)];
});

/**
 * @param {number[][]} outline seen from the front; every point must be visible from the centre
 * @param {number[]} centre
 * @param {number} depth how far the middle comes forward
 */
export const createHead = (outline, [cx, cy], depth) => {
    /** 0 in the centre, 1 on the outline, more outside. */
    const away = (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        if (Math.hypot(dx, dy) < 1e-6) return 0;
        for (let i = 0; i < outline.length; i++) {
            const [ax, ay] = outline[i];
            const [bx, by] = outline[(i + 1) % outline.length];
            const ex = bx - ax;
            const ey = by - ay;
            const det = dx * ey - dy * ex;
            if (Math.abs(det) < 1e-9) continue;
            const s = ((ax - cx) * ey - (ay - cy) * ex) / det; // along the ray, 1 is the point itself
            const u = ((ax - cx) * dy - (ay - cy) * dx) / det;
            if (s > 0 && u >= -1e-6 && u <= 1 + 1e-6) return 1 / s;
        }
        return 1;
    };
    const dome = (t) => depth * Math.sqrt(Math.max(0, 1 - Math.min(t, 1) ** 2.5));
    const surface = (x, y) => dome(away(x, y));

    /** The closed solid under the plates. */
    const skull = () => {
        const rim = outline.flatMap(([ax, ay], i) => {
            const [bx, by] = outline[(i + 1) % outline.length];
            const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
            return Array.from({ length: n }, (_, k) => [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
        });
        const rings = 12;
        const position = [];
        const vertex = (k, i, side) => {
            const t = 1 - (1 - k / rings) ** 1.7; // closer together at the edge, where it bends most
            const [x, y] = rim[i % rim.length];
            return [cx + (x - cx) * t, -(cy + (y - cy) * t), side * dome(t) * (side < 0 ? 0.8 : 1)];
        };
        for (const side of [1, -1]) {
            for (let k = 0; k < rings; k++) {
                for (let i = 0; i < rim.length; i++) {
                    const [a, b, c, d] = [vertex(k, i, side), vertex(k + 1, i, side), vertex(k + 1, i + 1, side), vertex(k, i + 1, side)];
                    // the outline runs clockwise on screen
                    if (side > 0) position.push(...a, ...c, ...b, ...(k ? [...a, ...d, ...c] : []));
                    else position.push(...a, ...b, ...c, ...(k ? [...a, ...c, ...d] : []));
                }
            }
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
        return toCreasedNormals(geometry, CREASE);
    };

    return { surface, skull, centre: [cx, cy] };
};

/** Halves the longest edge until every edge is short enough to bend. Shared
 *  edges are always cut in the same place, so no cracks open. */
const cut = (source, finest, keel) => {
    const out = [];
    const edge = []; // 1 on the bevels and sides, where the paint wears off
    let rim = 0;
    const split = (a, b, c) => {
        const ab = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const bc = Math.hypot(b[0] - c[0], b[1] - c[1]);
        const ca = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const longest = Math.max(ab, bc, ca);
        if (longest <= finest) { out.push(...a, ...b, ...c); edge.push(rim, rim, rim); return; }
        const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
        if (longest === ab) { const m = mid(a, b); split(a, m, c); split(m, b, c); }
        else if (longest === bc) { const m = mid(b, c); split(a, b, m); split(a, m, c); }
        else { const m = mid(c, a); split(a, b, m); split(m, b, c); }
    };
    /** Cuts along x = keel first, so that a ridge is one straight line. */
    const halve = (tri) => {
        const side = tri.map(([x]) => (Math.abs(x - keel) < 1e-4 ? 0 : Math.sign(x - keel)));
        const alone = side.findIndex((s, i) => s && side[(i + 1) % 3] !== s && side[(i + 2) % 3] !== s);
        if (!(side.includes(1) && side.includes(-1))) { split(...tri); return; }
        const [a, b, c] = [tri[alone], tri[(alone + 1) % 3], tri[(alone + 2) % 3]];
        const meet = (p, q) => { const t = (keel - p[0]) / (q[0] - p[0]); return p.map((v, i) => v + (q[i] - v) * t); };
        const [m, n] = [meet(a, b), meet(a, c)];
        split(a, m, n);
        split(m, b, c);
        split(m, c, n);
    };
    const p = source.attributes.position;
    const at = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let i = 0; i < p.count; i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
        rim = Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) > 1e-4 ? 1 : 0;
        if (keel === undefined) split(a, b, c);
        else halve([a, b, c]);
    }
    return { position: out, edge };
};

/**
 * @param {{ surface: (x: number, y: number) => number, centre: number[] }} head
 * @param {number[][]} points
 * @param {Object} [o]
 * @param {number} [o.lift] distance from the dome to the back of the plate
 * @param {number} [o.t] thickness
 * @param {number} [o.bevel]
 * @param {number} [o.grow] makes the outline larger, for a rim that shows under a plate
 * @param {number} [o.ridge] how far the plate comes to a keel in the middle
 * @param {number} [o.span] half width of that keel
 * @param {number} [o.flat] a fixed depth instead of the dome
 * @param {number[][]} [o.hole]
 * @param {number} [o.finest] longest edge, shorter for parts with a tight curve
 */
export const plate = (head, points, { lift = 0.5, t = 2, bevel = 0.7, grow = 0, ridge = 0, span = 18, flat, hole, finest = MAX_EDGE } = {}) => {
    const shape = new Shape();
    const trace = (path, list) => list.forEach(([x, y], i) => (i ? path.lineTo(x, -y) : path.moveTo(x, -y)));
    trace(shape, points);
    if (hole) { const h = new Path(); trace(h, hole); shape.holes.push(h); }
    let raw = new ExtrudeGeometry(shape, {
        depth: Math.max(t - bevel, 0.05), steps: 1, curveSegments: 1,
        bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: grow - bevel, bevelSegments: 2,
    });
    if (raw.index) raw = raw.toNonIndexed();
    const cx = head.centre[0];
    const { position, edge } = cut(raw, finest, ridge ? cx : undefined);
    raw.dispose();
    for (let i = 0; i < position.length; i += 3) {
        const [x, y] = [position[i], -position[i + 1]];
        const base = flat ?? head.surface(x, y);
        position[i + 2] += base + lift + ridge * Math.max(0, 1 - Math.abs(x - cx) / span);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('aEdge', new BufferAttribute(new Float32Array(edge), 1));
    return toCreasedNormals(geometry, CREASE);
};

const KEEP = ['position', 'normal', 'aEdge', 'aMid', 'aFly'];
export const merge = (geometries) => {
    const list = geometries.map((g) => {
        for (const key of Object.keys(g.attributes)) if (!KEEP.includes(key)) g.deleteAttribute(key);
        return g;
    });
    const out = mergeGeometries(list);
    geometries.forEach((g) => g.dispose());
    return out;
};
