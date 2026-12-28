/**
 * Retrieval as a picture: a question lands in a cloud of text passages and
 * lines grow to its nearest ones. The cloud is made up, the ten neighbours are
 * really computed by distance.
 */
import {
    AmbientLight, BoxGeometry, Color, DirectionalLight, Fog, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4,
    Mesh, MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene, Vector3,
} from 'three';

const POINTS = 420;
const CLUSTERS = 9;
const TOP_K = 10;           // RETRIEVAL_TOP_K in the RAG backend
const WIDE = 3.7;           // half width and half height of the cloud
const TALL = 2.5;
const DOT = 0.047;
const TURN = MathUtils.degToRad(4); // per second
// One question, in seconds: fly in, lines grow, hold, fade
const FLY = 1.2;
const GROW = 0.8;
const HOLD = 4;
const FADE = 0.6;
const CYCLE = FLY + GROW + HOLD + FADE;

/** Seeded random numbers (mulberry32), so every visitor sees the same cloud. */
const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const buildCloud = () => {
    const random = seeded(7);
    const bell = () => (random() + random() + random() + random() - 2) * 0.9;
    const centres = [];
    while (centres.length < CLUSTERS) {
        const v = new Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
        if (v.length() > 1) continue;
        v.multiply(new Vector3(WIDE, TALL, WIDE)).multiplyScalar(0.78);
        if (centres.every((c) => c.distanceTo(v) > 1.9)) centres.push(v);
    }
    const points = Array.from({ length: POINTS }, (_, i) => (
        new Vector3(bell(), bell(), bell()).multiplyScalar(0.82).add(centres[i % CLUSTERS])
    ));
    // Four fixed questions, each at the edge of a cluster, where the lines to
    // the passages stay visible.
    const questions = [0, 4, 7, 2].map((c) => {
        const at = centres[c].clone().addScaledVector(centres[c].clone().normalize(), 0.75);
        const near = points
            .map((p, i) => ({ i, d: p.distanceTo(at) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, TOP_K);
        return { at, near, from: at.clone().normalize().multiplyScalar(WIDE * 1.9) };
    });
    return { points, questions };
};

const ease = (t) => t * t * (3 - 2 * t);
const part = (t, from, length) => MathUtils.clamp((t - from) / length, 0, 1);

export const createPassageSpace = ({ renderer, still = false }) => {
    const { points, questions } = buildCloud();
    const scene = new Scene();
    scene.fog = new Fog(0x000000, 1, 100);
    const camera = new PerspectiveCamera(32, 1, 0.1, 100);
    const root = new Group();
    const ambient = new AmbientLight(0xffffff, 1.7);
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(-4, 8, 6);
    scene.add(root, ambient, sun);

    const ball = new IcosahedronGeometry(1, 2);
    const box = new BoxGeometry(1, 1, 1);
    const dotMaterial = new MeshStandardMaterial({ roughness: 0.7 });
    const lineMaterial = new MeshStandardMaterial({ roughness: 0.7 });
    const askMaterial = new MeshStandardMaterial({ roughness: 0.4 });
    const dots = new InstancedMesh(ball, dotMaterial, POINTS);
    const lines = new InstancedMesh(box, lineMaterial, TOP_K);
    const ask = new Mesh(ball, askMaterial);
    dots.frustumCulled = false;
    lines.frustumCulled = false;
    root.add(dots, lines, ask);

    const m = new Matrix4();
    const none = new Quaternion();
    const q = new Quaternion();
    const at = new Vector3();
    const size = new Vector3();
    const way = new Vector3();
    const X = new Vector3(1, 0, 0);
    const color = new Color();
    let dim = new Color();
    let found = new Color();
    let clock = still ? FLY + GROW : 0;
    let dirty = true;

    const setDot = (i, k) => {
        dots.setMatrixAt(i, m.compose(points[i], none, size.setScalar(DOT * (1 + 0.9 * k))));
        dots.setColorAt(i, color.copy(dim).lerp(found, k));
    };
    let shown = null;
    const pose = () => {
        const question = questions[Math.floor(clock / CYCLE) % questions.length];
        const t = clock % CYCLE;
        const fly = ease(part(t, 0, FLY));
        const out = 1 - ease(part(t, FLY + GROW + HOLD, FADE));
        if (shown !== question) {
            shown?.near.forEach(({ i }) => setDot(i, 0));
            shown = question;
        }
        ask.position.lerpVectors(question.from, question.at, fly);
        ask.scale.setScalar(Math.max(0.15 * Math.min(part(t, 0, 0.35), out), 1e-4));
        question.near.forEach(({ i, d }, n) => {
            // The nearest passage is reached first.
            const k = ease(part(t, FLY + (n / TOP_K) * GROW * 0.6, GROW * 0.4));
            const thick = 0.028 * k * out;
            way.subVectors(points[i], question.at).normalize();
            q.setFromUnitVectors(X, way);
            at.copy(question.at).addScaledVector(way, (d * k) / 2);
            lines.setMatrixAt(n, m.compose(at, q, size.set(Math.max(d * k, 1e-4), Math.max(thick, 1e-5), Math.max(thick, 1e-5))));
            setDot(i, k * out);
        });
        lines.instanceMatrix.needsUpdate = true;
        dots.instanceMatrix.needsUpdate = true;
        dots.instanceColor.needsUpdate = true;
    };

    return {
        theme(c) {
            dim = new Color(c.dim);
            found = new Color(c.accent2);
            lineMaterial.color.set(c.accent2);
            askMaterial.color.set(c.accent);
            scene.fog.color.set(c.surface);
            ambient.intensity = c.light ? 2.2 : 1.7;
            sun.intensity = c.light ? 1.6 : 2.2;
            for (let i = 0; i < POINTS; i++) setDot(i, 0);
            pose();
            dirty = true;
        },
        resize(w, h) {
            camera.aspect = w / h;
            const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
            const dist = WIDE * 0.6 + Math.max((WIDE * 0.95) / (tan * camera.aspect), TALL / tan);
            camera.position.set(0, dist * 0.22, dist * 0.975);
            camera.lookAt(0, 0, 0);
            camera.updateProjectionMatrix();
            // Far passages sink into the panel, which gives the cloud its depth.
            scene.fog.near = dist - WIDE * 0.6;
            scene.fog.far = dist + WIDE * 1.7;
            dirty = true;
        },
        awake: () => dirty || !still,
        render(dt) {
            if (!still) {
                clock += dt;
                root.rotation.y += TURN * dt;
            }
            pose();
            dirty = false;
            renderer.render(scene, camera);
        },
        dispose() {
            ball.dispose();
            box.dispose();
            dotMaterial.dispose();
            lineMaterial.dispose();
            askMaterial.dispose();
            dots.dispose();
            lines.dispose();
        },
    };
};
