/**
 * The seven agents as 3D figures with neck, shoulders and chest. The faces come
 * from the 2D drawings in src/voice-guide/components/, in their units: x to the
 * right, y down, about 100 for a head. Each builder returns a `figure`
 * (agentKit.js).
 */
import {
    AdditiveBlending, BoxGeometry, Color, ConeGeometry, DoubleSide, Group, Mesh, NormalBlending, OctahedronGeometry,
    PlaneGeometry, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry,
} from 'three';
import { bar, createKit, disc, figure, freeHalo, NOISE, rod, shell } from './agentKit';
import { humanBust, humanHead, skinDepth } from './humanForm';
import { createHead, curve, mirror, plate, pts } from './plates';

export { freeHalo };

/** Accent and second colour, as in the panel around the figure. Ashwin wears the palette. */
export const AGENT_COLORS = {
    ashwin: null,
    jarvis: ['#f59e0b', '#38bdf8'],
    optimus: ['#3b82f6', '#ef4444'],
    megatron: ['#a855f7', '#ff2d55'],
    ironman: ['#e63946', '#fbbf24'],
    batman: ['#eab308', '#94a3b8'],
    bumblebee: ['#facc15', '#38bdf8'],
};

const DARK = '#0b0f18';
const thin = { t: 0.7, bevel: 0.2 };
const thread = { t: 0.35, bevel: 0.12 };

/** The curved chest every armour is mounted on. */
const createChest = (cx, depth = 24) => createHead(
    pts('36,94 64,94 88,100 104,110 102,164 -2,164 -4,110 12,100').map(([x, y]) => [x + cx - 50, y]), [cx, 124], depth,
);
/** Two pistons, a column and cables between chest and head. */
const addNeck = (kit, cx, dark, metal, collar) => {
    kit.add(dark, rod([cx, 78, -6], [cx, 106, -6], 17, 14.5, 24), kit.body);
    // the collar the head sits in
    for (const [y, r, t] of [[101.5, 20.5, 3.6], [97, 17.6, 2.2]]) {
        kit.add(collar, new TorusGeometry(r, t, 10, 44).rotateX(Math.PI / 2 + 0.12).scale(1.12, 0.8, 1).translate(cx, -y, -4), kit.body);
    }
    for (const s of [-1, 1]) {
        kit.add(metal, rod([cx + s * 10, 80, 7], [cx + s * 15, 102, 10], 2.4), kit.body);
        kit.add(dark, rod([cx + s * 11.6, 87, 8.2], [cx + s * 14.4, 99, 9.8], 3.4), kit.body);
        kit.add(dark, rod([cx + s * 4, 80, 11], [cx + s * 6, 104, 12], 1.9), kit.body);
        kit.add(metal, rod([cx + s * 17, 82, -2], [cx + s * 22, 102, 0], 1.9), kit.body);
    }
    for (let y = 84; y < 102; y += 3.4) kit.add(metal, new TorusGeometry(16.4, 0.7, 6, 32).rotateX(Math.PI / 2).translate(cx, -y, -6), kit.body);
};
const twins = (cx, x, make) => [-1, 1].forEach((s) => make(cx + s * x, s));

