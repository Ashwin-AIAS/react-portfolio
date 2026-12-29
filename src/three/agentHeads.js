/**
 * The seven agents as 3D figures, made from the plates of their 2D drawings in
 * src/voice-guide/components/. Each builder returns
 * { group, talk(level), move(time, energy), dispose() }, in drawing units.
 */
import {
    AdditiveBlending, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
    NormalBlending, OctahedronGeometry, PlaneGeometry, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial,
    TextureLoader, TorusGeometry, SRGBColorSpace, BoxGeometry,
} from 'three';
import { createHead, curve, merge, mirror, plate, pts } from './plates';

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

let haloTexture = null;
const halo = () => {
    if (haloTexture) return haloTexture;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.38)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    haloTexture = new CanvasTexture(c);
    return haloTexture;
};
export const freeHalo = () => { haloTexture?.dispose(); haloTexture = null; };

/** Collects geometry per material, so that a figure is a handful of draw calls. */
const createKit = (planes, light) => {
    const materials = [];
    const keep = (m) => { m.clippingPlanes = planes; materials.push(m); return m; };
    const batches = new Map();
    const group = new Group();
    const kit = {
        group,
        metal: (color, o = {}) => keep(new MeshStandardMaterial({ color, metalness: 0.72, roughness: 0.34, ...o })),
        glow: (color, o = {}) => keep(new MeshBasicMaterial({ color, ...o })),
        keep,
        /** @param {Group} [parent] a part that moves on its own */
        add(material, geometry, parent = group) {
            const key = `${material.uuid}/${parent.uuid}`;
            if (!batches.has(key)) batches.set(key, { material, parent, list: [] });
            batches.get(key).list.push(geometry);
        },
        halo(color, x, y, z, size, opacity = 0.9, parent = group) {
            const sprite = new Sprite(keep(new SpriteMaterial({
                map: halo(), color, transparent: true, opacity: light ? opacity * 0.5 : opacity, depthWrite: false,
                blending: light ? NormalBlending : AdditiveBlending,
            })));
            sprite.position.set(x, -y, z);
            sprite.scale.setScalar(size);
            sprite.userData = { size, opacity: sprite.material.opacity };
            parent.add(sprite);
            return sprite;
        },
        /** A part that is scaled around its own middle. */
        part(x, y, z) {
            const g = new Group();
            g.position.set(x, -y, z);
            const inner = new Group();
            inner.position.set(-x, y, -z);
            g.add(inner);
            group.add(g);
            return { pivot: g, inner };
        },
        build() {
            for (const { material, parent, list } of batches.values()) parent.add(new Mesh(merge(list), material));
            batches.clear();
        },
        dispose() {
            group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
            materials.forEach((m) => { if (m.map && m.map !== haloTexture) m.map.dispose(); m.dispose(); });
        },
    };
    return kit;
};

const DARK = '#0b0f18';
const bar = (x0, y0, x1, y1, w) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    const [nx, ny] = [(-(y1 - y0) / l) * (w / 2), ((x1 - x0) / l) * (w / 2)];
    return [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]];
};
const thin = { t: 0.7, bevel: 0.2 };
const flare = (sprites, level, energy) => sprites.forEach((s) => {
    s.scale.setScalar(s.userData.size * (1 + level * 0.5 + energy * 0.12));
    s.material.opacity = s.userData.opacity * (0.75 + level * 0.25);
});

/** @param {number} [o.reach] how far the figure may turn, 1 is all the way */
const figure = (kit, { talk = () => {}, move = () => {}, sprites = [], reach = 1 }) => {
    kit.build();
    let level = 0;
    return {
        group: kit.group,
        reach,
        talk(v) { level = v; talk(v); },
        move(time, energy) { flare(sprites, level, energy * (0.5 + 0.5 * Math.sin(time * 5))); move(time, energy, level); },
        dispose: kit.dispose,
    };
};

