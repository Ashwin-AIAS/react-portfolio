/**
 * LeNet-5 as it is built in the Mini-CNN repo (lenet.cpp), one plate per
 * feature map at its real relative size. A band of light runs from the input to
 * the output. It is an animation, not a computed result.
 */
import {
    AmbientLight, BoxGeometry, Color, DirectionalLight, Group, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial,
    PerspectiveCamera, Quaternion, Scene, Vector3,
} from 'three';

const PX = 0.1;             // one pixel of a feature map
const THIN = 0.05;
const RUN_SECONDS = 3.2;    // input to output
const WAIT_MS = 1200;
const BAND = 0.75;          // half width of the light
const TURN = MathUtils.degToRad(12);

// maps x size x size; `gap` is the space between the maps, `after` the space to the next layer
const LAYERS = [
    { tone: 'plate', maps: 1, size: 32, gap: 0, after: 1.1 },
    { tone: 'accent', maps: 6, size: 28, gap: 0.24, after: 1.0 },
    { tone: 'accent2', maps: 6, size: 14, gap: 0.24, after: 0.9 },
    { tone: 'accent', maps: 16, size: 10, gap: 0.15, after: 0.8 },
    { tone: 'accent2', maps: 16, size: 5, gap: 0.15, after: 0.8 },
    { tone: 'muted', column: 120, after: 0.7 },
    { tone: 'muted', column: 84, after: 0.9 },
];
const COLUMN_UNIT = 0.027;
const OUTPUTS = 10;

/** A T-shirt on the 32 x 32 input, row 0 at the top. */
const isShirt = (row, col) => {
    const side = Math.abs(col - 15.5);
    if (row < 6 || row > 26) return false;
    if (row < 9 && side < 3.5 - (row - 6)) return false; // neck
    if (side < 6) return true;                           // body
    return side < 12.5 && row >= 6 + (side - 6) * 0.45 && row < 12.5 + (side - 6) * 0.45; // sleeves
};

const buildParts = () => {
    const parts = [];
    let x = 0;
    for (const layer of LAYERS) {
        if (layer.column) {
            parts.push({ x, y: 0, z: 0, sx: 0.16, sy: layer.column * COLUMN_UNIT, sz: 0.16, tone: layer.tone });
        } else {
            for (let i = 0; i < layer.maps; i++) {
                parts.push({ x: x + i * layer.gap, y: 0, z: 0, sx: THIN, sy: layer.size * PX, sz: layer.size * PX, tone: layer.tone });
            }
            if (layer.size === 32) {
                for (let row = 0; row < 32; row++) {
                    for (let col = 0; col < 32; col++) {
                        if (isShirt(row, col)) parts.push({ x: x - THIN, y: (15.5 - row) * PX, z: (col - 15.5) * PX, sx: THIN, sy: PX * 0.86, sz: PX * 0.86, tone: 'ink' });
                    }
                }
            }
            x += (layer.maps - 1) * layer.gap;
        }
        x += layer.after;
    }
    for (let i = 0; i < OUTPUTS; i++) {
        // The first class is the one that lights up, always: the input never changes.
        parts.push({ x, y: ((OUTPUTS - 1) / 2 - i) * 0.34, z: 0, sx: 0.24, sy: 0.24, sz: 0.24, tone: 'muted', answer: i === 0 });
    }
    parts.forEach((p) => { p.x -= x / 2; });
    return { parts, half: x / 2 };
};