const megatron = (kit) => {
    const head = createHead(pts('6,18 28,32 50,14 72,32 94,18 82,46 90,56 60,76 50,94 40,76 10,56 18,46'), [50, 50], 27);
    const { one, both, bolts } = kit.on(head);
    const steel = kit.metal('#6f6588', { roughness: 0.32 });
    const dark = kit.metal('#2f2643', { roughness: 0.36 });
    const violet = kit.metal('#9440e0', { roughness: 0.22, emissive: '#4a1580', emissiveIntensity: 0.45 });
    const socket = kit.metal('#07040c', { roughness: 0.7, wear: 0 });
    const red = kit.glow('#ff1f4b');
    const white = kit.glow('#ffe3ea');
    kit.add(steel, head.skull(), kit.head, { fly: 0 });
    // crown
    one(violet, '50,15.5 62,25 50,31 38,25', { lift: 0.6, t: 1.5, grow: 0.9, ridge: 5 });
    one(dark, '50,15.5 62,25 50,31 38,25', { lift: 1.6, t: 2, ridge: 5 });
    both(dark, '10,21 27,33.5 36,27 34,35 21,42', { lift: 0.5, t: 2 });
    both(steel, '14,24.5 26,33.6 23,37.6 17.5,33', { lift: 2.4, t: 1.4 });
    both(violet, '9.5,20.5 27.5,33.2 27,35 14,27', { lift: 1.6, t: 1.4 });
    both(dark, bar(20, 40, 31, 35.4, 0.9), { lift: 3, ...thread });
    // brow, the frown that makes him look angry
    one(violet, '23,36.5 50,28.5 77,36.5 75,41 50,34.5 25,41', { lift: 2.6, t: 3, ridge: 6 });
    one(steel, '30,37.4 50,31.4 70,37.4 69,39 50,33.6 31,39', { lift: 5.4, t: 1, bevel: 0.4, ridge: 6 });
    // cheeks, in layers
    both(dark, '19,47 28,53 39,74 15,55', { lift: 0.6, t: 2.4 });
    both(steel, '20,49.6 27,54.4 33,66 19,55.4', { lift: 2.8, t: 1.3 });
    both(violet, '16.5,55.2 19.5,54 40,72.5 40.5,75.5', { lift: 1.8, t: 1.4 });
    for (const k of [0, 1, 2]) both(socket, bar(21.5 + k * 2.4, 53.4 + k * 1.6, 25.4 + k * 2.2, 55.6 + k * 1.9, 0.8), { lift: 4.1, ...thread });
    // eyes
    both(socket, '27,41 47,39 45,53 29,52', { lift: 0.2, t: 1 });
    both(red, '29,43.5 45.5,42 43,50 30.5,49', { lift: 1.1, t: 0.8, bevel: 0.3 });
    both(white, '31,45.4 43.4,44.6 42.8,46.4 31.4,46.8', { lift: 2, t: 0.3, bevel: 0.1 });
    both(dark, '28,50.4 44,51.6 43.4,53.6 29,52.8', { lift: 1.8, t: 1.4 });
    one(dark, '47.5,38 52.5,38 54,55 46,55', { lift: 1, t: 2, ridge: 5, span: 8, finest: 2 });
    // jaw with the vents; it drops when he speaks
    const jaw = kit.part(50, 55, 0);
    const keel = { ridge: 5, span: 22 };
    one(violet, '29,55 71,55 58,76 50,82 42,76', { lift: 0.8, t: 2, grow: 0.9, ...keel }, jaw.inner);
    one(dark, '29,55 71,55 58,76 50,82 42,76', { lift: 2, t: 2.4, ...keel }, jaw.inner);
    one(steel, '41,72.5 59,72.5 55,78 50,81 45,78', { lift: 4.4, t: 1.6, ...keel }, jaw.inner);
    one(steel, '32,55.4 68,55.4 66,57.6 34,57.6', { lift: 4.2, t: 1.2, bevel: 0.4, ...keel }, jaw.inner);
    const mouth = kit.part(50, 58.5, 0, jaw.inner);
    for (const x of [36, 41.8, 47.8, 53.8, 59.6]) one(red, `${x},59 ${x + 4.4},59 ${x + 4.4},69.6 ${x},69.6`, { lift: 5, t: 0.9, bevel: 0.25, ...keel }, mouth.inner);
    bolts(steel, '24,38 37,71.5 13,54', 1, 3);
    const spark = new Mesh(new OctahedronGeometry(5), kit.glow('#f0c4ff'));
    spark.scale.set(0.9, 1.15, 0.7);
    spark.position.set(50, -24.5, head.surface(50, 24.5) + 9);
    kit.head.add(spark);

    // body
    kit.raise(3);
    addNeck(kit, 50, dark, steel, violet);
    const chest = createChest(50, 26);
    const b = kit.on(chest, kit.body);
    kit.add(dark, chest.skull(), kit.body, { fly: 0 });
    b.both(steel, '47,104 47,120 40,133 14,128 8,112 26,100', { lift: 1, t: 4 });
    b.both(violet, '47,104 47,108 26,104 12,113 8,112 26,100', { lift: 4.6, t: 1.6 });
    b.both(dark, '41,112 41,120 36,127 20,124 17,115 27,108', { lift: 4.6, t: 1.8 });
    for (const k of [0, 1, 2]) b.both(red, bar(22 + k, 113.5 + k * 3.6, 37 - k * 0.6, 112 + k * 3.6, 1.1), { lift: 6.7, ...thread });
    b.one(steel, '40,136 50,126 60,136 58,160 42,160', { lift: 1.6, t: 4, ridge: 4, span: 12 });
    b.both(dark, '38,136 40,160 10,160 12,131', { lift: 1, t: 3 });
    for (const y of [139, 145, 151]) b.both(steel, bar(14, y, 36, y + 3, 1.6), { lift: 3.6, ...thin });
    b.bolts(steel, '12,116 44,106 16,126', 1.2, 5.4);
    // the fusion core in his chest
    const core = kit.part(50, 115, 28, kit.body);
    const z = chest.surface(50, 115) + 3;
    kit.add(steel, new TorusGeometry(8, 1.8, 6, 6).translate(50, -115, z + 1), core.inner);
    kit.add(socket, disc(50, 115, z, 7.4, 3, 6), core.inner);
    kit.add(red, new TorusGeometry(4.6, 0.8, 8, 6).translate(50, -115, z + 2.2), core.inner);
    kit.add(white, disc(50, 115, z + 1.6, 2.2, 1.6, 6), core.inner);
    // jagged shoulders
    const left = kit.part(10, 110, -8, kit.body);
    const right = kit.part(90, 110, -8, kit.body);
    left.inner.position.x += 6;
    right.inner.position.x -= 6;
    const flat = { surface: () => 0, centre: [50, 110] };
    const shoulder = (material, text, o) => { const p = pts(text); kit.add(material, plate(flat, p, o), left.inner); kit.add(material, plate(flat, mirror(p, 50), o), right.inner); };
    shoulder(dark, '12,98 -6,90 -18,104 -20,126 -6,140 12,130', { flat: -20, t: 34, bevel: 3 });
    shoulder(steel, '11,94 -8,84 -24,100 -10,104 9,106', { flat: -16, t: 34, bevel: 2 });
    shoulder(violet, '9,100 -9,92 -21,101 -9,106 8,109', { flat: 17, t: 4, bevel: 1.2 });
    shoulder(steel, '8,113 -10,109 -23,116 -12,121 7,122', { flat: 12, t: 7, bevel: 1.6 });
    shoulder(violet, '6,126 -10,123 -19,130 -8,135 5,134', { flat: 12, t: 5, bevel: 1.4 });
    for (const [x, y, h, a] of [[-14, 92, 20, 0.6], [-3, 86, 16, 0.32], [-21, 104, 15, 0.95]]) {
        kit.add(steel, new ConeGeometry(3.4, h, 5).translate(0, h / 2 - 2, 0).rotateZ(a).translate(x, -y, 2), left.inner);
        kit.add(steel, new ConeGeometry(3.4, h, 5).translate(0, h / 2 - 2, 0).rotateZ(-a).translate(100 - x, -y, 2), right.inner);
    }
    const sprites = [
        kit.halo('#ff1f4b', 37, 46, head.surface(37, 46) + 3, 24), kit.halo('#ff1f4b', 63, 46, head.surface(63, 46) + 3, 24),
        kit.halo('#c084fc', 50, 24.5, head.surface(50, 24.5) + 12, 22), kit.halo('#ff2d55', 50, 115, z + 6, 42, 0.8, kit.body),
    ];
    return figure(kit, {
        sprites,
        talk: (v) => { mouth.pivot.scale.y = 0.45 + v * 0.75; jaw.pivot.rotation.x = v * 0.1; },
        // the shoulders spread like claws
        move: (time, energy, act) => {
            spark.rotation.y = time * 1.3;
            spark.scale.setScalar(0.9 * kit.uniforms.uPower.value * (1 + act * 0.5));
            core.pivot.rotation.z = time * (0.4 + energy) + act * 3;
            left.pivot.rotation.z = -act * 0.24;
            right.pivot.rotation.z = act * 0.24;
            left.pivot.position.y = right.pivot.position.y = -110 + act * 5;
        },
    });
};