const megatron = (kit) => {
    const head = createHead(pts('6,18 28,32 50,14 72,32 94,18 82,46 90,56 60,76 50,94 40,76 10,56 18,46'), [50, 50], 27);
    const both = (material, text, o) => { const p = pts(text); kit.add(material, plate(head, p, o)); kit.add(material, plate(head, mirror(p, 50), o)); };
    const steel = kit.metal('#6a5a8c', { roughness: 0.34 });
    const dark = kit.metal('#3a2d54', { roughness: 0.34 });
    const violet = kit.metal('#a34df0', { roughness: 0.22, emissive: '#5b1a94', emissiveIntensity: 0.55 });
    const socket = kit.metal('#07040c', { roughness: 0.7 });
    const red = kit.glow('#ff1f4b');
    const white = kit.glow('#ffe3ea');
    kit.add(steel, head.skull());
    // crown
    kit.add(violet, plate(head, pts('50,15.5 62,25 50,31 38,25'), { lift: 0.6, t: 1.5, grow: 0.9, ridge: 5 }));
    kit.add(dark, plate(head, pts('50,15.5 62,25 50,31 38,25'), { lift: 1.6, t: 2, ridge: 5 }));
    both(dark, '10,21 27,33.5 36,27 34,35 21,42', { lift: 0.5, t: 2 });
    both(violet, '9.5,20.5 27.5,33.2 27,35 14,27', { lift: 1.6, t: 1.4 });
    // brow, the frown that makes him look angry
    kit.add(violet, plate(head, pts('23,36.5 50,28.5 77,36.5 75,41 50,34.5 25,41'), { lift: 2.6, t: 3, ridge: 6 }));
    // cheeks
    both(dark, '19,47 28,53 39,74 15,55', { lift: 0.6, t: 2.4 });
    both(violet, '16.5,55.2 19.5,54 40,72.5 40.5,75.5', { lift: 1.8, t: 1.4 });
    // eyes
    both(socket, '27,41 47,39 45,53 29,52', { lift: 0.2, t: 1 });
    both(red, '29,43.5 45.5,42 43,50 30.5,49', { lift: 1.1, t: 0.8, bevel: 0.3 });
    both(white, '31,45.4 43.4,44.6 42.8,46.4 31.4,46.8', { lift: 2, t: 0.3, bevel: 0.1 });
    kit.add(dark, plate(head, pts('47.5,38 52.5,38 54,55 46,55'), { lift: 1, t: 2, ridge: 5, span: 8 }));
    // jaw with the vents
    const keel = { ridge: 5, span: 22 };
    kit.add(violet, plate(head, pts('29,55 71,55 58,76 50,82 42,76'), { lift: 0.8, t: 2, grow: 0.9, ...keel }));
    kit.add(dark, plate(head, pts('29,55 71,55 58,76 50,82 42,76'), { lift: 2, t: 2.4, ...keel }));
    const mouth = kit.part(50, 58.5, 0);
    for (const x of [34, 41, 48, 55, 62]) kit.add(red, plate(head, pts(`${x},58.5 ${x + 4.4},58.5 ${x + 4.4},70 ${x},70`), { lift: 5, t: 0.9, bevel: 0.25, ...keel }), mouth.inner);
    // the spark
    const spark = new Mesh(new OctahedronGeometry(5), kit.glow('#f0c4ff'));
    spark.scale.set(0.9, 1.15, 0.7);
    spark.position.set(50, -24.5, head.surface(50, 24.5) + 9);
    kit.group.add(spark);
    const sprites = [
        kit.halo('#ff1f4b', 37, 46, head.surface(37, 46) + 3, 26), kit.halo('#ff1f4b', 63, 46, head.surface(63, 46) + 3, 26),
        kit.halo('#c084fc', 50, 24.5, head.surface(50, 24.5) + 12, 24),
    ];
    return figure(kit, {
        sprites,
        talk: (v) => { mouth.pivot.scale.y = 0.45 + v * 0.75; },
        move: (time) => { spark.rotation.y = time * 1.3; },
    });
};

