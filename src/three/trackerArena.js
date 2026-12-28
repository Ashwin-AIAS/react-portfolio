/**
 * LAB 02 in 3D: the same Kalman tracker as the top view, seen from behind the
 * sensor car. It only reads the state of kalmanSim.js and never steps it.
 */
import {
    AmbientLight, BoxGeometry, Color, DirectionalLight, DoubleSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh,
    MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PerspectiveCamera, Plane, Quaternion, Raycaster, Scene,
    SphereGeometry, Vector2, Vector3,
} from 'three';
import { ARENA, EGO, METRES_PER_PX as M, STEP } from './kalmanSim';

const CAR = { length: 0.78, width: 0.36, height: 0.3 }; // small, so that the 2 sigma dome stays visible around it
const HITS = 18;
const PINGS = 14;
const TRAIL = 75;
const RINGS = [90, 170, 250, 330]; // px, as in the top view
const CIRCLE = 48;

const toX = (px) => (px - EGO.x) * M;
const toZ = (py) => (py - EGO.y) * M;
const X = new Vector3(1, 0, 0);

export const createTrackerArena = ({ renderer, canvas, sim, still = false, onAim }) => {
    const { state } = sim;
    const scene = new Scene();
    const camera = new PerspectiveCamera(40, 1, 0.1, 80);
    const ambient = new AmbientLight(0xffffff, 1.7);
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(-4, 9, 5);
    scene.add(ambient, sun);

    const box = new BoxGeometry(1, 1, 1);
    const ball = new SphereGeometry(1, 14, 10);
    const diamond = new OctahedronGeometry(1);
    const half = new SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const materials = [];
    const flat = (options) => { const mat = new MeshBasicMaterial(options); materials.push(mat); return mat; };
    const solid = (options) => { const mat = new MeshStandardMaterial({ roughness: 0.6, ...options }); materials.push(mat); return mat; };
    const many = (geometry, material, count, parent = scene) => {
        const mesh = new InstancedMesh(geometry, material, count);
        mesh.frustumCulled = false;
        parent.add(mesh);
        return mesh;
    };

    const m = new Matrix4();
    const q = new Quaternion();
    const none = new Quaternion();
    const at = new Vector3();
    const size = new Vector3();
    const way = new Vector3();
    const a = new Vector3();
    const b = new Vector3();
    const color = new Color();
    const hide = (mesh, i) => mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
    /** Lines are thin bars, because GL lines are one pixel on every screen. */
    const bar = (mesh, i, from, to, thick) => {
        way.subVectors(to, from);
        const length = way.length();
        if (length < 1e-5) return hide(mesh, i);
        q.setFromUnitVectors(X, way.divideScalar(length));
        return mesh.setMatrixAt(i, m.compose(at.lerpVectors(from, to, 0.5), q, size.set(length, thick, thick)));
    };
    const circle = (mesh, first, x, z, r, y, thick) => {
        for (let i = 0; i < CIRCLE; i++) {
            const [t0, t1] = [i, i + 1].map((k) => (k / CIRCLE) * Math.PI * 2);
            bar(mesh, first + i, a.set(x + Math.cos(t0) * r, y, z + Math.sin(t0) * r), b.set(x + Math.cos(t1) * r, y, z + Math.sin(t1) * r), thick);
        }
    };

    // Ground: the grid of the top view and the range rings of the sensor car.
    const columns = Array.from({ length: 9 }, (_, i) => toX(40 + i * 60));
    const rows = Array.from({ length: 5 }, (_, i) => toZ(40 + i * 60));
    const [left, right, back, front] = [toX(0), toX(ARENA.width), toZ(0), toZ(ARENA.height)];
    const ground = many(box, flat(), columns.length + rows.length + RINGS.length * CIRCLE);
    let n = 0;
    columns.forEach((x) => bar(ground, n++, a.set(x, 0, back), b.set(x, 0, front), 0.018));
    rows.forEach((z) => bar(ground, n++, a.set(left, 0, z), b.set(right, 0, z), 0.018));
    RINGS.forEach((r) => {
        circle(ground, n, 0, 0, r * M, 0, 0.03);
        // only the half in front of the car lies inside the arena
        for (let i = 0; i < CIRCLE / 2; i++) hide(ground, n + i);
        n += CIRCLE;
    });

    const buildCar = (material, scale = 1) => {
        const car = new Group();
        const body = new Mesh(box, material);
        body.scale.set(CAR.length, CAR.height * 0.55, CAR.width);
        body.position.y = CAR.height * 0.4;
        const cabin = new Mesh(box, material);
        cabin.scale.set(CAR.length * 0.5, CAR.height * 0.4, CAR.width * 0.84);
        cabin.position.set(-CAR.length * 0.06, CAR.height * 0.87, 0);
        car.add(body, cabin);
        car.scale.setScalar(scale);
        scene.add(car);
        return car;
    };
    const egoMaterial = solid();
    const ego = buildCar(egoMaterial, 1.25);
    ego.rotation.y = Math.PI / 2;

    const okMaterial = solid({ transparent: true, opacity: 0.55 });
    const estimate = buildCar(okMaterial);

    // The true target is a wire box.
    const target = new Group();
    scene.add(target);
    const wire = many(box, flat(), 12, target);
    const corner = (x, y, z, v) => v.set((x * CAR.length) / 2, y * CAR.height, (z * CAR.width) / 2);
    n = 0;
    for (const s of [-1, 1]) for (const t of [0, 1]) bar(wire, n++, corner(-1, t, s, a), corner(1, t, s, b), 0.022);
    for (const s of [-1, 1]) for (const t of [0, 1]) bar(wire, n++, corner(s, t, -1, a), corner(s, t, 1, b), 0.022);
    for (const s of [-1, 1]) for (const t of [-1, 1]) bar(wire, n++, corner(s, 0, t, a), corner(s, 1, t, b), 0.022);

    const domeMaterial = flat({ transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide });
    const dome = new Mesh(half, domeMaterial);
    scene.add(dome);
    const rimMaterial = flat();
    const rim = many(box, rimMaterial, CIRCLE);

    const hits = many(ball, flat(), HITS);
    const pings = many(diamond, flat(), PINGS);
    const speeds = many(box, flat(), PINGS);
    const truth = many(box, flat(), TRAIL);
    const track = many(box, flat(), TRAIL);

    let tones = null;
    const fade = (mesh, i, css, k) => mesh.setColorAt(i, color.copy(tones.surface).lerp(css, k));
    const trail = (mesh, points, tone, thick, y, dashed) => {
        for (let i = 0; i < TRAIL; i++) {
            const [p, next] = [points[i], points[i + 1]];
            if (!next || (dashed && (state.frameCount - points.length + i) % 4 > 1)) { hide(mesh, i); continue; }
            bar(mesh, i, a.set(toX(p.x), y, toZ(p.y)), b.set(toX(next.x), y, toZ(next.y)), thick);
            fade(mesh, i, tone, 0.25 + 0.75 * ((i + 1) / points.length));
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    /** Everything that only changes when the simulation has made a step. */
    const readState = () => {
        const { lidarActive, radarActive } = state.settings;
        for (let i = 0; i < HITS; i++) {
            const hit = lidarActive && state.lidarMeas[i];
            if (!hit) { hide(hits, i); continue; }
            const k = (i + 1) / state.lidarMeas.length;
            hits.setMatrixAt(i, m.compose(at.set(toX(hit.x), 0.14, toZ(hit.y)), none, size.setScalar(0.045 + 0.03 * k)));
            fade(hits, i, tones.accent, 0.15 + 0.85 * k);
        }
        for (let i = 0; i < PINGS; i++) {
            const ping = radarActive && state.radarMeas[i];
            if (!ping) { hide(pings, i); hide(speeds, i); continue; }
            const k = (i + 1) / state.radarMeas.length;
            a.set(toX(ping.x), 0.16, toZ(ping.y));
            pings.setMatrixAt(i, m.compose(a, none, size.setScalar(0.07 + 0.04 * k)));
            // as far as the target would get in 0.12 s at the measured speed
            bar(speeds, i, a, b.set(toX(ping.x + ping.vx * 0.12), 0.16, toZ(ping.y + ping.vy * 0.12)), 0.02);
            fade(pings, i, tones.err, 0.15 + 0.8 * k);
            fade(speeds, i, tones.err, 0.1 + 0.6 * k);
        }
        for (const mesh of [hits, pings, speeds]) {
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
        trail(truth, state.historyGt, tones.muted, 0.03, 0.012, true);
        trail(track, state.historyEst, tones.ok, 0.045, 0.02, false);
    };

    // The simulation steps 30 times a second. In between, the moving parts
    // glide from the last state to the current one.
    const copy = () => ({
        target: { ...state.target }, est: { ...state.est }, radius: state.radius,
    });
    let from = copy();
    let to = copy();
    let seen = -1;
    let since = 1;          // steps since the last state, 1 = arrived
    let dirty = true;
    const heading = { target: new Vector2(1, 0), est: new Vector2(1, 0) };
    const eye = new Vector3();
    const focus = new Vector3();
    const wantEye = new Vector3();
    const wantFocus = new Vector3();
    let settled = false;

    const turn = (object, dir, vx, vy, k) => {
        if (Math.hypot(vx, vy) > 12) dir.lerp(way.set(vx, vy, 0).normalize(), k).normalize();
        object.rotation.y = Math.atan2(-dir.y, dir.x);
    };
    const place = (dt) => {
        const k = Math.min(since, 1);
        const mix = (p, r) => [toX(MathUtils.lerp(p.x, r.x, k)), toZ(MathUtils.lerp(p.y, r.y, k))];
        const [tx, tz] = mix(from.target, to.target);
        const [ex, ez] = mix(from.est, to.est);
        target.position.set(tx, 0, tz);
        estimate.position.set(ex, 0, ez);
        const soft = still ? 1 : 1 - Math.exp(-dt * 9);
        turn(target, heading.target, to.target.vx, to.target.vy, soft);
        turn(estimate, heading.est, to.est.vx, to.est.vy, soft);

        const r = MathUtils.lerp(from.radius, to.radius, k) * M;
        dome.position.set(ex, 0.005, ez);
        dome.scale.set(r, r * 0.55, r);
        circle(rim, 0, ex, ez, r, 0.012, 0.028);
        rim.instanceMatrix.needsUpdate = true;

        // Behind and above the sensor car, following the estimate softly.
        const { up, away } = camera.userData;
        const x = still ? 0 : MathUtils.clamp(ex, left, right);
        const z = still ? -5.7 : MathUtils.clamp(ez, back, front);
        wantEye.set(x * 0.3, up, away);
        wantFocus.set(x * 0.42, 0, -4.6 + (z + 5.7) * 0.25);
        // Without sensors the estimate runs away from the target. Then the
        // camera frames both, so that the dome can be seen growing.
        const apart = Math.hypot(ex - tx, ez - tz);
        const lost = still ? 0 : MathUtils.smoothstep(apart, 1.5, 4);
        if (lost > 0) {
            const reach = Math.min(apart, 20);
            const wide = 0.85 + reach / 13;
            at.set(tx + ((ex - tx) / apart) * reach * 0.55, 0, tz + ((ez - tz) / apart) * reach * 0.55);
            wantFocus.lerp(at, lost);
            wantEye.lerp(at.add(way.set(0, up * wide, (away + 4.6) * wide)), lost);
        }
        const follow = still || !settled ? 1 : 1 - Math.exp(-dt * (1.8 + 5 * lost));
        settled = true;
        eye.lerp(wantEye, follow);
        focus.lerp(wantFocus, follow);
        camera.position.copy(eye);
        camera.lookAt(focus);
    };

    // The pointer, cast onto the ground and turned back into arena pixels.
    const ray = new Raycaster();
    const floor = new Plane(new Vector3(0, 1, 0), 0);
    const pointer = new Vector2();
    let pointing = false;
    const aim = () => {
        ray.setFromCamera(pointer, camera);
        const hit = ray.ray.intersectPlane(floor, at);
        if (hit) onAim?.(hit.x / M + EGO.x, hit.z / M + EGO.y);
    };
    const move = (e) => {
        const r = canvas.getBoundingClientRect();
        pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        pointing = true;
        aim();
    };
    const leave = () => { pointing = false; };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointerleave', leave);

    return {
        theme(c) {
            tones = Object.fromEntries(['surface', 'accent', 'err', 'muted', 'ok'].map((k) => [k, new Color(c[k])]));
            ground.material.color.set(c.rule);
            wire.material.color.set(c.muted);
            egoMaterial.color.set(c.ink).lerp(tones.surface, 0.4);
            for (const mat of [okMaterial, domeMaterial, rimMaterial]) mat.color.set(c.ok);
            ambient.intensity = c.light ? 2.2 : 1.7;
            sun.intensity = c.light ? 1.6 : 2.2;
            seen = -1;
            dirty = true;
        },
        resize(w, h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            // Step back on narrow screens so that the whole figure of eight fits.
            const k = Math.max(1, 1.75 / camera.aspect);
            camera.userData = { up: 5.4 * k, away: 5.6 * k };
            dirty = true;
        },
        // The lab stops the simulation off screen, and then this stops too.
        awake: () => dirty || state.frameCount !== seen || since < 1,
        render(dt) {
            if (!camera.userData.up) return; // not sized yet
            since += dt / STEP;
            if (state.frameCount !== seen) {
                from = to;
                to = copy();
                if (seen < 0) from = to;
                seen = state.frameCount;
                since = 0;
                readState();
            }
            place(dt);
            // The camera moves under a resting pointer, so it points somewhere new.
            if (pointing) { camera.updateMatrixWorld(); aim(); }
            dirty = false;
            renderer.render(scene, camera);
        },
        dispose() {
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerdown', move);
            canvas.removeEventListener('pointerleave', leave);
            [box, ball, diamond, half, ...materials].forEach((x) => x.dispose());
            [ground, wire, rim, hits, pings, speeds, truth, track].forEach((x) => x.dispose());
        },
    };
};
