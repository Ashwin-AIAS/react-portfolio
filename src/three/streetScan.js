/**
 * The street behind the headline. A LiDAR sweep fills an empty street with grey
 * points, the points take on a colour per class, 3D boxes close around the car
 * and the people, their labels are written, and a path is planned past them.
 * Scroll progress p is the only clock.
 */
import {
    BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, InstancedMesh, MathUtils, Matrix4,
    Mesh, MeshBasicMaterial, PerspectiveCamera, Points, Quaternion, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector2, Vector3,
} from 'three';
import { CLASS, scanStreet } from './lidar';

/** Where each part of the story sits on the scroll. The last three belong to the
 *  words "see", "read" and "act" (LIGHTS in StatementSection.jsx). */
export const BEATS = { scan: [0.03, 0.34], classes: [0.28, 0.46], boxes: [0.42, 0.54], labels: [0.6, 0.7], path: [0.74, 0.92] };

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

// The planned path: a pale lane with two thin edges and arrows along the middle.
const PATH_VERT = /* glsl */ `
  attribute vec2 lane; // metres along the path, -1..1 across it
  varying vec2 vLane;
  void main() {
    vLane = lane;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const PATH_FRAG = /* glsl */ `
  uniform float uDrawn, uLength, uRoll;
  uniform vec2 uFade;
  uniform vec3 uColor;
  varying vec2 vLane;
  void main() {
    float s = vLane.x;
    float side = abs(vLane.y);
    float head = uDrawn * uLength;
    float seen = smoothstep(head, head - 0.7, s);
    float w = fwidth(vLane.y);
    float edge = smoothstep(w * 2.2, w * 0.8, abs(side - 0.94));
    float k = fract((s + side * 0.42 - uRoll) / 1.5) * 1.5;
    float ws = fwidth(s) + 0.012;
    float arrow = smoothstep(0.0, ws, k) * smoothstep(0.13 + ws, 0.13, k) * smoothstep(0.42, 0.36, side);
    float far = 1.0 - smoothstep(uFade.x, uFade.y, s); // gone before it reaches the text
    float a = seen * mix(0.1, 1.0, far) * max(max(edge * 0.85, arrow * 0.8), 0.09);
    a += smoothstep(0.35, 0.0, abs(s - head)) * step(uDrawn, 0.999) * step(0.001, uDrawn) * step(side, 0.94) * 0.35 * far;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

/** Between the car and the people on wide screens. On tall ones the person is in
 *  the way, so the path ends in front of them. [x, z] from near to far. */
const PATH = { wide: [[0.4, 7.4], [0.1, 3], [-0.5, -2], [-0.2, -7], [1.6, -13]], tall: [[-0.7, 6.6], [-0.4, 4.6], [0.2, 2.2], [0.75, -0.6]] };
const LANE = 0.95; // half width, metres

const buildPath = (corners) => {
    const curve = new CatmullRomCurve3(corners.map(([x, z]) => new Vector3(x, 0.02, z)));
    const steps = 80;
    const length = curve.getLength();
    const position = [];
    const lane = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
        const c = curve.getPointAt(i / steps);
        const d = curve.getTangentAt(i / steps);
        for (const side of [-1, 1]) {
            position.push(c.x - d.z * side * LANE, c.y, c.z + d.x * side * LANE);
            lane.push((i / steps) * length, side);
        }
        if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('lane', new BufferAttribute(new Float32Array(lane), 2));
    geometry.setIndex(index);
    return { geometry, length };
};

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

    const { geometry: pathGeometry, length } = buildPath(tall ? PATH.tall : PATH.wide);
    const pathMaterial = new ShaderMaterial({
        vertexShader: PATH_VERT, fragmentShader: PATH_FRAG, transparent: true, depthWrite: false, side: DoubleSide,
        uniforms: { uDrawn: { value: 0 }, uLength: { value: length }, uRoll: { value: 0 }, uFade: { value: tall ? new Vector2(length, length * 2) : new Vector2(5, 9.5) }, uColor: { value: new Color() } },
    });
    const path = new Mesh(pathGeometry, pathMaterial);
    path.frustumCulled = false;
    scene.add(path);

    // Box edges are thin bars, not GL lines, which are one pixel on every screen.
    // Each edge is two hairlines that grow from the corners and meet in the
    // middle, and every corner carries a short, stronger bracket.
    const EDGES = [];
    for (let axis = 0; axis < 3; axis++) {
        for (const u of [-1, 1]) for (const v of [-1, 1]) for (const from of [-1, 1]) EDGES.push({ axis, u, v, from });
    }
    const HAIR = 0.011;
    const BRACKET = 0.03;
    const barGeometry = new BoxGeometry(1, 1, 1);
    const cages = data.boxes.map(({ box, label, cls, distance, lift }, n) => {
        const mesh = new InstancedMesh(barGeometry, new MeshBasicMaterial({ transparent: true }), EDGES.length * 2);
        mesh.frustumCulled = false;
        const [x, y, z, , , , yaw] = box;
        mesh.position.set(x, y, z);
        mesh.rotation.y = yaw;
        const fill = new Mesh(barGeometry, new MeshBasicMaterial({ transparent: true, depthWrite: false }));
        fill.scale.set(...box.slice(3, 6));
        mesh.add(fill);
        scene.add(mesh);

        const canvas = document.createElement('canvas');
        // sizeAttenuation off: labels keep one size in pixels, like the site's own
        const tag = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthTest: false, sizeAttenuation: false }));
        tag.center.set(0.5, 0);
        tag.position.set(x, box[1] + box[4] / 2 + 0.16 + lift, z);
        scene.add(tag);
        return { mesh, fill, tag, canvas, cls, n, size: box.slice(3, 6), text: `${label.toUpperCase()} ${distance.toFixed(1)} m`, typed: -1 };
    });

    const m = new Matrix4();
    const q = new Quaternion();
    const at = new Vector3();
    const sc = new Vector3();
    /** @param {number} k 0..1: the brackets lock on first, then the edges close */
    const closeCage = (cage, k) => {
        const edge = ease(span([0.35, 1], k));
        EDGES.forEach(({ axis, u, v, from }, i) => {
            const [a, b, c] = [axis, (axis + 1) % 3, (axis + 2) % 3];
            const put = (slot, len, thick) => {
                const pos = [0, 0, 0];
                const dim = [thick, thick, thick];
                pos[a] = from * (cage.size[a] / 2 - len / 2);
                pos[b] = (u * cage.size[b]) / 2;
                pos[c] = (v * cage.size[c]) / 2;
                dim[a] = Math.max(len, 1e-4);
                cage.mesh.setMatrixAt(slot, m.compose(at.fromArray(pos), q, sc.fromArray(dim)));
            };
            put(i * 2, (cage.size[a] / 2) * edge, HAIR);
            put(i * 2 + 1, Math.min(cage.size[a] * 0.2, 0.3), BRACKET);
        });
        cage.mesh.instanceMatrix.needsUpdate = true;
        cage.mesh.visible = k > 0;
        cage.mesh.scale.setScalar(MathUtils.lerp(1.22, 1, ease(span([0, 0.6], k))));
        cage.mesh.material.opacity = ease(span([0, 0.45], k));
        cage.fill.material.opacity = 0.06 * edge;
    };

    const TAG = { font: '500 11px "IBM Plex Mono", ui-monospace, Menlo, monospace', pad: 8, height: 22, sharp: 3 };
    let tone = null;
    let focal = 1;
    /** The label is typed out: a hairline frame and the first `chars` characters. */
    const writeTag = (cage, chars) => {
        cage.typed = chars;
        if (!tone) return;
        const ctx = cage.canvas.getContext('2d');
        const w = cage.canvas.width / TAG.sharp;
        const colour = cage.cls === CLASS.car ? tone.accent2 : tone.accent;
        ctx.setTransform(TAG.sharp, 0, 0, TAG.sharp, 0, 0);
        ctx.clearRect(0, 0, w, TAG.height);
        ctx.globalAlpha = 0.86;
        ctx.fillStyle = tone.bg;
        ctx.fillRect(0, 0, w, TAG.height);
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = colour;
        ctx.strokeRect(0.5, 0.5, w - 1, TAG.height - 1);
        ctx.globalAlpha = 1;
        ctx.font = TAG.font;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = colour;
        ctx.fillText(cage.text.slice(0, chars), TAG.pad, TAG.height / 2 + 1);
        cage.tag.material.map.needsUpdate = true;
    };
    const sizeTag = (cage) => {
        const h = TAG.height / focal;
        cage.tag.scale.set((h * cage.canvas.width) / cage.canvas.height, h, 1);
    };
    const buildTag = (cage) => {
        const ctx = cage.canvas.getContext('2d');
        ctx.font = TAG.font;
        const w = Math.ceil(ctx.measureText(cage.text).width) + TAG.pad * 2;
        cage.canvas.width = w * TAG.sharp;
        cage.canvas.height = TAG.height * TAG.sharp;
        // the canvas changed size, so the texture has to be uploaded again
        cage.tag.material.map.dispose();
        cage.tag.material.map = new CanvasTexture(cage.canvas);
        cage.tag.material.map.colorSpace = 'srgb';
        cage.tag.material.needsUpdate = true;
        sizeTag(cage);
        writeTag(cage, cage.typed);
    };

    let p = -1;
    let dirty = true;
    let gone = false;
    const place = () => {
        // A slow drive forward and a slight turn, tied to the scroll.
        const k = ease(p);
        camera.position.set(MathUtils.lerp(-1.6, 1.1, k), MathUtils.lerp(3.3, 2.3, k), (tall ? 12.2 : 8.2) - 1.7 * k);
        // Short phones and tablets have less room under the text, so the street sinks a little.
        const sink = MathUtils.clamp((camera.aspect - 0.46) * 3, 0, 0.8);
        camera.lookAt(MathUtils.lerp(-0.3, 0.3, k), tall ? 3.5 + sink : 1.55, -2.5);
    };
    const progress = (v) => {
        if (v === p) return;
        p = v;
        dirty = true;
        material.uniforms.uScan.value = span(BEATS.scan, p);
        material.uniforms.uClasses.value = ease(span(BEATS.classes, p));
        const box = span(BEATS.boxes, p);
        const read = span(BEATS.labels, p);
        cages.forEach((c) => {
            closeCage(c, MathUtils.clamp(box * 1.3 - c.n * 0.15, 0, 1));
            const t = MathUtils.clamp(read * 1.3 - c.n * 0.15, 0, 1);
            c.tag.material.opacity = ease(span([0, 0.25], t));
            c.tag.visible = t > 0;
            const chars = Math.round(c.text.length * span([0.1, 1], t));
            if (chars !== c.typed) writeTag(c, chars);
        });
        pathMaterial.uniforms.uDrawn.value = ease(span(BEATS.path, p));
        pathMaterial.uniforms.uRoll.value = p * 9; // the arrows run ahead as you scroll
        path.visible = p > BEATS.path[0];
    };
    // Everything starts posed. Without this the boxes stand there as solid
    // blocks until the first scroll event reaches the scene.
    progress(0);
    // Labels measured before the web font arrived are measured again.
    document.fonts?.load(TAG.font).then(() => {
        if (gone || !tone) return;
        cages.forEach(buildTag);
        dirty = true;
    }, () => {});

    return {
        /** @param {number} v scroll progress through the pinned stage, 0..1 */
        progress,
        theme(c) {
            const u = material.uniforms;
            u.uRaw.value.set(c.muted);
            [c.dim, c.muted, c.ok, c.accent2, c.accent].forEach((x, i) => u.uColors.value[i].set(x));
            u.uColors.value[2].lerp(new Color(c.muted), 0.55);
            pathMaterial.uniforms.uColor.value.set(c.accent);
            tone = c;
            for (const cage of cages) {
                const colour = cage.cls === CLASS.car ? c.accent2 : c.accent;
                cage.mesh.material.color.set(colour);
                cage.fill.material.color.set(colour);
                buildTag(cage);
            }
        },
        resize(w, h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            focal = h / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
            cages.forEach(sizeTag);
            material.uniforms.uSize.value = h * renderer.getPixelRatio() * (tall ? 0.024 : 0.030);
        },
        awake: () => dirty,
        render() {
            dirty = false;
            place();
            renderer.render(scene, camera);
        },
        dispose() {
            gone = true;
            pathGeometry.dispose();
            pathMaterial.dispose();
            geometry.dispose();
            material.dispose();
            barGeometry.dispose();
            cages.forEach(({ mesh, fill, tag }) => {
                fill.material.dispose();
                mesh.material.dispose();
                mesh.dispose();
                tag.material.map.dispose();
                tag.material.dispose();
            });
        },
    };
};