const optimus = (kit) => {
    const head = createHead(pts('50,6 84,20 84,56 72,86 50,95 28,86 16,56 16,20'), [50, 50], 31);
    const both = (material, text, o) => { const p = pts(text); kit.add(material, plate(head, p, o)); kit.add(material, plate(head, mirror(p, 50), o)); };
    const blue = kit.metal('#2458dc', { roughness: 0.28 });
    const navy = kit.metal('#16337f', { roughness: 0.4 });
    const crimson = kit.metal('#d3202c', { roughness: 0.28 });
    const chrome = kit.metal('#d4dce8', { metalness: 0.9, roughness: 0.2 });
    const dark = kit.metal(DARK, { roughness: 0.6 });
    const gold = kit.metal('#f2a71b', { roughness: 0.28 });
    const cyan = kit.glow('#3df4ff');
    const white = kit.glow('#f2ffff');
    kit.add(navy, head.skull());
    // antennas
    both(blue, '20,50 11.5,47 7,14 13,16 21,30', { flat: -3, t: 7, bevel: 1.4 });
    both(chrome, '9.5,20 12.5,20.5 17,40 14,40', { flat: 4.4, t: 1, bevel: 0.3 });
    // helmet shells and the crest
    both(blue, '46,8.5 23,18 20,35 34,38 38,22', { lift: 0.5, t: 2.6 });
    both(blue, '20,55 33,58 38,78 30,83', { lift: 0.5, t: 2.4 });
    kit.add(chrome, plate(head, pts('34,20 50,7.5 66,20 61.5,37 38.5,37'), { lift: 1.6, t: 2, grow: 0.8, ridge: 6 }));
    kit.add(blue, plate(head, pts('34,20 50,7.5 66,20 61.5,37 38.5,37'), { lift: 3, t: 2.6, ridge: 6 }));
    kit.add(chrome, plate(head, pts('47.4,9 52.6,9 51.6,37 48.4,37'), { lift: 6, t: 2.6, ridge: 5 }));
    // temples
    both(crimson, '20,37.5 35,41 34,56 18.5,52', { lift: 1.8, t: 3 });
    both(chrome, bar(22, 44, 33, 47, 1.3).map((p) => p.join(',')).join(' '), { lift: 5, ...thin });
    // visor and eyes
    kit.add(dark, plate(head, pts('31,39.5 50,42.5 69,39.5 68,52 50,54 32,52'), { lift: 0.3, t: 1 }));
    kit.add(blue, plate(head, pts('31,38 50,41.5 69,38 68,42.5 50,45.5 32,42.5'), { lift: 2, t: 2.6, ridge: 2 }));
    both(cyan, '33.5,45 45.5,46 42.5,51.5 32.5,50', { lift: 1.2, t: 0.8, bevel: 0.3 });
    both(white, '34.5,47 43.6,47.6 43,49 34.3,48.6', { lift: 2.1, t: 0.3, bevel: 0.1 });
    kit.add(navy, plate(head, pts('50,45 56,56 44,56'), { lift: 2, t: 2, ridge: 5, span: 8 }));
    // battle mask
    const mask = kit.part(50, 57, 0);
    const keel = { ridge: 8, span: 16 };
    kit.add(navy, plate(head, pts('36,56.5 64,56.5 59,78 50,83 41,78'), { lift: 1, t: 2, grow: 0.9, ...keel }), mask.inner);
    kit.add(chrome, plate(head, pts('36,56.5 64,56.5 59,78 50,83 41,78'), { lift: 2.4, t: 2.6, ...keel }), mask.inner);
    for (const [y, w] of [[62, 9.5], [67, 7.8], [72, 6]]) kit.add(dark, plate(head, bar(50 - w, y, 50 + w, y, 1.7), { lift: 5, ...thin, ...keel }), mask.inner);
    // matrix collar
    kit.add(gold, plate(head, pts('32,85 50,79 68,85 50,97'), { flat: 13, t: 4, ridge: 5, span: 18 }));
    const crystal = new Mesh(new OctahedronGeometry(4.6), kit.glow('#a5f3fc'));
    crystal.position.set(50, -87, 23);
    kit.group.add(crystal);
    const sprites = [
        kit.halo('#00e5ff', 39, 48.5, head.surface(39, 48.5) + 3, 26), kit.halo('#00e5ff', 61, 48.5, head.surface(61, 48.5) + 3, 26),
        kit.halo('#38bdf8', 50, 87, 27, 22),
    ];
    return figure(kit, {
        sprites,
        talk: (v) => { mask.pivot.scale.y = 1 + v * 0.2; mask.pivot.position.z = v * 1.5; },
        move: (time) => { crystal.rotation.y = time * 1.4; },
    });
};