const optimus = (kit) => {
    const head = createHead(pts('50,6 84,20 84,56 72,86 50,95 28,86 16,56 16,20'), [50, 50], 31);
    const { one, both, bolts } = kit.on(head);
    const blue = kit.metal('#1f50d0', { roughness: 0.26 });
    const navy = kit.metal('#142c6c', { roughness: 0.38 });
    const crimson = kit.metal('#c81a26', { roughness: 0.26 });
    const chrome = kit.metal('#cdd5e2', { metalness: 0.92, roughness: 0.2, wear: 0.4 });
    const dark = kit.metal(DARK, { roughness: 0.6, wear: 0.4 });
    const glass = kit.metal('#0c2748', { metalness: 0.9, roughness: 0.08, wear: 0, emissive: '#0b4a80', emissiveIntensity: 0.5 });
    const cyan = kit.glow('#3df4ff');
    const white = kit.glow('#f2ffff');
    kit.add(navy, head.skull(), kit.head, { fly: 0 });
    // antennas
    both(blue, '20,50 11.5,47 7,14 13,16 21,30', { flat: -3, t: 7, bevel: 1.4 });
    both(chrome, '9.5,20 12.5,20.5 17,40 14,40', { flat: 4.4, t: 1, bevel: 0.3 });
    twins(50, 34, (x) => { kit.add(chrome, rod([x, 46, 0], [x, 46, 6], 5, 4.4, 20)); kit.add(dark, disc(x, 46, 6.4, 2.6, 1)); });
    // helmet shells and the crest
    both(blue, '46,8.5 23,18 20,35 34,38 38,22', { lift: 0.5, t: 2.6 });
    both(navy, bar(26, 19.4, 24, 34, 0.9), { lift: 3.1, ...thread });
    both(navy, bar(30.4, 17.4, 29.4, 35.4, 0.7), { lift: 3.1, ...thread });
    both(blue, '20,55 33,58 38,78 30,83', { lift: 0.5, t: 2.4 });
    both(navy, '22.6,59 30.6,61 33.4,72 28.4,74', { lift: 2.9, t: 1.1 });
    for (const k of [0, 1, 2]) both(dark, bar(24.6 + k, 62.6 + k * 3, 30.4 + k * 0.7, 63.8 + k * 3, 0.9), { lift: 4, ...thread });
    one(chrome, '34,20 50,7.5 66,20 61.5,37 38.5,37', { lift: 1.6, t: 2, grow: 0.8, ridge: 6 });
    one(blue, '34,20 50,7.5 66,20 61.5,37 38.5,37', { lift: 3, t: 2.6, ridge: 6 });
    both(navy, bar(40, 18, 42, 34, 0.7), { lift: 5.6, ...thread, ridge: 6 });
    one(chrome, '47.4,9 52.6,9 51.6,37 48.4,37', { lift: 6, t: 2.6, ridge: 5 });
    // temples
    both(crimson, '20,37.5 35,41 34,56 18.5,52', { lift: 1.8, t: 3 });
    both(chrome, bar(22, 44, 33, 47, 1.3), { lift: 5, ...thin });
    both(chrome, bar(21.6, 48, 32.6, 51, 0.8), { lift: 5, ...thin });
    // visor and eyes
    one(dark, '31,39.5 50,42.5 69,39.5 68,52 50,54 32,52', { lift: 0.3, t: 1 });
    one(blue, '31,38 50,41.5 69,38 68,42.5 50,45.5 32,42.5', { lift: 2, t: 2.6, ridge: 2 });
    one(chrome, '33,41.4 50,44 67,41.4 66.6,42.6 50,45.3 33.4,42.6', { lift: 4.6, t: 0.7, bevel: 0.25, ridge: 2 });
    both(cyan, '33.5,45 45.5,46 42.5,51.5 32.5,50', { lift: 1.2, t: 0.8, bevel: 0.3 });
    both(white, '34.5,47 43.6,47.6 43,49 34.3,48.6', { lift: 2.1, t: 0.3, bevel: 0.1 });
    one(navy, '50,45 56,56 44,56', { lift: 2, t: 2, ridge: 5, span: 8, finest: 2 });
    // the mouth behind the battle mask
    const jaw = kit.part(50, 66, 0);
    one(chrome, '37,57 63,57 58,80 50,84 42,80', { lift: -0.4, t: 1.6, ridge: 4, span: 14 }, jaw.inner);
    one(dark, '42,68.4 58,68.4 56,72 44,72', { lift: 1.4, t: 0.8, bevel: 0.3, ridge: 4, span: 14 }, jaw.inner);
    // battle mask, in two halves that slide away
    const wings = [-1, 1].map((s) => {
        const half = kit.part(50, 57, 0);
        const keel = { ridge: 8, span: 16 };
        const side = (material, text, o) => { const p = pts(text); one(material, s < 0 ? p : mirror(p, 50), { ...o, ...keel }, half.inner); };
        side(navy, '36,56.5 50,56.5 50,83 41,78', { lift: 1, t: 2, grow: 0.9 });
        side(chrome, '36,56.5 49.9,56.5 49.9,83 41,78', { lift: 2.4, t: 2.6 });
        [[62, 9.5], [67, 7.8], [72, 6]].forEach(([y, w]) => side(dark, bar(50 - w, y, 49.4, y, 1.7).map((p) => p.join(',')).join(' '), { lift: 5, ...thin }));
        side(navy, bar(38.6, 60, 42.6, 76, 0.7).map((p) => p.join(',')).join(' '), { lift: 5, ...thread });
        return half;
    });
    bolts(chrome, '25,24 31,80 36.4,24', 1, 3);

    // body: the front of the truck
    addNeck(kit, 50, dark, chrome, navy);
    const chest = createChest(50, 25);
    const b = kit.on(chest, kit.body);
    kit.add(crimson, chest.skull(), kit.body, { fly: 0 });
    b.both(navy, '46,95 45,101 24,106 12,102 30,95', { lift: 1.5, t: 5 });
    b.both(chrome, '45,106 45,128 17,128 12,111 24,106', { lift: 1, t: 3.4, grow: 1.1 });
    b.both(glass, '45,106 45,128 17,128 12,111 24,106', { lift: 4, t: 1.6 });
    b.both(chrome, bar(31, 105, 31, 128, 1.1), { lift: 5.5, ...thin });
    b.both(white, bar(18, 114, 27, 108.6, 0.9), { lift: 5.7, ...thread });
    b.one(crimson, '46,99 54,99 54,130 46,130', { lift: 3.4, t: 4 });
    b.one(chrome, '37,132 63,132 62,160 38,160', { lift: 2.4, t: 2, grow: 1.4 });
    b.one(dark, '37,132 63,132 62,160 38,160', { lift: 3.4, t: 1.6 });
    for (let y = 134.6; y < 160; y += 3.7) b.one(chrome, bar(38, y, 62, y, 1.7), { lift: 5, t: 1.6, bevel: 0.5 });
    b.both(blue, '34,132 34,160 6,160 8,132', { lift: 1.6, t: 3.4 });
    b.both(cyan, '29,137 29,142 14,142 14,137', { lift: 5, t: 1, bevel: 0.4 });
    b.bolts(chrome, '47.6,103 47.6,126 14.5,125.4', 1.1, 7.6);
    const crystal = new Mesh(new OctahedronGeometry(4), kit.glow('#a5f3fc'));
    crystal.position.set(50, -114, chest.surface(50, 114) + 9);
    kit.body.add(crystal);
    kit.add(chrome, new TorusGeometry(5.4, 1, 8, 28).translate(50, -114, chest.surface(50, 114) + 8), kit.body);
    // shoulders and exhaust stacks
    const flat = { surface: () => 0, centre: [50, 110] };
    const s = kit.on(flat, kit.body);
    s.both(crimson, '8,97 -14,95 -22,103 -22,134 -14,142 6,138', { flat: -20, t: 34, bevel: 3 });
    s.both(blue, '4,101 -12,100 -18,106 -18,114 4,114', { flat: 14, t: 3.4, bevel: 1.2 });
    s.both(chrome, bar(-18, 118, 4, 118, 2), { flat: 14, t: 2, bevel: 0.6 });
    s.both(crimson, '3,122 -17,122 -17,132 -12,137 3,134', { flat: 14, t: 2.6, bevel: 1 });
    for (const y of [104, 107.4, 110.8]) s.both(dark, bar(-14.6, y, 0, y, 1.1), { flat: 17.6, ...thread });
    twins(50, 55, (x) => {
        kit.add(chrome, rod([x, 104, -18], [x, 58, -18], 3.4), kit.body);
        kit.add(dark, rod([x, 58.4, -18], [x, 57.4, -18], 2.6), kit.body);
        for (const y of [66, 71, 76, 81]) kit.add(chrome, new TorusGeometry(3.7, 0.7, 6, 20).rotateX(Math.PI / 2).translate(x, -y, -18), kit.body);
    });
    const sprites = [
        kit.halo('#00e5ff', 39, 48.5, head.surface(39, 48.5) + 3, 24), kit.halo('#00e5ff', 61, 48.5, head.surface(61, 48.5) + 3, 24),
        kit.halo('#38bdf8', 50, 114, chest.surface(50, 114) + 12, 26, 0.9, kit.body),
    ];
    return figure(kit, {
        sprites,
        talk: (v) => { jaw.pivot.position.y = -66 - v * 2.2; wings.forEach((w) => { w.pivot.scale.y = 1 + v * 0.16; w.pivot.position.z = v * 1.5; }); },
        // the battle mask opens
        move: (time, energy, act) => {
            crystal.rotation.y = time * 1.4;
            crystal.scale.setScalar(0.15 + kit.uniforms.uPower.value * (0.85 + act * 0.4));
            wings.forEach((w, i) => { const d = i ? 1 : -1; w.pivot.position.x = 50 + d * act * 12; w.pivot.rotation.y = d * act * 0.75; w.pivot.position.z = -act * 7; });
        },
    });
};

