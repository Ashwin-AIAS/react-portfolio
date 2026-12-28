/**
 * The street behind the headline. A LiDAR sweep fills an empty street with grey
 * points, the points take on a colour per class, and 3D boxes close around the
 * cars and people. Scroll progress p is the only clock, as before.
 */
import {
    BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, InstancedMesh, MathUtils, Matrix4,
    MeshBasicMaterial, PerspectiveCamera, Points, Quaternion, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { CLASS, scanStreet } from './lidar';

/** Where each part of the story sits on the scroll. "see" lights at 0.49 to 0.52, as the boxes close. */
export const BEATS = { scan: [0.02, 0.34], classes: [0.3, 0.48], boxes: [0.42, 0.53] };

const VERT = /* glsl */ `
  attribute float cls;
  attribute float turn;
  uniform float uScan, uClasses, uSize, uFar;
  uniform vec3 uRaw, uColors[5];
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    int k = int(cls + 0.5);
    vec3 own = k == 0 ? uColors[0] : k == 1 ? uColors[1] : k == 2 ? uColors[2] : k == 3 ? uColors[3] : uColors[4];
    // the colour runs through the street from left to right
    float lit = smoothstep(0.0, 0.25, uClasses * 1.25 - turn);
    vColor = mix(uRaw, own, lit);
    float seen = step(turn, uScan);
    float edge = seen * smoothstep(0.05, 0.0, uScan - turn) * step(uScan, 0.999);
    float depth = 1.0 - smoothstep(6.0, uFar, -mv.z);
    float object = k >= 3 ? 1.0 : (k == 0 ? 0.62 : 0.72);
    vAlpha = seen * mix(0.25, 1.0, depth) * mix(0.75, object, lit) + edge * 0.6;
    gl_PointSize = uSize * (k >= 3 ? 1.25 : 1.0) * (1.0 + edge) / -mv.z;
  }`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5 || vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.32, d));
    #include <colorspace_fragment>
  }`;

const span = ([a, b], p) => MathUtils.clamp((p - a) / (b - a), 0, 1);
const ease = (t) => t * t * (3 - 2 * t);

export const createStreetScan = ({ renderer, canvas, coarse }) => {
    const host = canvas.parentElement;
    const tall = host.clientHeight > host.clientWidth; // fixed for the life of the scene
    const scene = new Scene();
    const camera = new PerspectiveCamera(46, 1, 0.1, 80);
    const data = scanStreet({ tall, ...(coarse ? { beams: 56, steps: 460 } : {}) });

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.position, 3));
    geometry.setAttribute('cls', new BufferAttribute(data.cls, 1));
    geometry.setAttribute('turn', new BufferAttribute(data.turn, 1));
    const material = new ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        uniforms: {
            uScan: { value: 0 }, uClasses: { value: 0 }, uSize: { value: 30 }, uFar: { value: 30 },
            uRaw: { value: new Color() }, uColors: { value: Array.from({ length: 5 }, () => new Color()) },
        },
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);

    // Box edges are thin bars, not GL lines, which are one pixel on every screen.
    // Each edge is two halves that grow from the corners and meet in the middle.
    const EDGES = [];
    for (let axis = 0; axis < 3; axis++) {
        for (const u of [-1, 1]) for (const v of [-1, 1]) for (const from of [-1, 1]) EDGES.push({ axis, u, v, from });
    }
    const barGeometry = new BoxGeometry(1, 1, 1);
    const cages = data.boxes.map(({ box, label, cls, distance, lift }, n) => {
        const mesh = new InstancedMesh(barGeometry, new MeshBasicMaterial({ transparent: true }), EDGES.length);
        mesh.frustumCulled = false;
        const [x, y, z, , , , yaw] = box;
        mesh.position.set(x, y, z);
        mesh.rotation.y = yaw;
        scene.add(mesh);

        const canvas = document.createElement('canvas');
        const tag = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthTest: false }));
        tag.position.set(x, box[1] + box[4] / 2 + 0.34 + lift, z);
        scene.add(tag);
        return { mesh, tag, canvas, cls, n, size: box.slice(3, 6), text: `${label}  ${distance.toFixed(1)} m` };
    });

    const m = new Matrix4();
    const q = new Quaternion();
    const at = new Vector3();
    const sc = new Vector3();
    const closeCage = (cage, k) => {
        const thick = 0.035;
        EDGES.forEach(({ axis, u, v, from }, i) => {
            const [a, b, c] = [axis, (axis + 1) % 3, (axis + 2) % 3];
            const len = (cage.size[a] / 2) * k;
            const pos = [0, 0, 0];
            const dim = [thick, thick, thick];
            pos[a] = from * (cage.size[a] / 2 - len / 2);
            pos[b] = (u * cage.size[b]) / 2;
            pos[c] = (v * cage.size[c]) / 2;
            dim[a] = Math.max(len, 1e-4);
            cage.mesh.setMatrixAt(i, m.compose(at.fromArray(pos), q, sc.fromArray(dim)));
        });
        cage.mesh.instanceMatrix.needsUpdate = true;
        cage.mesh.visible = k > 0;
        cage.mesh.material.opacity = Math.min(k * 2, 1);
        cage.tag.material.opacity = ease(MathUtils.clamp(k * 2 - 1, 0, 1));
    };
    const writeTag = (cage, bg, fg) => {
        const ctx = cage.canvas.getContext('2d');
        const font = '600 44px "Inter", system-ui, sans-serif';
        ctx.font = font;
        cage.canvas.width = Math.ceil(ctx.measureText(cage.text).width) + 40;
        cage.canvas.height = 68;
        ctx.font = font;
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(0, 0, cage.canvas.width, 68, 12);
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.textBaseline = 'middle';
        ctx.fillText(cage.text, 20, 36);
        // the canvas changed size, so the texture has to be uploaded again
        cage.tag.material.map.dispose();
        cage.tag.material.map = new CanvasTexture(cage.canvas);
        cage.tag.material.map.colorSpace = 'srgb';
        cage.tag.material.needsUpdate = true;
        cage.tag.scale.set((0.36 * cage.canvas.width) / 68, 0.36, 1);
    };

    let p = 0;
    let dirty = true;
    const place = () => {
        // A slow drive forward and a slight turn, tied to the scroll.
        const k = ease(p);
        camera.position.set(MathUtils.lerp(-1.6, 1.3, k), MathUtils.lerp(3.3, 2.3, k), (tall ? 10.4 : 8.2) - 1.7 * k);
        camera.lookAt(MathUtils.lerp(-0.3, 0.3, k), tall ? 4.1 : 1.55, -2.5);
    };

    return {
        /** @param {number} v scroll progress through the pinned stage, 0..1 */
        progress(v) {
            if (v === p) return;
            p = v;
            dirty = true;
            material.uniforms.uScan.value = span(BEATS.scan, p);
            material.uniforms.uClasses.value = ease(span(BEATS.classes, p));
            const b = span(BEATS.boxes, p);
            cages.forEach((c) => closeCage(c, ease(MathUtils.clamp(b * 1.45 - c.n * 0.15, 0, 1))));
        },
        theme(c) {
            const u = material.uniforms;
            u.uRaw.value.set(c.muted);
            [c.dim, c.muted, c.ok, c.accent2, c.accent].forEach((x, i) => u.uColors.value[i].set(x));
            u.uColors.value[2].lerp(new Color(c.muted), 0.55);
            for (const cage of cages) {
                const tone = cage.cls === CLASS.car ? c.accent2 : c.accent;
                cage.mesh.material.color.set(tone);
                writeTag(cage, tone, c.bg);
            }
        },
        resize(w, h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            material.uniforms.uSize.value = h * renderer.getPixelRatio() * (tall ? 0.024 : 0.030);
        },
        awake: () => dirty,
        render() {
            dirty = false;
            place();
            renderer.render(scene, camera);
        },
        dispose() {
            geometry.dispose();
            material.dispose();
            barGeometry.dispose();
            cages.forEach(({ mesh, tag }) => {
                mesh.material.dispose();
                mesh.dispose();
                tag.material.map.dispose();
                tag.material.dispose();
            });
        },
    };
};