const ironman = (kit) => {
    const top = [48, 11];
    const left = [...curve(top, [31, 11], [20, 22], [20, 39]), [22, 59], [30, 74], [40, 81]];
    const outline = [top, ...left, ...mirror(left, 48)];
    // the drawing runs the other way round
    const head = createHead(outline.reverse(), [48, 46], 32);
    const both = (material, text, o) => { const p = pts(text); kit.add(material, plate(head, p, o)); kit.add(material, plate(head, mirror(p, 48), o)); };
    const crimson = kit.metal('#c81e2c', { roughness: 0.22, metalness: 0.8 });
    const deep = kit.metal('#6d0f16', { roughness: 0.4 });
    const gold = kit.metal('#f3b02c', { roughness: 0.24, metalness: 0.85 });
    const dark = kit.metal('#1a0a0c', { roughness: 0.7 });
    const blue = kit.glow('#4cc9ff');
    const white = kit.glow('#effbff');
    kit.add(crimson, head.skull());
    // crown and cheek shells
    kit.add(deep, plate(head, pts('47,12 49,12 49,28 47,28'), { lift: -0.4, t: 1.4, bevel: 0.3 }));
    both(crimson, '46,12.5 33,16.5 24,27 25.5,33 34.5,21.5 42,26.5 46,26.5', { lift: 0.4, t: 2.2 });
    both(crimson, '22,40 25.5,37 26.5,55 36,70 30.5,72 23.5,58', { lift: 0.4, t: 2.4 });
    both(deep, '16,37 22,34 22.5,55 17.5,58', { flat: -5, t: 9, bevel: 1.4 });
    both(gold, '17.4,41 20.6,40 20.8,52 18.4,53', { flat: 4.4, t: 1, bevel: 0.3 });
    // faceplate
    const face = pts('34,22 42,27.5 54,27.5 62,22 70,34 69,54 59.5,69 55,75 41,75 36.5,69 27,54 26,34');
    kit.add(dark, plate(head, face, { lift: 0.2, t: 1.6, grow: 0.8 }));
    kit.add(gold, plate(head, face, { lift: 1.6, t: 2.4, ridge: 2.4, span: 22 }));
    const keel = { ridge: 2.4, span: 22 };
    // brow and nose, so that the eyes sit in their shadow
    both(gold, '28,35 41,39.5 47.8,38.5 47.8,41.5 41,42.8 27.6,39.5', { lift: 3.6, t: 1.8, ...keel });
    kit.add(gold, plate(head, pts('45,41 51,41 53,56 43,56'), { lift: 3.4, t: 1.8, ridge: 4, span: 8 }));
    both(dark, bar(28.5, 47, 36, 54, 1.1).map((p) => p.join(',')).join(' '), { lift: 3.7, ...thin, ...keel });
    both(dark, bar(36, 54, 39, 67, 1.1).map((p) => p.join(',')).join(' '), { lift: 3.7, ...thin, ...keel });
    both(dark, '28,40.6 43.4,43.6 41,48 28,45', { lift: 3.4, t: 1, bevel: 0.3, ...keel });
    both(white, '29.4,41.8 42,44.2 40.4,46.8 29.2,44.4', { lift: 4.1, t: 0.7, bevel: 0.25, ...keel });
    // mouth slit
    kit.add(dark, plate(head, pts('36,62.6 41,60.8 55,60.8 60,62.6 56.5,66.4 39.5,66.4'), { lift: 3.5, t: 1, bevel: 0.3, ...keel }));
    const mouth = kit.part(48, 63.4, 0);
    kit.add(blue, plate(head, pts('39,63.4 42,62.4 54,62.4 57,63.4 54,64.6 42,64.6'), { lift: 4.4, t: 0.5, bevel: 0.2, ...keel }), mouth.inner);
    kit.add(crimson, plate(head, pts('41,71 55,71 53,80 43,80'), { lift: 3, t: 2.4, ridge: 4, span: 10 }));
    // collar with the reactor
    kit.add(deep, plate(head, pts('28,78 68,78 63,92 33,92'), { flat: -2, t: 9, bevel: 1.6 }));
    kit.add(gold, plate(head, pts('39.5,82 56.5,82 48,95'), { flat: 7, t: 2, bevel: 0.6 }));
    kit.add(white, plate(head, pts('42.6,83.6 53.4,83.6 48,91.8'), { flat: 8.8, t: 1, bevel: 0.3 }));
    const sprites = [
        kit.halo('#38bdf8', 35.5, 44.3, head.surface(35.5, 44.3) + 7, 22), kit.halo('#38bdf8', 60.5, 44.3, head.surface(60.5, 44.3) + 7, 22),
        kit.halo('#38bdf8', 48, 86.5, 12, 26),
    ];
    return figure(kit, { sprites, talk: (v) => { mouth.pivot.scale.y = 1 + v * 2.4; } });
};