const ironman = (kit) => {
    const top = [48, 11];
    const left = [...curve(top, [31, 11], [20, 22], [20, 39]), [22, 59], [30, 74], [40, 81]];
    const outline = [top, ...left, ...mirror(left, 48)];
    // the drawing runs the other way round
    const head = createHead(outline.reverse(), [48, 46], 32);
    const { one, both, bolts } = kit.on(head);
    const crimson = kit.metal('#b81624', { roughness: 0.2, metalness: 0.8, wear: 0.6 });
    const deep = kit.metal('#650c13', { roughness: 0.36, wear: 0.5 });
    const gold = kit.metal('#e9a21f', { roughness: 0.22, metalness: 0.88, wear: 0.45 });
    const steel = kit.metal('#8792a3', { roughness: 0.28 });
    const dark = kit.metal('#14090b', { roughness: 0.7, wear: 0.2 });
    const blue = kit.glow('#4cc9ff');
    const white = kit.glow('#effbff');
    kit.add(crimson, head.skull(), kit.head, { fly: 0 });
    // crown and cheek shells
    one(deep, '47,12 49,12 49,28 47,28', { lift: -0.4, t: 1.4, bevel: 0.3 });
    both(crimson, '46,12.5 33,16.5 24,27 25.5,33 34.5,21.5 42,26.5 46,26.5', { lift: 0.4, t: 2.2 });
    both(deep, bar(37, 16.4, 28.4, 26.4, 0.7), { lift: 2.6, ...thread });
    both(crimson, '22,40 25.5,37 26.5,55 36,70 30.5,72 23.5,58', { lift: 0.4, t: 2.4 });
    both(deep, bar(24.6, 48, 26.4, 58, 0.7), { lift: 2.7, ...thread });
    both(deep, '16,37 22,34 22.5,55 17.5,58', { flat: -5, t: 9, bevel: 1.4 });
    both(gold, '17.4,41 20.6,40 20.8,52 18.4,53', { flat: 4.4, t: 1, bevel: 0.3 });
    twins(48, 29, (x) => { kit.add(steel, disc(x, 46.6, 5.4, 2.6, 1.4)); kit.add(dark, disc(x, 46.6, 6, 1.4, 1)); });
    // what is behind the faceplate
    const face = pts('34,22 42,27.5 54,27.5 62,22 70,34 69,54 59.5,69 55,75 41,75 36.5,69 27,54 26,34');
    one(dark, face, { lift: 0.2, t: 1.6, grow: 0.8 });
    both(blue, '30,40 43,42.4 42,46 30,44.6', { lift: 1.2, t: 1, bevel: 0.3 });
    for (const [y, w] of [[33, 9], [51, 7], [54, 11], [57, 5]]) one(blue, bar(48 - w, y, 48 + w, y, 0.6), { lift: 1.8, ...thread });
    // faceplate, hinged at the forehead
    const visor = kit.part(48, 20, -4);
    const keel = { ridge: 2.4, span: 22 };
    const to = visor.inner;
    one(gold, face, { lift: 1.9, t: 2.4, ...keel }, to);
    // brow and nose, so that the eyes sit in their shadow
    both(gold, '28,35 41,39.5 47.8,38.5 47.8,41.5 41,42.8 27.6,39.5', { lift: 3.8, t: 1.8, ...keel }, to);
    one(gold, '45,41 51,41 53,56 43,56', { lift: 3.6, t: 1.8, ridge: 4, span: 8, finest: 2 }, to);
    both(gold, '29,49 36.5,56 39.6,66.4 36.8,67 28.4,54', { lift: 3.8, t: 1.3, ...keel }, to);
    both(dark, bar(28.5, 47, 36, 54, 0.8), { lift: 4.1, ...thin, ...keel }, to);
    both(dark, bar(36.6, 54.4, 39.6, 67, 0.8), { lift: 4.1, ...thin, ...keel }, to);
    both(dark, bar(36, 27.6, 38.4, 37, 0.6), { lift: 4.1, ...thread, ...keel }, to);
    both(dark, '28,40.6 43.4,43.6 41,48 28,45', { lift: 3.7, t: 1, bevel: 0.3, ...keel }, to);
    both(white, '29.4,41.8 42,44.2 40.4,46.8 29.2,44.4', { lift: 4.5, t: 0.7, bevel: 0.25, ...keel }, to);
    one(dark, '37,62.4 41,61 55,61 59,62.4 56,65.4 40,65.4', { lift: 3.8, t: 1, bevel: 0.3, ...keel }, to);
    const mouth = kit.part(48, 63.4, 0, to);
    one(blue, '40,63.3 43,62.7 53,62.7 56,63.3 53,64.1 43,64.1', { lift: 4.7, t: 0.4, bevel: 0.15, ...keel }, mouth.inner);
    one(crimson, '41,71 55,71 53,80 43,80', { lift: 3, t: 2.4, ridge: 4, span: 10 });
    one(deep, bar(44, 77, 52, 77, 0.7), { lift: 5.4, ...thread, ridge: 4, span: 10 });
    bolts(gold, '27.6,30 34.6,72.6', 0.9, 2.8);

    // body
    kit.raise(5);
    addNeck(kit, 48, dark, steel, gold);
    const chest = createChest(48, 26);
    const b = kit.on(chest, kit.body);
    kit.add(deep, chest.skull(), kit.body, { fly: 0 });
    b.both(crimson, '45,95 44,103 24,107 10,102 30,94', { lift: 1.6, t: 4.4 });
    b.both(gold, '26,96.6 41,97 40,99.6 25,100', { lift: 6, t: 1, bevel: 0.4 });
    b.both(crimson, '37,107 35,119 40,130 34,136 12,132 6,114 14,106', { lift: 1, t: 4.4 });
    b.both(deep, bar(14, 113, 32, 111, 0.8), { lift: 5.4, ...thread });
    b.both(deep, bar(16, 128, 31, 130.6, 0.8), { lift: 5.4, ...thread });
    b.both(gold, '15,116 28,114.6 27,124 17,124', { lift: 5.2, t: 1.2, bevel: 0.5 });
    b.one(crimson, '39,134 48,130 57,134 58,160 38,160', { lift: 2.4, t: 3.4, ridge: 3, span: 10 });
    b.both(gold, '35,139 35.6,160 14,160 12,136', { lift: 1.4, t: 3 });
    for (const y of [143, 149, 155]) b.both(dark, bar(15, y, 34, y + 1.4, 0.9), { lift: 4.3, ...thread });
    b.bolts(steel, '13.4,109.4 32,133 40.6,100', 1, 5.6);
    // arc reactor
    const z = chest.surface(48, 116) + 1.6;
    kit.add(gold, disc(48, 116, z, 13.6, 4, 40), kit.body);
    kit.add(dark, disc(48, 116, z + 1.2, 11.6, 3.4, 40), kit.body);
    kit.add(steel, new TorusGeometry(10.4, 1.1, 10, 40).translate(48, -116, z + 3), kit.body);
    const reactor = kit.part(48, 116, z, kit.body);
    for (let i = 0; i < 10; i++) kit.add(blue, new BoxGeometry(3.4, 1.7, 1.4).translate(7.6, 0, z + 3.2).rotateZ((i / 10) * Math.PI * 2).translate(48, -116, 0), reactor.inner);
    kit.add(steel, new TorusGeometry(5, 0.6, 8, 32).translate(48, -116, z + 3.6), kit.body);
    kit.add(white, disc(48, 116, z + 2.6, 4.3, 2.4), kit.body);
    // shoulders
    twins(48, 50, (x, s) => {
        kit.add(crimson, shell(x, 116, -6, [20, 22, 21], 0, 0.36, -s * 0.5), kit.body);
        kit.add(gold, shell(x, 116, -6, [19, 21, 20], 0.36, 0.5, -s * 0.5), kit.body);
        kit.add(crimson, shell(x, 119, -6, [19.6, 22, 20.6], 0.48, 0.72, -s * 0.5), kit.body);
        kit.add(deep, shell(x, 122, -6, [17, 22, 18], 0.6, 1, 0), kit.body);
        kit.add(gold, disc(x + s * 1, 112, 13.6, 3, 1.4), kit.body);
        kit.add(dark, disc(x + s * 1, 112, 14.4, 1.7, 1), kit.body);
    });
    const sprites = [
        kit.halo('#38bdf8', 35.5, 44.3, head.surface(35.5, 44.3) + 7, 20, 0.9, to), kit.halo('#38bdf8', 60.5, 44.3, head.surface(60.5, 44.3) + 7, 20, 0.9, to),
        kit.halo('#38bdf8', 48, 116, z + 8, 46, 0.9, kit.body),
    ];
    return figure(kit, {
        sprites,
        talk: (v) => { mouth.pivot.scale.y = 0.3 + v * 3; },
        // the faceplate folds up
        move: (time, energy, act) => {
            visor.pivot.rotation.x = -act * 1.25;
            visor.pivot.position.set(48, -20 + act * 5, -4 + act * 3);
            reactor.pivot.rotation.z = time * (0.25 + energy * 1.4) + act * 2;
        },
    });
};

