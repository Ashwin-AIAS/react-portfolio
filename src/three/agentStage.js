/**
 * The stage in the assistant panel: one 3D figure per agent, looking at the
 * pointer, talking with the voice guide's level, and rebuilt under a scan ring
 * when the visitor switches the agent.
 */
import {
    BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, MathUtils, Mesh,
    MeshBasicMaterial, PerspectiveCamera, Plane, Points, PointsMaterial, RingGeometry, Scene,
    TorusGeometry, Vector3,
} from 'three';
import { AGENT_COLORS, buildAgent, freeHalo } from './agentHeads';
import { createStudioLight } from './studioLight';

const SCALE = 0.02; // drawing units to scene units; a figure is about 1.8 high
const SWITCH = 0.95; // seconds
const TOP = 1.12;
const BOTTOM = -1.08;
const ease = (t) => t * t * (3 - 2 * t);
/** Follows a target at the same speed on every screen, at 60 or 120 Hz. */
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export const createAgentStage = ({ renderer, canvas, agent = 'ashwin', still = false, coarse = false }) => {
    renderer.localClippingEnabled = true;
    const scene = new Scene();
    const camera = new PerspectiveCamera(26, 1, 0.1, 40);
    const studio = createStudioLight(renderer);
    scene.environment = studio.texture;
    scene.environmentIntensity = 0.9;
    const key = new DirectionalLight(0xffffff, 1.5);
    key.position.set(-1.5, 3, 5);
    const rimA = new DirectionalLight(0xffffff, 5);
    rimA.position.set(-4, 1.2, -2.2);
    const rimB = new DirectionalLight(0xffffff, 5);
    rimB.position.set(4, 0.6, -2.2);
    scene.add(new HemisphereLight(0xffffff, 0x223044, 0.5), key, rimA, rimB);

    // Everything the figures share: the turning rings behind and under them.
    const rigMaterials = [];
    const line = (opacity) => {
        const m = new MeshBasicMaterial({ transparent: true, opacity, side: DoubleSide, depthWrite: false });
        m.userData.opacity = opacity;
        rigMaterials.push(m);
        return m;
    };
    const [faint, strong, second] = [line(0.22), line(0.7), line(0.6)];
    const rigGeometries = [];
    const mesh = (geometry, material, parent) => {
        rigGeometries.push(geometry);
        const it = new Mesh(geometry, material);
        parent.add(it);
        return it;
    };
    const arcs = (parent, radius, width, count, fill, material) => {
        for (let i = 0; i < count; i++) mesh(new RingGeometry(radius - width, radius, 40, 1, (i / count) * Math.PI * 2, ((Math.PI * 2) / count) * fill), material, parent);
    };
    const back = new Group();
    back.position.z = -0.75;
    scene.add(back);
    const backA = new Group();
    const backB = new Group();
    back.add(backA, backB);
    mesh(new RingGeometry(1.262, 1.27, 96), faint, back);
    arcs(backA, 1.2, 0.022, 3, 0.4, strong);
    arcs(backB, 1.34, 0.012, 8, 0.45, second);
    const floor = new Group();
    floor.position.y = BOTTOM;
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const floorA = new Group();
    floor.add(floorA);
    mesh(new RingGeometry(0.72, 0.731, 96), strong, floor);
    mesh(new RingGeometry(0.5, 0.506, 80), faint, floor);
    arcs(floorA, 0.86, 0.022, 5, 0.5, second);

    // Sparks rising from the floor.
    const COUNT = still ? 0 : 46;
    const seeds = Array.from({ length: COUNT }, (_, i) => {
        const r = (n) => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); };
        return { a: r(1) * Math.PI * 2, d: 0.55 + r(2) * 0.75, speed: 0.12 + r(3) * 0.26, from: r(4) };
    });
    const sparkGeometry = new BufferGeometry();
    sparkGeometry.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3));
    const sparkMaterial = new PointsMaterial({ size: 0.022, transparent: true, opacity: 0.7, depthWrite: false });
    const sparks = new Points(sparkGeometry, sparkMaterial);
    sparks.frustumCulled = false;
    if (COUNT) scene.add(sparks);

    // The scan ring that takes one figure away and builds the next.
    const scanMaterial = new MeshBasicMaterial({ transparent: true, depthWrite: false });
    const glowMaterial = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
    const scan = new Group();
    scan.add(new Mesh(new TorusGeometry(1.02, 0.009, 8, 90), scanMaterial), new Mesh(new RingGeometry(0.1, 1.02, 72), glowMaterial));
    scan.rotation.x = -Math.PI / 2;
    scan.visible = false;
    scene.add(scan);

    let theme = null;
    let dirty = true;
    const figures = new Map(); // id -> { figure, plane, holder }
    const colorsOf = (id) => AGENT_COLORS[id] ?? [theme.accent, theme.accent2];
    const get = (id) => {
        if (figures.has(id)) return figures.get(id);
        const plane = new Plane(new Vector3(0, 1, 0), 10);
        const figure = buildAgent(id, { planes: [plane], colors: colorsOf(id), light: theme.light, onLoad: () => { dirty = true; } });
        figure.group.scale.setScalar(SCALE);
        figure.group.position.set(-50 * SCALE, 50 * SCALE, 0);
        const holder = new Group();
        holder.add(figure.group);
        holder.visible = false;
        scene.add(holder);
        const it = { figure, plane, holder };
        figures.set(id, it);
        return it;
    };
    const drop = () => {
        for (const { figure, holder } of figures.values()) { scene.remove(holder); figure.dispose(); }
        figures.clear();
    };

    // The other figures are built one by one while the page is idle, so that a
    // switch never has to wait for one. A phone only builds one ahead: that
    // prepares the metal shader for all of them, and the rest would cost it more
    // than it saves.
    let idle = 0;
    let gone = false;
    const later = window.requestIdleCallback
        ? (fn) => { idle = window.requestIdleCallback(fn, { timeout: 4000 }); }
        : (fn) => { idle = setTimeout(fn, 300); };
    const buildNext = () => {
        if (gone || !theme) return;
        const id = Object.keys(AGENT_COLORS).find((k) => !figures.has(k));
        if (!id || (coarse && figures.size > 1)) return;
        get(id);
        renderer.compileAsync(scene, camera).then(() => { if (!gone) later(buildNext); });
    };

    let current = agent;
    let leaving = null;
    let change = 1; // 0..1 while the scan ring travels
    const show = (it) => { it.holder.visible = true; it.plane.normal.set(0, 1, 0); it.plane.constant = 10; };

    const tint = [new Color(), new Color()];
    const goal = [new Color(), new Color()];
    const paint = () => {
        faint.color.copy(tint[0]);
        strong.color.copy(tint[0]);
        second.color.copy(tint[1]);
        sparkMaterial.color.copy(tint[0]);
        scanMaterial.color.copy(tint[0]);
        glowMaterial.color.copy(tint[0]);
        rimA.color.copy(tint[0]);
        rimB.color.copy(tint[1]);
    };
    const aimColors = () => colorsOf(current).forEach((c, i) => goal[i].set(c));

    // Where the visitor points. A finger only counts while it is on the page.
    const look = { x: 0, y: 0, on: false };
    const onMove = (e) => {
        const r = canvas.getBoundingClientRect();
        if (!r.width) return;
        look.x = MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / Math.max(r.width, 420), -1, 1);
        look.y = MathUtils.clamp((e.clientY - (r.top + r.height / 2)) / 420, -1, 1);
        look.on = true;
    };
    const offMove = () => { look.on = false; };
    if (!still) {
        window.addEventListener('pointermove', onMove, { passive: true });
        document.documentElement.addEventListener('pointerleave', offMove);
        window.addEventListener('pointercancel', offMove);
    }

    let time = 0;
    let active = false;
    let energy = 0;
    let level = 0;
    let nod = 0;
    let yaw = 0;
    let pitch = 0;
    const voice = () => {
        const v = parseFloat(document.documentElement.style.getPropertyValue('--vg-level')) || 0;
        // The live voice and the text stream have no level of their own.
        const own = active ? 0.28 + 0.3 * Math.abs(Math.sin(time * 9.1) * Math.sin(time * 3.7)) : 0;
        return MathUtils.clamp(Math.max(v, own), 0, 1);
    };

    const pose = (dt) => {
        time += dt;
        energy = damp(energy, active ? 1 : 0, 4, dt);
        level = damp(level, voice(), 18, dt);
        nod = damp(nod, 0, 3.2, dt);
        const reach = figures.get(current)?.figure.reach ?? 1;
        const tx = (look.on ? look.x * 0.62 : Math.sin(time * 0.55) * 0.34) * reach;
        const ty = look.on ? look.y * 0.3 : Math.sin(time * 0.8) * 0.05;
        yaw = damp(yaw, tx, 5, dt);
        pitch = damp(pitch, ty, 5, dt);
        for (let i = 0; i < 2; i++) tint[i].lerp(goal[i], 1 - Math.exp(-6 * dt));
        paint();

        if (change < 1) {
            change = Math.min(1, change + dt / SWITCH);
            const y = MathUtils.lerp(TOP, BOTTOM, ease(change));
            const next = get(current);
            next.plane.normal.set(0, 1, 0);
            next.plane.constant = -y;
            if (leaving) { leaving.plane.normal.set(0, -1, 0); leaving.plane.constant = y; }
            scan.position.y = y;
            const fade = Math.min(1, Math.sin(Math.PI * change) * 2.5);
            scanMaterial.opacity = fade;
            glowMaterial.opacity = fade * 0.14;
            scan.visible = change < 1;
            if (change === 1) {
                if (leaving) leaving.holder.visible = false;
                leaving = null;
                show(next);
            }
        }
        const turn = change < 1 ? (1 - ease(change)) * -0.5 : 0;
        const { figure, holder } = get(current);
        holder.rotation.set(pitch + Math.sin(nod * Math.PI) * 0.22 + energy * 0.04 * Math.sin(time * 2.6), yaw + turn, energy * 0.04 * Math.sin(time * 1.7));
        holder.position.y = Math.sin(time * 1.1) * 0.016;
        figure.talk(level);
        figure.move(time, energy);
        if (leaving) leaving.holder.rotation.set(pitch, yaw + ease(change) * 0.5, 0);

        const spin = time * 0.22;
        backA.rotation.z = spin;
        backB.rotation.z = -spin * 0.6;
        floorA.rotation.z = spin * 0.8;
        back.scale.setScalar(1 + level * 0.05 + nod * 0.06);
        strong.opacity = strong.userData.opacity * (0.75 + energy * 0.25 + level * 0.2);
        const at = sparkGeometry.attributes.position;
        for (let i = 0; i < COUNT; i++) {
            const s = seeds[i];
            const k = (s.from + time * s.speed * 0.5) % 1;
            at.setXYZ(i, Math.cos(s.a + time * 0.1) * s.d, BOTTOM + k * 2.3, Math.sin(s.a + time * 0.1) * s.d);
        }
        at.needsUpdate = true;
    };

    return {
        /** @param {string} id switches the figure, with the scan ring in between */
        setAgent(id) {
            if (id === current && figures.has(id)) return;
            if (leaving) leaving.holder.visible = false;
            leaving = figures.get(current) ?? null;
            current = id;
            const next = get(id);
            next.holder.visible = true;
            aimColors();
            if (still) {
                if (leaving) leaving.holder.visible = false;
                leaving = null;
                goal.forEach((c, i) => tint[i].copy(c));
                show(next);
                paint();
            } else {
                next.plane.constant = -TOP; // nothing of it shows yet
                change = 0;
            }
            dirty = true;
        },
        /** @param {boolean} on the agent is thinking, listening or speaking */
        setActive(on) { active = on; },
        nod() { if (!still) nod = 1; },
        theme(c) {
            const first = !theme;
            theme = c;
            // Glow and the colours of Ashwin depend on the palette.
            drop();
            leaving = null;
            change = 1;
            show(get(current));
            aimColors();
            goal.forEach((g, i) => tint[i].copy(g));
            rimA.intensity = rimB.intensity = c.light ? 2.5 : 5;
            scene.environmentIntensity = c.light ? 1.15 : 0.9;
            paint();
            if (first) pose(0);
            else later(buildNext);
            dirty = true;
        },
        resize(w, h) {
            camera.aspect = w / h;
            // The whole figure with its rings fits, in wide and in narrow panels.
            const fit = 1.45 / Math.tan(MathUtils.degToRad(camera.fov / 2));
            const d = fit / Math.min(1, camera.aspect);
            camera.position.set(0, 0.16, d);
            camera.lookAt(0, -0.1, 0); // leaves room for the status line
            camera.updateProjectionMatrix();
            dirty = true;
        },
        async warm() {
            await Promise.all([studio.warm(), renderer.compileAsync(scene, camera)]);
            if (!gone) later(buildNext);
        },
        awake: () => !still || dirty,
        render(dt) {
            if (!theme) return;
            if (still) {
                const { figure, holder } = get(current);
                holder.rotation.set(0.02, -0.3, 0);
                figure.talk(0.2);
                figure.move(1.2, 0);
            } else pose(dt);
            dirty = false;
            renderer.render(scene, camera);
        },
        dispose() {
            gone = true;
            if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
            else clearTimeout(idle);
            window.removeEventListener('pointermove', onMove);
            document.documentElement.removeEventListener('pointerleave', offMove);
            window.removeEventListener('pointercancel', offMove);
            drop();
            freeHalo();
            studio.dispose();
            rigGeometries.forEach((g) => g.dispose());
            rigMaterials.forEach((m) => m.dispose());
            scan.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
            sparkGeometry.dispose();
            sparkMaterial.dispose();
        },
    };
};