const batman = (kit) => {
    const head = createHead(pts('36,21 48,18.5 60,21 73,34 73,56 64,72 55,80 41,80 32,72 23,56 23,34'), [48, 48], 30);
    const both = (material, text, o) => { const p = pts(text); kit.add(material, plate(head, p, o)); kit.add(material, plate(head, mirror(p, 48), o)); };
    const carbon = kit.metal('#39435a', { roughness: 0.46, metalness: 0.6 });
    const steel = kit.metal('#55627c', { roughness: 0.36 });
    const dark = kit.metal('#141a26', { roughness: 0.55 });
    const gold = kit.metal('#f0b90b', { roughness: 0.25 });
    const amber = kit.glow('#ffd84a');
    const white = kit.glow('#fffbe0');
    kit.add(carbon, head.skull());
    // ears
    both(carbon, '22.5,40 23.5,4 37.5,24 36,32', { flat: -3, t: 9, bevel: 3 });
    both(dark, '26,30 25.6,14 33,26', { flat: 5.6, t: 1, bevel: 0.4 });
    // cowl
    kit.add(steel, plate(head, pts('36,23.5 48,20 60,23.5 57,37 48,40 39,37'), { lift: 0.8, t: 2.4, ridge: 4, span: 14 }));
    both(steel, '34,24.5 25,34.5 25,38 38,41.5 36.6,35', { lift: 0.5, t: 2 });
    both(dark, '24.5,38.6 41,43.4 47.8,41.6 47.8,45.6 41,47.4 24.5,42.6', { lift: 3, t: 2.6, ridge: 4, span: 22 });
    kit.add(steel, plate(head, pts('45,40 51,40 54,56 48,59.5 42,56'), { lift: 2.6, t: 2.4, ridge: 6, span: 7 }));
    // eyes
    both(dark, '26,42.5 42.5,46.5 39,52 26,48', { lift: 0.4, t: 1 });
    both(white, '27.6,44.2 40.8,47.4 38,50.6 27.4,47.4', { lift: 1.3, t: 0.8, bevel: 0.3 });
    // jaw
    both(carbon, '24.5,55 30,58 34,72 32.6,71.2', { lift: 0.5, t: 2 });
    kit.add(steel, plate(head, pts('29,57 41,57 44,62 52,62 55,57 67,57 62,73.5 54,79 42,79 34,73.5'), { lift: 1, t: 2.8, ridge: 3, span: 20 }));
    kit.add(gold, plate(head, pts('35.4,61.8 60.6,61.8 60.6,70.6 35.4,70.6'), { lift: 3.5, t: 1, bevel: 0.4, ridge: 3, span: 20 }));
    kit.add(dark, plate(head, pts('36.2,62.6 59.8,62.6 59.8,69.8 36.2,69.8'), { lift: 4.1, t: 1, bevel: 0.3, ridge: 3, span: 20 }));
    const mouth = kit.part(48, 66.2, 0);
    for (const [x, h] of [[-8, 1.9], [-4, 2.4], [0, 2.8], [4, 2.4], [8, 1.9]]) kit.add(amber, plate(head, bar(48 + x, 66.2 - h, 48 + x, 66.2 + h, 1.7), { lift: 5.2, ...thin, ridge: 3, span: 20 }), mouth.inner);
    // shoulders and the emblem
    kit.add(dark, plate(head, pts('29,74 67,74 84,90 70,97 26,97 12,90'), { flat: -8, t: 12, bevel: 3 }));
    kit.add(gold, plate(head, pts('30,84 40,82 45,84.4 46.4,81.4 48,83 49.6,81.4 51,84.4 56,82 66,84 59.6,89 48,92.4 36.4,89'), { flat: 5.4, t: 2, bevel: 0.5, ridge: 2 }));
    const sprites = [
        kit.halo('#facc15', 33.6, 47.4, head.surface(33.6, 47.4) + 4, 24, 0.75), kit.halo('#facc15', 62.4, 47.4, head.surface(62.4, 47.4) + 4, 24, 0.75),
    ];
    return figure(kit, { sprites, talk: (v) => { mouth.pivot.scale.y = 0.6 + v * 0.7; } });
};