const batman = (kit) => {
    const cx = 48;
    const suit = kit.metal('#2b3240', { roughness: 0.5, metalness: 0.45, wear: 0.35 });
    const plateGrey = kit.metal('#434e62', { roughness: 0.4, metalness: 0.6 });
    const dark = kit.metal('#12161f', { roughness: 0.55, metalness: 0.4, wear: 0.3, side: DoubleSide });
    const gold = kit.metal('#eeb20c', { roughness: 0.24, wear: 0.5 });
    const skinTone = kit.metal('#a87455', { roughness: 0.62, metalness: 0, wear: 0 });
    const lip = kit.metal('#7d4a3b', { roughness: 0.6, metalness: 0, wear: 0 });
    const white = kit.glow('#fff6d0');
    // the face below the cowl, with a square jaw
    const square = (x, y) => 0.4 * Math.exp(-(((Math.abs(x) - 17) / 7) ** 2) - ((y - 79) / 7) ** 2);
    const jaw = kit.part(cx, 66, 6);
    kit.add(skinTone, humanHead({ cx, from: 50, to: 91, rows: 90, turns: 200, grow: square, keep: (x, y, z) => z > 2 }), jaw.inner, { fly: 0 });
    const mouthOpen = (x, y) => Math.abs(x) < 8.4 - Math.abs(y - 72.6) * 1.3 && Math.abs(y - 72.6) < 3.4;
    kit.add(lip, humanHead({ cx, from: 68, to: 78, rows: 60, turns: 320, grow: (x, y) => square(x, y) + 0.12, keep: (x, y, z) => z > 20 && mouthOpen(x, y) }), jaw.inner, { fly: 0 });
    // The cowl ends in the straight cheek guards.
    const edge = (x) => (Math.abs(x) < 15 ? 62.5 - Math.max(0, 5 - Math.abs(x)) * 0.5 : 62.5 + (Math.abs(x) - 15) * 2.7);
    kit.add(suit, humanHead({
        cx, rows: 260, turns: 260, grow: (x, y) => 2.4 + 0.6 * Math.min(1, Math.max(0, (y - 56) / 6)) + square(x, y), keep: (x, y, z) => z < 3 || y < edge(x),
    }), kit.head, { fly: 0 });
    // a rim along the edge of the cowl
    const rim = kit.on({ surface: (x, y) => skinDepth(x - cx, y) + 1.6, centre: [cx, 48] });
    rim.both(plateGrey, '29.6,61.4 44,61.6 45.6,60 45.6,62.2 44.4,63.6 33.4,63.6 27.4,80 24.8,80', { lift: 0.6, t: 1.5, bevel: 0.5, finest: 2 });
    const head = { surface: (x, y) => { const a = Math.min(1, Math.abs(x - cx) / 31); return 33.5 * (1 - a ** 2.4) ** 0.5 - Math.max(0, 26 - y) * 0.55; }, centre: [cx, 48] };
    const { one, both } = kit.on(head);
    // ears
    twins(cx, 18.5, (x, s) => {
        const ear = new ConeGeometry(10, 46, 4, 8).rotateY(Math.PI / 4).scale(0.8, 1, 1.15);
        const p = ear.attributes.position;
        for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + 23) / 46; p.setX(i, p.getX(i) + s * (-0.8 + 3.4 * k * k)); p.setZ(i, p.getZ(i) - 5 * k); }
        ear.computeVertexNormals();
        kit.add(suit, ear.rotateZ(-s * 0.05).translate(x, -11, 2));
        kit.add(dark, new ConeGeometry(4, 32, 3).rotateY(Math.PI).scale(0.8, 1, 0.5).translate(x + s * 0.4, -11, 7));
    });
    // brow, nose guard and eyes
    both(plateGrey, '30,37 40,42 47.8,44.6 47.8,49 40,46.4 28.4,42.4', { lift: 1.8, t: 2.6, ridge: 2.6, span: 24 });
    one(plateGrey, '45.6,45 50.4,45 52.6,60 48,64 43.4,60', { lift: 1.2, t: 2.2, ridge: 7.4, span: 6, finest: 2 });
    both(dark, '30.6,44 43.4,48.6 41,53.4 31.6,50.6', { lift: 0.1, t: 1 });
    both(white, '32.2,46.2 42,49.6 39.8,52 32.8,49.8', { lift: 0.9, t: 0.7, bevel: 0.25 });
    both(dark, bar(30.4, 56, 40, 60.4, 0.8), { lift: 0.8, ...thread });

    // body: cape, armour and emblem
    kit.add(dark, rod([cx, 78, -6], [cx, 106, -8], 15, 19, 30), kit.body);
    const chest = createChest(cx, 27);
    const b = kit.on(chest, kit.body);
    kit.add(suit, chest.skull(), kit.body, { fly: 0 });
    b.both(plateGrey, '46.6,107 46.6,129 34,137 13,131 7,113 24,104', { lift: 0.8, t: 3.6 });
    b.both(suit, bar(12, 118, 24, 108, 0.9), { lift: 4.5, ...thread });
    b.both(suit, bar(20, 133, 44, 130, 0.9), { lift: 4.5, ...thread });
    for (const [y, w] of [[137, 13], [144, 12], [151, 11]]) b.both(plateGrey, `${cx - 1},${y} ${cx - 1},${y + 5.6} ${cx - w},${y + 5.6} ${cx - w - 1},${y}`, { lift: 1.4, t: 2.8 });
    b.both(plateGrey, '32,139 33,160 14,160 11,136', { lift: 0.8, t: 2.8 });
    one(gold, '20,111 33,109.6 41.6,113.4 44.6,109.4 48,112 51.4,109.4 54.4,113.4 63,109.6 76,111 68,117.4 60,116.6 54,121.4 48,127 42,121.4 36,116.6 28,117.4', { flat: 28, t: 2.2, bevel: 0.6, ridge: 2, span: 26 }, kit.body);
    twins(cx, 49, (x, s) => {
        kit.add(plateGrey, shell(x, 118, -8, [19, 21, 20], 0, 0.42, -s * 0.5), kit.body);
        kit.add(suit, shell(x, 121, -8, [18, 21, 19], 0.4, 0.8, -s * 0.4), kit.body);
    });
    // the cape lies on the shoulders and falls behind him
    const cape = kit.part(cx, 96, -14, kit.body);
    const cloth = new PlaneGeometry(170, 84, 60, 24);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / 85;
        const v = (42 - p.getY(i)) / 84;
        const fold = Math.sin(u * 17) * (0.6 + v * 3.4);
        p.setXYZ(i, cx + u * (30 + v * 58), -(86 + v * 78 + Math.abs(u) ** 1.6 * 14 * (1 - v)), -16 + 22 * (1 - v) * (1 - v) * (0.35 + Math.abs(u)) - v * 10 + fold);
    }
    cloth.computeVertexNormals();
    kit.add(dark, cloth, cape.inner, { fly: 0 });
    twins(cx, 27, (x) => kit.add(gold, disc(x, 101, 17, 3, 2, 20), kit.body));
    const sprites = [
        kit.halo('#fde68a', 37, 49, head.surface(37, 49) + 5, 15, 0.7), kit.halo('#fde68a', 59, 49, head.surface(59, 49) + 5, 15, 0.7),
    ];
    return figure(kit, {
        sprites, size: 0.9, sink: 13,
        talk: (v) => { jaw.pivot.position.y = -66 - v * 1.7; jaw.pivot.rotation.x = v * 0.05; },
        // the cape spreads
        move: (time, energy, act) => {
            cape.pivot.scale.set(1 + act * 0.5, 1 + act * 0.14, 1);
            cape.pivot.rotation.x = Math.sin(time * 0.9) * 0.02 - act * 0.1;
            cape.pivot.position.y = -96 + act * 12;
        },
    });
};

