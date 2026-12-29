/**
 * The stage in the assistant panel: one 3D figure per agent, looking at the
 * pointer and talking with the voice guide's level. When the visitor switches,
 * the armour flies apart and the next agent builds up from it, chest first,
 * eyes last.
 */
import {
    AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, MathUtils, Mesh,
    MeshBasicMaterial, NormalBlending, PCFShadowMap, PerspectiveCamera, Points, RingGeometry, Scene, ShaderMaterial,
} from 'three';
import { AGENT_COLORS, buildAgent, freeHalo } from './agentHeads';
import { createStudioLight } from './studioLight';

const SCALE = 0.02; // drawing units to scene units
const MIDDLE = 67; // the height of a drawing that stands in the middle of the panel
const SWITCH = 1.75; // seconds
const ACT = 2.1; // seconds
const clamp = MathUtils.clamp;
const span = (a, b, t) => clamp((t - a) / (b - a), 0, 1);
const ease = (t) => t * t * (3 - 2 * t);
/** Follows a target at the same speed on every screen, at 60 or 120 Hz. */
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

const SPARK_VERT = /* glsl */`
  attribute vec4 seed; // angle, distance, speed, start
  uniform float uTime, uSize, uBurst;
  varying float vAlpha;
  void main() {
    float k = fract(seed.w + uTime * seed.z);
    float a = seed.x + uTime * 0.12;
    vec3 p = vec3(cos(a) * seed.y, -1.6 + k * 3.2, sin(a) * seed.y * 0.8 - 0.3);
    vAlpha = smoothstep(0.0, 0.2, k) * smoothstep(1.0, 0.6, k) * 0.6;
    // a switch throws half of them outwards
    float hit = step(0.5, fract(seed.w * 13.7));
    float t = uBurst;
    vec3 way = normalize(vec3(cos(seed.x), sin(seed.x * 3.1) * 0.9 + 0.15, sin(seed.x) * 0.6 + 0.4));
    vec3 out_ = way * (0.25 + (1.0 - pow(1.0 - t, 3.0)) * (0.9 + seed.y * 1.3)) - vec3(0.0, t * t * 0.4, 0.0);
    float flying = hit * step(0.001, t) * step(t, 0.999);
    p = mix(p, out_, flying);
    vAlpha = mix(vAlpha, (1.0 - t) * 1.0, flying);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (1.0 + flying * 1.4 * (1.0 - t)) * (0.5 + fract(seed.w * 7.1)) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const SPARK_FRAG = /* glsl */`
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(uColor, vAlpha * smoothstep(0.5, 0.1, d));
    #include <colorspace_fragment>
  }`;
// The flash and the pressure wave, on one plane behind the plates.
const WAVE_VERT = 'varying vec2 vUv; void main() { vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const WAVE_FRAG = /* glsl */`
  uniform vec3 uA, uB;
  uniform float uWave;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    float a = atan(vUv.y, vUv.x);
    float at = uWave * 2.3;
    float ring = exp(-pow((r - at) / (0.035 + uWave * 0.05), 2.0)) * (1.0 - uWave);
    float rays = pow(0.5 + 0.5 * sin(a * 23.0 + sin(a * 7.0) * 3.0), 6.0) * smoothstep(at, at * 0.2, r) * (1.0 - uWave) * 0.4;
    float flash = exp(-r * r * (1.5 + uWave * 14.0)) * pow(1.0 - uWave, 2.0);
    float k = (ring + rays + flash) * step(0.001, uWave);
    gl_FragColor = vec4(mix(uA, uB, smoothstep(0.2, 1.6, r)) + flash * 0.5, clamp(k, 0.0, 1.0) * smoothstep(1.9, 1.3, r));
    #include <colorspace_fragment>
  }`;

export const createAgentStage = ({ renderer, canvas, agent = 'ashwin', still = false, coarse = false }) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(24, 1, 0.1, 40);
    const studio = createStudioLight(renderer);
    scene.environment = studio.texture;
    const key = new DirectionalLight(0xffffff, 2.1);
    key.position.set(-1.7, 3.2, 3.6);
    const rimA = new DirectionalLight(0xffffff, 5);
    rimA.position.set(-4, 1.2, -2.2);
    const rimB = new DirectionalLight(0xffffff, 5);
    rimB.position.set(4, 0.6, -2.2);
    scene.add(new HemisphereLight(0xffffff, 0x223044, 0.35), key, rimA, rimB);
    if (!coarse) {
        // The head throws its shadow on the chest. Phones do without.
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFShadowMap;
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 1, far: 9 });
        key.shadow.bias = -0.0008;
        key.shadow.normalBias = 0.02;
        key.shadow.radius = 5;
    }

    // Everything the figures share: the turning rings behind the head.
    const rigMaterials = [];
    const line = (opacity) => {
        const m = new MeshBasicMaterial({ transparent: true, opacity, side: DoubleSide, depthWrite: false });
        m.userData.opacity = opacity;
        rigMaterials.push(m);
        return m;
    };
    const [faint, strong, second] = [line(0.2), line(0.65), line(0.5)];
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
    back.position.set(0, (MIDDLE - 50) * SCALE, -1);
    scene.add(back);
    const backA = new Group();
    const backB = new Group();
    back.add(backA, backB);
    mesh(new RingGeometry(1.162, 1.17, 96), faint, back);
    arcs(backA, 1.1, 0.022, 3, 0.4, strong);
    arcs(backB, 1.26, 0.012, 8, 0.45, second);
    arcs(backB, 1.34, 0.05, 60, 0.12, faint);

    const COUNT = still ? 0 : (coarse ? 90 : 190);
    const seed = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
        const r = (n) => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); };
        seed.set([r(1) * Math.PI * 2, 0.6 + r(2) * 1.1, 0.03 + r(3) * 0.08, r(4)], i * 4);
    }
    const sparkGeometry = new BufferGeometry();
    sparkGeometry.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3));
    sparkGeometry.setAttribute('seed', new BufferAttribute(seed, 4));
    const sparkMaterial = new ShaderMaterial({
        vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uSize: { value: 30 }, uBurst: { value: 0 }, uColor: { value: new Color() } },
    });
    const sparks = new Points(sparkGeometry, sparkMaterial);
    sparks.frustumCulled = false;
    if (COUNT) scene.add(sparks);

    const waveMaterial = new ShaderMaterial({
        vertexShader: WAVE_VERT, fragmentShader: WAVE_FRAG, transparent: true, depthWrite: false,
        uniforms: { uA: { value: new Color() }, uB: { value: new Color() }, uWave: { value: 0 } },
    });
    const wave = mesh(new RingGeometry(0.001, 1.9, 96, 1), waveMaterial, scene);
    wave.position.set(0, 0.1, -0.5);

    let theme = null;
    let dirty = true;
    const figures = new Map(); // id -> { figure, holder }
    const colorsOf = (id) => AGENT_COLORS[id] ?? [theme.accent, theme.accent2];
    const get = (id) => {
        if (figures.has(id)) return figures.get(id);
        const figure = buildAgent(id, { colors: colorsOf(id), light: theme.light, onLoad: () => { dirty = true; } });
        const scale = SCALE * figure.size;
        figure.group.scale.setScalar(scale);
        figure.group.position.set(-49 * scale, (MIDDLE - figure.sink) * SCALE, 0);
        const holder = new Group();
        holder.add(figure.group);
        holder.visible = false;
        scene.add(holder);
        const it = { figure, holder, build: 0 };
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
    let change = still ? 1 : 0; // 0..1 through a switch; it waits at 0 for enter()
    let waiting = !still;
    let act = 1; // 0..1 through the move only this agent has

    const tint = [new Color(), new Color()];
    const goal = [new Color(), new Color()];
    const paint = () => {
        faint.color.copy(tint[0]);
        strong.color.copy(tint[0]);
        second.color.copy(tint[1]);
        sparkMaterial.uniforms.uColor.value.copy(tint[0]);
        waveMaterial.uniforms.uA.value.copy(tint[0]);
        waveMaterial.uniforms.uB.value.copy(tint[1]);
        rimA.color.copy(tint[0]);
        rimB.color.copy(tint[1]);
    };
    const aimColors = () => colorsOf(current).forEach((c, i) => goal[i].set(c));

    // Where the visitor points. A finger only counts while it is on the page.
    const look = { x: 0, y: 0, on: false };
    const onMove = (e) => {
        const r = canvas.getBoundingClientRect();
        if (!r.width) return;
        look.x = clamp((e.clientX - (r.left + r.width / 2)) / Math.max(r.width, 420), -1, 1);
        look.y = clamp((e.clientY - (r.top + r.height * 0.4)) / 420, -1, 1);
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
    let yaw = 0;
    let pitch = 0;
    let far = 6;
    const voice = () => {
        const v = parseFloat(document.documentElement.style.getPropertyValue('--vg-level')) || 0;
        // The live voice and the text stream have no level of their own.
        const own = active ? 0.28 + 0.3 * Math.abs(Math.sin(time * 9.1) * Math.sin(time * 3.7)) : 0;
        return clamp(Math.max(v, own), 0, 1);
    };

    const pose = (dt) => {
        time += dt;
        energy = damp(energy, active ? 1 : 0, 4, dt);
        level = damp(level, voice(), 18, dt);
        const now = get(current);
        const reach = now.figure.reach;
        const tx = (look.on ? look.x * 0.66 : Math.sin(time * 0.55) * 0.36) * reach;
        const ty = look.on ? look.y * 0.26 : Math.sin(time * 0.8) * 0.05;
        yaw = damp(yaw, tx, 4.5, dt);
        pitch = damp(pitch, ty, 4.5, dt);
        for (let i = 0; i < 2; i++) tint[i].lerp(goal[i], 1 - Math.exp(-6 * dt));
        paint();

        let punch = 0;
        let turn = 0;
        let power = 1;
        if (change < 1) {
            if (!waiting) change = Math.min(1, change + dt / SWITCH);
            const seconds = change * SWITCH;
            if (leaving) {
                const out = Math.max(leaving.from, ease(span(0, 0.68, seconds)));
                leaving.build = out;
                leaving.figure.set(out, 1 - span(0, 0.14, seconds));
                leaving.holder.rotation.y = -out * 0.7;
                if (out >= 1) { leaving.holder.visible = false; leaving = null; }
            }
            const arrive = span(0.26, 1.4, seconds);
            now.build = 1 - arrive;
            now.holder.visible = arrive > 0;
            turn = (1 - ease(arrive)) * 0.9;
            // the lamps flicker, then stay on
            const on = span(1.36, 1.72, seconds);
            power = on < 1 ? on * (Math.sin(on * 34) > -0.2 ? 1 : 0.15) : 1;
            const w = span(0.3, 1.1, seconds);
            waveMaterial.uniforms.uWave.value = w < 1 ? w : 0;
            sparkMaterial.uniforms.uBurst.value = span(0.26, 1.5, seconds);
            punch = Math.sin(Math.PI * span(0.2, 1.5, seconds)) * 0.09 - Math.sin(Math.PI * span(1.3, 1.75, seconds)) * 0.02;
            if (change === 1) { if (leaving) { leaving.holder.visible = false; leaving = null; } now.build = 0; act = 0; }
        }
        now.figure.set(now.build, power);

        if (act < 1) act = Math.min(1, act + dt / ACT);
        const move = ease(span(0, 0.22, act)) * (1 - ease(span(0.68, 1, act)));
        const breath = Math.sin(time * 1.3);
        const sway = energy * 0.045;
        now.holder.rotation.y = turn;
        now.figure.look(yaw, pitch + sway * Math.sin(time * 2.6) - move * 0.1 - breath * 0.008, sway * Math.sin(time * 1.7) + yaw * -0.06, breath);
        now.figure.talk(level);
        now.figure.move(time, energy, move);
        if (leaving) leaving.figure.move(time, energy, 0);

        const spin = time * 0.22;
        backA.rotation.z = spin + ease(change) * 2;
        backB.rotation.z = -spin * 0.6 - ease(change) * 1.4;
        back.scale.setScalar(1 + level * 0.05 + move * 0.07 - punch);
        strong.opacity = strong.userData.opacity * (0.75 + energy * 0.25 + level * 0.2);
        sparkMaterial.uniforms.uTime.value = time;
        camera.position.z = far * (1 + punch - move * 0.035);
    };

    return {
        /** @param {string} id switches the figure: one flies apart, the next builds up */
        setAgent(id) {
            if (id === current && figures.has(id)) return;
            if (leaving) leaving.holder.visible = false;
            leaving = figures.get(current) ?? null;
            if (leaving) leaving.from = leaving.build;
            if (leaving?.build >= 1) { leaving.holder.visible = false; leaving = null; }
            current = id;
            const next = get(id);
            aimColors();
            act = 1;
            if (still) {
                if (leaving) leaving.holder.visible = false;
                leaving = null;
                goal.forEach((c, i) => tint[i].copy(c));
                next.holder.visible = true;
                paint();
            } else {
                next.build = 1;
                next.holder.visible = false;
                change = 0;
            }
            dirty = true;
        },
        /** The visitor sees the stage for the first time. */
        enter() {
            if (!waiting) return;
            waiting = false;
            change = 0.3 / SWITCH; // nobody has to leave
        },
        /** @param {boolean} on the agent is thinking, listening or speaking */
        setActive(on) { active = on; },
        /** The move only this agent has. */
        nod() { if (!still && change === 1 && act > 0.7) act = 0; },
        theme(c) {
            const first = !theme;
            theme = c;
            // Glow and the colours of Ashwin depend on the palette.
            drop();
            leaving = null;
            if (!first && !waiting) change = 1;
            const it = get(current);
            it.holder.visible = still || change === 1;
            it.build = change === 1 ? 0 : 1;
            aimColors();
            goal.forEach((g, i) => tint[i].copy(g));
            rimA.intensity = rimB.intensity = c.light ? 2.5 : 5.5;
            scene.environmentIntensity = c.light ? 1.1 : 0.8;
            for (const m of [sparkMaterial, waveMaterial]) m.blending = c.light ? NormalBlending : AdditiveBlending;
            paint();
            if (!first) later(buildNext);
            dirty = true;
        },
        resize(w, h) {
            camera.aspect = w / h;
            // Head and chest fill the height; a narrow panel cuts the shoulders a little.
            const t = Math.tan(MathUtils.degToRad(camera.fov / 2));
            far = Math.max(1.34 / t, 1.16 / t / camera.aspect) + 0.4;
            camera.position.set(0, 0.06, far);
            camera.lookAt(0, 0, 0);
            camera.updateProjectionMatrix();
            sparkMaterial.uniforms.uSize.value = h * renderer.getPixelRatio() * 0.075;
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
                const { figure } = get(current);
                figure.set(0, 1);
                figure.look(-0.3, 0.02, 0, 0);
                figure.talk(0.2);
                figure.move(1.2, 0, 0);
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
            key.shadow.dispose?.();
            rigGeometries.forEach((g) => g.dispose());
            rigMaterials.forEach((m) => m.dispose());
            waveMaterial.dispose();
            sparkGeometry.dispose();
            sparkMaterial.dispose();
        },
    };
};