const disc = (x, y, z, r, h, segments = 28) => {
    const g = new CylinderGeometry(r * 0.92, r, h, segments);
    g.rotateX(Math.PI / 2);
    g.translate(x, -y, z);
    return g;
};

const bumblebee = (kit) => {
    const top = [48, 13];
    const left = [...curve(top, [30, 13], [19, 25], [19, 42]), [21, 60], [31, 76], [41, 83]];
    const head = createHead([top, ...left, ...mirror(left, 48)].reverse(), [48, 47], 31);
    const both = (material, text, o) => { const p = pts(text); kit.add(material, plate(head, p, o)); kit.add(material, plate(head, mirror(p, 48), o)); };
    const yellow = kit.metal('#f7bd0a', { roughness: 0.28, metalness: 0.6 });
    const steel = kit.metal('#6d7b90', { roughness: 0.32 });
    const dark = kit.metal('#131a26', { roughness: 0.55 });
    const red = kit.metal('#e5342f', { emissive: '#7a0d0a' });
    const cyan = kit.glow('#48c8ff');
    const white = kit.glow('#f4fdff');
    kit.add(yellow, head.skull());
    // horns and ears
    both(yellow, '27,26 17,9 22.5,6 35,21', { flat: -2, t: 7, bevel: 1.6 });
    both(dark, '20.6,11.6 22.4,10.6 29.6,20.6 27.6,21.8', { flat: 4.6, t: 1, bevel: 0.3 });
    both(steel, '14.5,38 21,38 21,56 14.5,56', { flat: -6, t: 11, bevel: 1.6 });
    // stripes and the crest
    both(dark, '35.6,16.4 41.6,14.6 43.6,32 37.6,32.6', { lift: 0.4, t: 0.9, bevel: 0.3 });
    kit.add(steel, plate(head, pts('44.6,14.6 51.4,14.6 53.4,33 48,37 42.6,33'), { lift: 1, t: 3, ridge: 3, span: 7 }));
    kit.add(red, plate(head, pts('46.2,21 49.8,21 50.8,28 48,30.6 45.2,28'), { lift: 4.2, t: 1, bevel: 0.3, ridge: 3, span: 7 }));
    // face
    kit.add(dark, plate(head, pts('25,36 48,39 71,36 70,59 59,75 37,75 26,59'), { lift: 0.4, t: 1.4 }));
    both(steel, '27,38 47,40.6 47,52 36,60 28,56', { lift: 1, t: 1.6 });
    both(yellow, '24,33 47.6,37 47.6,40.6 25,37.6', { lift: 2.4, t: 2.4, ridge: 2, span: 24 });
    both(yellow, '21.5,49 33,54 37,71 26,63.5', { lift: 2, t: 3 });
    kit.add(steel, plate(head, pts('45.6,42 50.4,42 52,52.6 48,55 44,52.6'), { lift: 2.6, t: 2, ridge: 4, span: 6 }));
    for (const x of [36, 60]) {
        const z = head.surface(x, 46);
        kit.add(dark, disc(x, 46, z + 3, 6.6, 4));
        kit.add(steel, new TorusGeometry(6.2, 0.7, 8, 32).translate(x, -46, z + 5));
        kit.add(cyan, disc(x, 46, z + 4.6, 4.9, 2));
        kit.add(white, disc(x, 46, z + 5, 2, 2));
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
    kit.add(yellow, plate(head, pts('40,76 56,76 53,84 43,84'), { lift: 2.4, t: 3, ridge: 3, span: 10 }));
    const sprites = [
        kit.halo('#38bdf8', 36, 46, head.surface(36, 46) + 8, 22), kit.halo('#38bdf8', 60, 46, head.surface(60, 46) + 8, 22),
        kit.halo('#38bdf8', 48, 65, z + 8, 22, 0.7),
    ];
    return figure(kit, { sprites, talk: (v) => { radio.pivot.scale.setScalar(1 + v * 0.22); }, move: (time, energy) => { radio.pivot.rotation.z = -time * (0.3 + energy); } });
};

const hexagon = (r) => Array.from({ length: 6 }, (_, i) => [50 + Math.cos((i / 6) * Math.PI * 2 - Math.PI / 2) * r, 50 + Math.sin((i / 6) * Math.PI * 2 - Math.PI / 2) * r]);

/** JARVIS has no face: he is the arc reactor of his drawing, with the three
 *  gyroscope rings really turning around it. */
const jarvis = (kit) => {
    const flat = { surface: () => 0, centre: [50, 50] };
    const carbon = kit.metal('#16233c', { roughness: 0.4 });
    const gold = kit.metal('#f5ab1d', { roughness: 0.24, metalness: 0.85 });
    const steel = kit.metal('#8ea6c4', { roughness: 0.26 });
    const cyan = kit.glow('#22e3ff');
    const white = kit.glow('#f3ffff');
    kit.add(carbon, plate(flat, hexagon(30), { flat: -7, t: 11, bevel: 2, hole: hexagon(14) }));
    kit.add(cyan, plate(flat, hexagon(30.6), { flat: -2.6, t: 1.2, bevel: 0.2, hole: hexagon(27) }));
    kit.add(gold, plate(flat, hexagon(27), { flat: 3, t: 2, bevel: 0.6, hole: hexagon(24.6) }));
    kit.add(steel, new TorusGeometry(13.6, 1.7, 12, 48).translate(50, -50, 4));
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const coil = i % 2 ? new BoxGeometry(6, 2.2, 3.4) : new BoxGeometry(8, 3.6, 5);
        kit.add(i % 2 ? steel : gold, coil.translate(19.4, 0, 4.4).rotateZ(a).translate(50, -50, 0));
        if (i % 2 === 0) kit.add(cyan, new BoxGeometry(6, 1, 1).translate(19.4, 0, 7.2).rotateZ(a).translate(50, -50, 0));
    }
    const heart = kit.part(50, 50, 4);
    kit.add(white, new SphereGeometry(7, 28, 20).translate(50, -50, 4), heart.inner);
    kit.add(cyan, new TorusGeometry(10.4, 0.7, 8, 48).translate(50, -50, 6), heart.inner);
    // dashed rings: short arcs on one circle
    const ring = (r, tube, arcs, material) => {
        const g = new Group();
        g.position.set(50, -50, 0);
        for (let i = 0; i < arcs; i++) kit.add(material, new TorusGeometry(r, tube, 8, 22, (Math.PI * 2 * 0.76) / arcs).rotateZ((i / arcs) * Math.PI * 2), g);
        kit.group.add(g);
        return g;
    };
    const rings = [ring(38, 0.7, 3, cyan), ring(42, 1, 4, gold), ring(46, 0.5, 6, cyan)];
    const sprites = [kit.halo('#22d3ee', 50, 50, 13, 44)];
    let turn = 0;
    let last = 0;
    return figure(kit, {
        sprites,
        talk: (v) => { heart.pivot.scale.setScalar(1 + v * 0.35); },
        move: (time, energy) => {
            turn += Math.min(Math.max(time - last, 0), 0.05) * (1 + energy * 2.2);
            last = time;
            rings[0].rotation.set(1.15 + Math.sin(turn * 0.4) * 0.2, turn * 0.8, 0);
            rings[1].rotation.set(turn * 0.5, 0.95, turn * 0.3);
            rings[2].rotation.set(0.35, -turn * 0.35, turn * 0.6);
        },
    });
};