const bumblebee = (kit) => {
    const top = [48, 13];
    const left = [...curve(top, [30, 13], [19, 25], [19, 42]), [21, 60], [31, 76], [41, 83]];
    const head = createHead([top, ...left, ...mirror(left, 48)].reverse(), [48, 47], 31);
    const { one, both, bolts } = kit.on(head);
    const yellow = kit.metal('#f0b106', { roughness: 0.26, metalness: 0.6 });
    const steel = kit.metal('#6d7b90', { roughness: 0.3 });
    const dark = kit.metal('#131a26', { roughness: 0.5, wear: 0.5 });
    const glass = kit.metal('#0b2030', { metalness: 0.9, roughness: 0.08, wear: 0 });
    const red = kit.metal('#e5342f', { emissive: '#7a0d0a' });
    const cyan = kit.glow('#48c8ff');
    const white = kit.glow('#f4fdff');
    kit.add(yellow, head.skull(), kit.head, { fly: 0 });
    // horns and ears
    const horns = [-1, 1].map((s) => {
        const horn = kit.part(48 + s * 18, 24, 0);
        const side = (material, text, o) => { const p = pts(text); one(material, s < 0 ? p : mirror(p, 48), o, horn.inner); };
        side(yellow, '27,26 17,9 22.5,6 35,21', { flat: -2, t: 7, bevel: 1.6 });
        side(dark, '20.6,11.6 22.4,10.6 29.6,20.6 27.6,21.8', { flat: 4.6, t: 1, bevel: 0.3 });
        return horn;
    });
    both(steel, '14.5,38 21,38 21,56 14.5,56', { flat: -6, t: 11, bevel: 1.6 });
    twins(48, 30.4, (x) => { kit.add(dark, disc(x, 47, 5.4, 3.6, 1.6)); kit.add(steel, disc(x, 47, 6.4, 2, 1)); });
    // stripes and the crest
    both(dark, '35.6,16.4 41.6,14.6 43.6,32 37.6,32.6', { lift: 0.4, t: 0.9, bevel: 0.3 });
    both(dark, bar(28, 22, 26, 33, 0.7), { lift: 0.3, ...thread });
    one(steel, '44.6,14.6 51.4,14.6 53.4,33 48,37 42.6,33', { lift: 1, t: 3, ridge: 3, span: 7 });
    one(red, '46.2,21 49.8,21 50.8,28 48,30.6 45.2,28', { lift: 4.2, t: 1, bevel: 0.3, ridge: 3, span: 7 });
    // face
    one(dark, '25,36 48,39 71,36 70,59 59,75 37,75 26,59', { lift: 0.4, t: 1.4 });
    both(steel, '27,38 47,40.6 47,52 36,60 28,56', { lift: 1, t: 1.6 });
    both(yellow, '24,33 47.6,37 47.6,40.6 25,37.6', { lift: 2.4, t: 2.4, ridge: 2, span: 24 });
    both(yellow, '21.5,49 33,54 37,71 26,63.5', { lift: 2, t: 3 });
    both(dark, bar(25.6, 55, 32, 65.4, 0.8), { lift: 5.1, ...thread });
    one(steel, '45.6,42 50.4,42 52,52.6 48,55 44,52.6', { lift: 2.6, t: 2, ridge: 4, span: 6, finest: 2 });
    // round eyes with shutters
    const lids = [];
    for (const x of [36, 60]) {
        const z = head.surface(x, 46);
        kit.add(dark, disc(x, 46, z + 3, 6.6, 4));
        kit.add(steel, new TorusGeometry(6.2, 0.7, 8, 32).translate(x, -46, z + 5));
        for (let i = 0; i < 8; i++) kit.add(steel, new BoxGeometry(1.4, 0.7, 0.8).translate(5.3, 0, 0).rotateZ((i / 8) * Math.PI * 2).translate(x, -46, z + 5.6));
        kit.add(cyan, disc(x, 46, z + 4.6, 4.9, 2));
        kit.add(white, disc(x, 46, z + 5, 2, 2));
        const lid = kit.part(x, 40.4, z + 6);
        kit.add(yellow, new BoxGeometry(12, 3, 1.4).translate(x, -40.6, z + 6), lid.inner);
        lids.push(lid);
    }
    // the radio he talks through
    const z = head.surface(48, 65) + 3;
    kit.add(steel, disc(48, 65, z, 10, 5));
    kit.add(yellow, new TorusGeometry(9, 1, 8, 36).translate(48, -65, z + 2.6));
    const radio = kit.part(48, 65, z + 3);
    kit.add(dark, disc(48, 65, z + 3, 7.4, 2), radio.inner);
    kit.add(cyan, new TorusGeometry(5.8, 0.5, 8, 32).translate(48, -65, z + 4.2), radio.inner);
    kit.add(cyan, disc(48, 65, z + 4, 3.6, 1.6), radio.inner);
    for (const a of [0, Math.PI / 2]) kit.add(dark, new BoxGeometry(12, 1, 1).rotateZ(a).translate(48, -65, z + 5), radio.inner);
    one(yellow, '40,76 56,76 53,84 43,84', { lift: 2.4, t: 3, ridge: 3, span: 10 });
    bolts(steel, '24.6,60 34.6,73.4 26,42', 0.9, 2.4);

    // body: bonnet, headlights and doors
    kit.raise(5);
    addNeck(kit, 48, dark, steel, yellow);
    const chest = createChest(48, 27);
    const b = kit.on(chest, kit.body);
    kit.add(dark, chest.skull(), kit.body, { fly: 0 });
    b.both(steel, '45,95 44,101 26,105 14,101 30,94', { lift: 1.6, t: 4 });
    b.both(yellow, '47.6,103 47.6,132 36,136 10,130 6,113 24,104', { lift: 1, t: 4.6, ridge: 2, span: 34 });
    b.both(dark, '44,103.6 37,104.6 34.4,134.4 42,133.4', { lift: 5.4, t: 0.7, bevel: 0.25, ridge: 2, span: 34 });
    b.both(dark, bar(11, 116, 31, 109, 0.8), { lift: 5.6, ...thread });
    b.one(dark, '30,138 66,138 62,152 34,152', { lift: 2, t: 2.4 });
    for (const y of [141, 145, 149]) b.one(steel, bar(35, y, 61, y, 1.2), { lift: 4.5, ...thin });
    b.both(yellow, '27,138 32,160 12,160 10,135', { lift: 1.2, t: 3.4 });
    twins(48, 27, (x) => {
        const h = chest.surface(x, 124) + 4;
        kit.add(steel, disc(x, 124, h, 7.4, 4), kit.body);
        kit.add(white, disc(x, 124, h + 1.2, 5.4, 2.6), kit.body);
        kit.add(steel, new TorusGeometry(6.4, 0.9, 8, 30).translate(x, -124, h + 2), kit.body);
    });
    // car doors as wings
    const flat = { surface: () => 0, centre: [48, 100] };
    const doors = [-1, 1].map((s) => {
        const door = kit.part(48 + s * 34, 110, -20, kit.body);
        const side = (material, text, o) => { const p = pts(text); kit.add(material, plate(flat, s < 0 ? p : mirror(p, 48), o), door.inner); };
        side(yellow, '16,112 -8,60 -20,56 -26,74 -14,112 4,122', { flat: -24, t: 4, bevel: 1.2 });
        side(glass, '4,88 -9,64 -17,61.6 -20.6,74 -12,92', { flat: -19.6, t: 1, bevel: 0.4 });
        side(dark, bar(-13, 98, 8, 94, 1.2).map((p) => p.join(',')).join(' '), { flat: -19.4, ...thin });
        return door;
    });
    twins(48, 50, (x, s) => {
        kit.add(yellow, shell(x, 116, -6, [18, 20, 19], 0, 0.42, -s * 0.5), kit.body);
        kit.add(steel, shell(x, 116, -6, [17, 19, 18], 0.42, 0.54, -s * 0.5), kit.body);
        kit.add(dark, shell(x, 119, -6, [16, 20, 17], 0.5, 1, -s * 0.3), kit.body);
        kit.add(dark, disc(x, 111, 11.4, 4, 2), kit.body);
        kit.add(steel, disc(x, 111, 12.4, 2.4, 1.6), kit.body);
    });
    const lamp = chest.surface(21, 124) + 12;
    const sprites = [
        kit.halo('#38bdf8', 36, 46, head.surface(36, 46) + 8, 20), kit.halo('#38bdf8', 60, 46, head.surface(60, 46) + 8, 20),
        kit.halo('#38bdf8', 48, 65, z + 8, 20, 0.7), kit.halo('#e0f2fe', 21, 124, lamp, 26, 0.6, kit.body), kit.halo('#e0f2fe', 75, 124, lamp, 26, 0.6, kit.body),
    ];
    return figure(kit, {
        sprites,
        talk: (v) => { radio.pivot.scale.setScalar(1 + v * 0.22); },
        // the doors flap and the horns perk up
        move: (time, energy, act) => {
            radio.pivot.rotation.z = -time * (0.3 + energy);
            const flap = act * (0.32 + 0.12 * Math.sin(time * 16));
            doors.forEach((d, i) => { d.pivot.rotation.z = (i ? -1 : 1) * flap; });
            horns.forEach((h, i) => { h.pivot.rotation.z = (i ? -1 : 1) * (Math.sin(time * 1.7 + i) * 0.05 - act * 0.3); });
            const blink = Math.max(0, 1 - Math.abs(((time * 0.23) % 1) - 0.5) * 60);
            lids.forEach((l) => { l.pivot.scale.y = 1 + blink * 3.2; });
        },
    });
};