export const createCnnLayers = ({ renderer, canvas, still = false }) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(28, 1, 0.1, 200);
    const root = new Group();
    const ambient = new AmbientLight(0xffffff, 1.6);
    const sun = new DirectionalLight(0xffffff, 2.4);
    sun.position.set(-5, 9, 10);
    scene.add(root, ambient, sun);

    const { parts, half } = buildParts();
    const geometry = new BoxGeometry(1, 1, 1);
    const material = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 });
    const mesh = new InstancedMesh(geometry, material, parts.length);
    mesh.frustumCulled = false;
    root.add(mesh);
    const m = new Matrix4();
    const q = new Quaternion();
    parts.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new Vector3(p.x, p.y, p.z), q, new Vector3(p.sx, p.sy, p.sz))));

    const color = new Color();
    let tones = null;   // tone name -> { rest, lit }
    let answer = new Color();
    let clock = 0;
    let waitUntil = 0;
    let rest = MathUtils.degToRad(46);
    let yaw = rest;
    let target = rest;
    let dirty = true;

    const paint = () => {
        const start = -half - BAND * 2;
        const band = still ? Infinity : MathUtils.lerp(start, half, Math.min(clock / RUN_SECONDS, 1));
        const done = still || clock >= RUN_SECONDS;
        parts.forEach((p, i) => {
            const { rest, lit } = tones[p.tone];
            const glow = Math.exp(-(((p.x - band) / BAND) ** 2));
            if (p.answer && done) color.copy(answer);
            else color.copy(rest).lerp(lit, still ? 0.5 : p.answer !== undefined && done ? 0 : glow);
            mesh.setColorAt(i, color);
        });
        mesh.instanceColor.needsUpdate = true;
    };

    const move = (e) => {
        if (still) return;
        const r = canvas.getBoundingClientRect();
        target = rest + (((e.clientX - r.left) / r.width) * 2 - 1) * TURN;
    };
    const leave = () => { target = rest; };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);

    return {
        theme(c) {
            const surface = new Color(c.surface);
            // On a light surface the same share of colour looks paler.
            const share = c.light ? 0.74 : 0.42;
            const pair = (css, rest) => ({ rest: surface.clone().lerp(new Color(css), rest), lit: new Color(css) });
            tones = {
                plate: { rest: surface.clone().lerp(new Color(c.dim), 0.35), lit: surface.clone().lerp(new Color(c.muted), 0.6) },
                ink: pair(c.ink, c.light ? 0.92 : 0.7), accent: pair(c.accent, share), accent2: pair(c.accent2, share), muted: pair(c.muted, share),
            };
            answer = new Color(c.accent);
            ambient.intensity = c.light ? 2.2 : 1.6;
            sun.intensity = c.light ? 1.7 : 2.4;
            paint();
            dirty = true;
        },
        resize(w, h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            // Step back until the whole network fits, at every angle the pointer
            // can reach, and keep it in the middle in spite of the perspective.
            // In a square panel the network runs further into the depth.
            const square = MathUtils.clamp((1.5 - camera.aspect) / 0.35, 0, 1);
            const pitch = MathUtils.degToRad(17 + 7 * square);
            rest = MathUtils.degToRad(46 + 12 * square);
            yaw = target = rest;
            const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
            const corners = [-1, 0, 1].flatMap((t) => [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [-1, 1].map((sz) => {
                const r = sx < 0 ? 1.6 : 0.2;
                return new Vector3(sx * (half + 0.1), sy * 1.66, sz * r).applyAxisAngle(new Vector3(0, 1, 0), rest + t * TURN);
            }))));
            const aim = new Vector3();
            // Starts outside the network: a corner behind the camera would throw the aim off.
            for (let dist = half + 5; dist < 120; dist += 0.25) {
                camera.position.set(aim.x, aim.y + Math.sin(pitch) * dist, aim.z + Math.cos(pitch) * dist);
                camera.lookAt(aim);
                camera.updateMatrixWorld();
                const seen = corners.map((v) => v.clone().project(camera));
                const [x0, x1] = [Math.min(...seen.map((v) => v.x)), Math.max(...seen.map((v) => v.x))];
                const [y0, y1] = [Math.min(...seen.map((v) => v.y)), Math.max(...seen.map((v) => v.y))];
                if (x1 - x0 < 1.86 && y1 - y0 < 1.76 && Math.abs(x0 + x1) < 0.04 && Math.abs(y0 + y1) < 0.04) break;
                aim.x += ((x0 + x1) / 2) * tan * camera.aspect * dist * 0.5;
                aim.y += ((y0 + y1) / 2) * tan * dist * 0.5;
            }
            dirty = true;
        },
        awake: () => dirty || Math.abs(target - yaw) > 1e-4 || (!still && performance.now() >= waitUntil),
        render(dt) {
            if (!still && performance.now() >= waitUntil) {
                if (clock >= RUN_SECONDS) clock = 0;
                clock = Math.min(clock + dt, RUN_SECONDS);
                if (clock >= RUN_SECONDS) waitUntil = performance.now() + WAIT_MS;
                paint();
            }
            yaw += (target - yaw) * Math.min(dt * 6, 1);
            root.rotation.y = yaw;
            dirty = false;
            renderer.render(scene, camera);
        },
        dispose() {
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerleave', leave);
            geometry.dispose();
            material.dispose();
            mesh.dispose();
        },
    };
};