// Ashwin: the Memoji of the guide with real depth. Every point of the picture
// is pushed forward by the shape it shows: head, hair, nose, glasses, beard.
const FACE_VERT = /* glsl */ `
  #include <clipping_planes_pars_vertex>
  uniform float uTalk;
  varying vec2 vUv;
  varying vec3 vN;
  void main() {
    vUv = uv;
    vec3 p = position;
    // the jaw opens below the upper lip
    float jaw = smoothstep(0.395, 0.355, uv.y) * smoothstep(0.17, 0.3, uv.y) * smoothstep(0.32, 0.1, abs(uv.x - 0.5));
    p.y -= jaw * uTalk * 2.6;
    vN = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
  }`;
const FACE_FRAG = /* glsl */ `
  #include <clipping_planes_pars_fragment>
  uniform sampler2D uMap;
  uniform vec3 uRimA, uRimB;
  varying vec2 vUv;
  varying vec3 vN;
  void main() {
    #include <clipping_planes_fragment>
    vec4 c = texture2D(uMap, vUv);
    if (c.a < 0.5) discard;
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    float light = 0.86 + 0.24 * dot(n, normalize(vec3(-0.35, 0.55, 0.75)));
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 4.0);
    vec3 col = c.rgb * light + mix(uRimA, uRimB, smoothstep(-0.4, 0.4, n.x)) * rim * 0.6;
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

const ashwin = (kit, [first, second], onLoad) => {
    const map = new TextureLoader().load('/avatar-emoji.png', onLoad);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const n = 150;
    const geometry = new PlaneGeometry(94, 94, n, n);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = (p.getX(i) / 94 + 0.5) * 500;
        const y = (0.5 - p.getY(i) / 94) * 500;
        p.setZ(i, (faceDepth(x, y) * 94) / 500 - 6);
    }
    geometry.computeVertexNormals();
    geometry.translate(50, -51, 0);
    const material = kit.keep(new ShaderMaterial({
        vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, side: 2, clipping: true,
        uniforms: { uMap: { value: map }, uTalk: { value: 0 }, uRimA: { value: new Color(first) }, uRimB: { value: new Color(second) } },
    }));
    material.map = map; // for dispose
    kit.group.add(new Mesh(geometry, material));
    // A picture has no sides, so he turns a little less than the others.
    return figure(kit, { reach: 0.72, talk: (v) => { material.uniforms.uTalk.value = v; } });
};

const BUILDERS = { ashwin, jarvis, optimus, megatron, ironman, batman, bumblebee };

/**
 * @param {string} id
 * @param {Object} o
 * @param {import('three').Plane[]} o.planes cut the figure while it changes
 * @param {string[]} o.colors accent and second colour
 * @param {boolean} o.light light mode, where glow cannot be added to the background
 * @param {() => void} o.onLoad a picture has arrived
 */
export const buildAgent = (id, { planes, colors, light, onLoad }) => (BUILDERS[id] ?? ashwin)(createKit(planes, light), colors, onLoad);