// JARVIS has no armour: he is a hologram of light, with the arc reactor of his
// drawing in the chest and its rings around the head.
const HOLO_VERT = /* glsl */`
  uniform float uTalk, uBuild, uTime;
  uniform float uHead;
  varying vec3 vPlace;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vPlace = position;
    vec3 p = position;
    float y = -position.y;
    p.y -= uHead * smoothstep(72.4, 73.4, y) * smoothstep(0.0, 14.0, position.z) * uTalk * 2.4;
    float slip = step(0.86, fract(sin(floor(y * 0.7) * 12.9 + floor(uTime * 9.0)) * 437.5));
    p.x += slip * (uBuild * 16.0 + 0.35) * sin(uTime * 40.0 + y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const HOLO_FRAG = /* glsl */`
  uniform float uBuild, uTime, uPower, uLight, uHead;
  uniform vec3 uWarm, uCool;
  varying vec3 vPlace;
  varying vec3 vN;
  varying vec3 vView;
  ${NOISE}
  void main() {
    float y = -vPlace.y;
    float up = 1.0 - clamp((y - 6.0) / 150.0, 0.0, 1.0); // builds from the chest up
    float front = 1.0 - uBuild * 1.12;
    if (up > front + 0.03 * noise3(vPlace * 0.4)) discard;
    vec3 n = normalize(vN);
    float facing = abs(dot(n, vView));
    float rim = pow(1.0 - facing, 1.7);
    float slice = (y + vPlace.z * 0.62) / 2.1;
    float w = fwidth(slice);
    float line = smoothstep(0.2 + w, 0.2, abs(fract(slice) - 0.5));
    // circuits: a grid whose cells are on or off
    vec2 cell = vec2(vPlace.x, y) * 0.16;
    float on = step(0.72, hash3(vec3(floor(cell), 3.0)));
    vec2 q = abs(fract(cell) - 0.5);
    float circuit = on * (smoothstep(0.17, 0.1, length(q)) + smoothstep(0.05, 0.02, q.y) * step(q.x, 0.5) * 0.6) * smoothstep(0.1, 0.5, n.z);
    float pulse = 0.55 + 0.45 * sin(uTime * 2.4 - y * 0.12 + hash3(vec3(floor(cell), 1.0)) * 6.0);
    float sweep = exp(-pow((fract(uTime * 0.16) * 190.0 - 15.0 - y) / 5.0, 2.0));
    float shade = pow(clamp(dot(n, normalize(vec3(-0.62, 0.5, 0.6))), 0.0, 1.0), 1.6) * 1.5;
    vec3 col = uWarm * (line * (0.85 * shade + 0.1) + shade * 0.16 + rim * 0.9) + uCool * (circuit * pulse * 0.7 + rim * 0.35 + sweep * 0.6);
    col += (uWarm + 0.4) * smoothstep(0.05, 0.0, front - up) * step(0.001, uBuild) * 1.6;
    float a = clamp(line * (0.75 * shade + 0.12) + shade * 0.2 + rim * 0.85 + circuit * pulse * 0.6 + sweep * 0.25, 0.0, 1.0);
    a *= 1.0 - smoothstep(128.0, 158.0, y);
    gl_FragColor = uLight > 0.5 ? vec4(mix(uWarm, uCool, clamp(circuit + rim * 0.4, 0.0, 1.0)) * 0.8, a) : vec4(col * (0.25 + 0.75 * uPower), a);
    #include <colorspace_fragment>
  }`;

const jarvis = (kit) => {
    const holo = (uHead) => kit.keep(new ShaderMaterial({
        vertexShader: HOLO_VERT, fragmentShader: HOLO_FRAG, transparent: true, blending: kit.light ? NormalBlending : AdditiveBlending,
        uniforms: {
            ...kit.uniforms, uTalk, uHead: { value: uHead }, uLight: { value: kit.light ? 1 : 0 },
            uWarm: { value: new Color('#ff9d1c') }, uCool: { value: new Color('#35d6ff') },
        },
    }));
    const uTalk = { value: 0 };
    const face = new Mesh(humanHead({ rows: 150, turns: 150 }), holo(1));
    kit.head.add(face);
    const bust = new Mesh(humanBust(), holo(0));
    bust.renderOrder = -1;
    kit.body.add(bust);
    const cyan = kit.glow('#35d6ff');
    const amber = kit.glow('#ffab2e');
    const white = kit.glow('#fffaf0');
    twins(50, 11.6, (x, s) => kit.add(white, new SphereGeometry(1, 20, 12).scale(3.6, 1.15, 1).rotateZ(-s * 0.08).translate(x, -49, 29.4)));
    // reactor
    const z = 26;
    const core = kit.part(50, 120, z, kit.body);
    kit.add(amber, new TorusGeometry(10.6, 0.8, 8, 48).translate(50, -120, z), core.inner);
    for (let i = 0; i < 12; i++) kit.add(i % 2 ? cyan : amber, new BoxGeometry(3.4, 1.5, 1).translate(8, 0, z).rotateZ((i / 12) * Math.PI * 2).translate(50, -120, 0), core.inner);
    kit.add(white, new SphereGeometry(4, 24, 16).translate(50, -120, z), core.inner);
    // short arcs on circles around the head
    const ring = (r, tube, arcs, fill, material, y, parent) => {
        const g = new Group();
        g.position.set(50, -y, -16);
        for (let i = 0; i < arcs; i++) kit.add(material, new TorusGeometry(r, tube, 6, 26, ((Math.PI * 2) / arcs) * fill).rotateZ((i / arcs) * Math.PI * 2), g);
        parent.add(g);
        return g;
    };
    const rings = [ring(44, 0.45, 3, 0.7, cyan, 50, kit.head), ring(48.5, 0.8, 4, 0.55, amber, 50, kit.head), ring(53, 0.3, 24, 0.5, cyan, 50, kit.head)];
    const sprites = [kit.halo('#ffb340', 50, 120, z + 6, 44, 0.9, kit.body), kit.halo('#ffd28a', 38.4, 49, 33, 14, 0.7), kit.halo('#ffd28a', 61.6, 49, 33, 14, 0.7)];
    let turn = 0;
    let last = 0;
    return figure(kit, {
        sprites,
        talk: (v) => { uTalk.value = v; core.pivot.scale.setScalar(1 + v * 0.35); },
        // the rings open up and spin
        move: (time, energy, act) => {
            turn += Math.min(Math.max(time - last, 0), 0.05) * (1 + energy * 2.2 + act * 5);
            last = time;
            const open = (1 + act * 0.16) * (1 - kit.uniforms.uBuild.value * 0.7);
            rings.forEach((r) => r.scale.setScalar(Math.max(open, 0.01)));
            // behind the head, like a halo that leans
            rings[0].rotation.set(0.5 + Math.sin(turn * 0.4) * 0.12, 0.2, turn * 0.5);
            rings[1].rotation.set(0.42, -0.3 + Math.sin(turn * 0.3) * 0.1, -turn * 0.32);
            rings[2].rotation.set(0.46, 0, turn * 0.18);
            core.pivot.rotation.z = turn * 0.6;
        },
    });
};

// Ashwin: the Memoji of the guide with real depth. Every point of the picture
// is pushed forward by the shape it shows: head, hair, nose, glasses, beard.
const FACE_VERT = /* glsl */ `
  uniform float uTalk, uBuild;
  varying vec2 vUv;
  varying vec3 vN;
  varying float vAway;
  void main() {
    vUv = uv;
    vec3 p = position;
    // the jaw opens below the upper lip
    float jaw = smoothstep(0.395, 0.355, uv.y) * smoothstep(0.17, 0.3, uv.y) * smoothstep(0.32, 0.1, abs(uv.x - 0.5));
    p.y -= jaw * uTalk * 2.6;
    vec2 cell = floor(uv * 46.0);
    float seed = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
    float t = clamp(uBuild * 1.7 - (1.0 - uv.y) * 0.4 - seed * 0.3, 0.0, 1.0);
    vAway = t;
    p += t * t * vec3((uv.x - 0.5) * 90.0 + (seed - 0.5) * 40.0, (uv.y - 0.3) * 60.0 + seed * 30.0, 50.0 * seed);
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FACE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uRimA, uRimB;
  uniform float uBuild;
  varying vec2 vUv;
  varying vec3 vN;
  varying float vAway;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    if (c.a < 0.5) discard;
    // the picture breaks into squares of light
    vec2 q = abs(fract(vUv * 46.0) - 0.5);
    if (vAway > 0.0 && max(q.x, q.y) > 0.5 * (1.0 - vAway)) discard;
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    float light = 0.86 + 0.24 * dot(n, normalize(vec3(-0.35, 0.55, 0.75)));
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 4.0);
    vec3 col = c.rgb * light + mix(uRimA, uRimB, smoothstep(-0.4, 0.4, n.x)) * rim * 0.6;
    col = mix(col, uRimA * 1.4, smoothstep(0.0, 0.35, vAway) * 0.8);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
/** Depth of the picture at a pixel of its 500 x 500 grid, in the same units. */
const faceDepth = (x, y) => {
    const e = Math.hypot((x - 250) / 126, (y - 215) / 200);
    const skull = e < 1 ? 118 * Math.sqrt(1 - e ** 2.4) : 0;
    const body = -46 + 74 * Math.sqrt(Math.max(0, 1 - ((x - 250) / 205) ** 2)) * Math.min(1, Math.max(0, (y - 368) / 50));
    let z = y > 372 ? Math.max(skull, body) : skull;
    z += 24 * bump(x, y, 252, 262, 22, 24) + 9 * bump(x, y, 250, 225, 12, 34); // nose
    z += 13 * bump(x, y, 250, 345, 62, 40); // beard
    z += 24 * bump(x, y, 262, 78, 96, 46); // hair
    for (const cx of [187, 308]) { // glasses, with the eyes behind them
        const r = Math.hypot(x - cx, y - 233);
        z += 8 * Math.exp(-(((r - 44) / 7) ** 2)) - 5 * Math.exp(-((r / 30) ** 2));
    }
    return z;
};

const ashwin = (kit) => {
    const map = new TextureLoader().load('/avatar-emoji.png', kit.onLoad);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const size = 138; // his picture has shoulders of its own and stands on the lower edge
    const n = 184; // four per square of the shader
    const geometry = new PlaneGeometry(size, size, n, n);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = (p.getX(i) / size + 0.5) * 500;
        const y = (0.5 - p.getY(i) / size) * 500;
        p.setZ(i, (faceDepth(x, y) * size) / 500 - 6);
    }
    geometry.computeVertexNormals();
    geometry.translate(50, -73, 0);
    const uTalk = { value: 0 };
    const material = kit.keep(new ShaderMaterial({
        vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, side: DoubleSide,
        uniforms: { ...kit.uniforms, uMap: { value: map }, uTalk, uRimA: { value: new Color(kit.colors[0]) }, uRimB: { value: new Color(kit.colors[1]) } },
    }));
    material.map = map; // for dispose
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    kit.head.add(mesh);
    // A picture has no sides, so he turns a little less than the others.
    return figure(kit, {
        reach: 0.62,
        talk: (v) => { uTalk.value = v; },
        move: (time, energy, act) => { mesh.rotation.z = Math.sin(time * 9) * 0.03 * act; mesh.position.y = act * 3; },
    });
};

const BUILDERS = { ashwin, jarvis, optimus, megatron, ironman, batman, bumblebee };

/**
 * @param {string} id
 * @param {Object} o
 * @param {string[]} o.colors accent and second colour
 * @param {boolean} o.light light mode, where glow cannot be added to the background
 * @param {() => void} o.onLoad a picture has arrived
 */
export const buildAgent = (id, o) => (BUILDERS[id] ?? ashwin)(createKit(o));
