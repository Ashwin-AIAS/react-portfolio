/**
 * The scene behind the headline: one cloud of points that changes its form.
 * Dust becomes a street with a car and people ("see"), the street lifts off
 * and becomes pages whose important words light up ("read"), and the pages come
 * back as the car, which drives off along its planned path ("act").
 *
 * Scroll tells the story; time keeps it alive: the scanner turns, people walk,
 * wheels roll, and the camera leans towards the pointer.
 */
import {
    BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, InstancedMesh,
    MathUtils, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, Quaternion, Scene,
    ShaderMaterial, Sprite, SpriteMaterial, Vector3, Vector4,
} from 'three';
import {
    carPoints, cityPoints, drawPage, groundPoints, KIND, PAGE_RATIO, pagePoints, personPoints, treePoints,
} from './cloudForms';

/** Where each part of the story sits on the scroll. "see", "read" and "act"
 *  light at LIGHTS in StatementSection.jsx. */
export const BEATS = {
    scan: [0, 0.2], classes: [0.13, 0.25], boxes: [0.19, 0.29], labels: [0.23, 0.33],
    lift: [0.38, 0.55], read: [0.52, 0.7], land: [0.7, 0.82], path: [0.77, 0.88], drive: [0.8, 1],
};

const clamp = MathUtils.clamp;
const span = ([a, b], p) => clamp((p - a) / (b - a), 0, 1);
const ease = (t) => t * t * (3 - 2 * t);
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

const VERT = /* glsl */`
  attribute vec4 page; // place on a page; w: 0 has none, 1 text, 2 a word that matters
  attribute vec4 rig;  // kind, pivot x, pivot y, amount
  attribute vec4 meta; // object, kind, brightness, a random number
  uniform vec4 uPlace[4]; // x, stride (or height of the car), z and turn of every object
  uniform float uTime, uIntro, uScan, uClasses, uLift, uRead, uLand, uCrisp, uSize, uWheel, uSweep;
  uniform vec2 uSensor;
  uniform vec3 uRaw, uInk, uColors[5];
  varying vec3 vColor;
  varying float vAlpha;

  float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() {
    float seed = meta.w;
    int obj = int(meta.x + 0.5);
    int kind = int(meta.y + 0.5);

    // the form it has in the street
    vec3 p = position;
    if (rig.x > 1.5) {
      float a = -uWheel;
      vec2 q = p.xy - rig.yz;
      p.xy = rig.yz + mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    } else if (rig.x > 0.5) {
      float a = rig.w * uPlace[obj].y * sin(uTime * 4.4 + float(obj) * 1.7);
      vec2 q = p.xy - rig.yz;
      p.xy = rig.yz + mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    }
    vec4 at = uPlace[obj];
    if (kind == 4) p.y += 0.022 * at.y * abs(sin(uTime * 4.4 + float(obj) * 1.7));
    float c = cos(at.w), s = sin(at.w);
    p = vec3(p.x * c + p.z * s, p.y + (kind == 3 ? at.y : 0.0), -p.x * s + p.z * c) + vec3(at.x, 0.0, at.z);
    if (kind == 2) p.x += 0.05 * sin(uTime * 0.9 + p.y * 1.4) * smoothstep(1.5, 4.0, p.y);

    // the scanner turns: it uncovers the street once and then keeps passing over it
    float bearing = atan(p.x - uSensor.x, uSensor.y - p.z) / 6.2831853 + 0.5;
    float seen = smoothstep(bearing - 0.02, bearing + 0.05 + seed * 0.06, uScan * 1.13);
    float behind = fract(uSweep - bearing);
    float beam = exp(-behind * 26.0);

    // dust, before anything has been seen
    vec3 dust = vec3((h(seed * 91.0) - 0.5) * 17.0, h(seed * 37.0) * 6.4 - 0.6, 4.5 - h(seed * 53.0) * 15.0);
    dust += 0.35 * vec3(sin(uTime * 0.21 + seed * 40.0), sin(uTime * 0.27 + seed * 60.0), cos(uTime * 0.19 + seed * 50.0));
    float faint = step(0.955, h(seed * 17.0)); // only a few of them show
    vec3 pos = mix(dust, p, seen * seen * (3.0 - 2.0 * seen));

    // up into the pages, and back again
    float paper = step(0.5, page.w);
    float wait = seed * 0.45 + 0.3 * clamp(p.y / 3.0, 0.0, 1.0);
    float up = smoothstep(0.0, 1.0, clamp(uLift * 1.75 - wait, 0.0, 1.0));
    float down = smoothstep(0.0, 1.0, clamp(uLand * 1.45 - seed * 0.45, 0.0, 1.0));
    float k = paper * up * (1.0 - down);
    float air = paper * (up * (1.0 - up) + down * (1.0 - down)) * 4.0;
    vec3 swirl = vec3(sin(seed * 60.0 + uTime * 0.7 + p.y), cos(seed * 47.0 + uTime * 0.6), sin(seed * 83.0 + uTime * 0.5)) * 0.75;
    pos = mix(pos, page.xyz, k) + swirl * air * vec3(1.0, 0.8, 1.0) + vec3(0.0, 0.5, 0.0) * air;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float lit = smoothstep(0.0, 0.25, uClasses * 1.25 - bearing);
    vec3 street = mix(uRaw, uColors[kind], lit);
    float far = 1.0 - smoothstep(7.0, 34.0, -mv.z) * 0.8;
    float alpha = meta.z * far * mix(0.75, 1.0, lit) * seen + beam * seen * 0.5 * far;
    alpha = mix(alpha, max(alpha, 0.5 * faint), 1.0 - seen);
    // the street falls back while there is something to read
    float quiet = uLift * (1.0 - uLand);
    alpha *= 1.0 - 0.72 * quiet * (1.0 - paper);
    float word = step(1.5, page.w);
    float reached = smoothstep(0.0, 0.08, uRead * 1.15 - fract(seed * 7.7) * 0.15 - (1.0 - clamp(page.y / 3.6, 0.0, 1.0)) * 0.75);
    vec3 text = mix(uInk, uColors[4], word * reached);
    vColor = mix(street, text, k);
    vColor = mix(vColor, uColors[4], clamp(air, 0.0, 1.0) * 0.55);
    vAlpha = mix(alpha, (0.5 + word * reached * 0.5) * (1.0 - uCrisp), k) + air * 0.25;
    vAlpha *= uIntro;
    float big = kind >= 3 ? 1.12 : (kind == 0 ? 0.95 : 1.0);
    big *= 1.0 + beam * seen * 0.7 + step(1.5, meta.z) * 0.9 * (1.0 - k) + faint * (1.0 - seen) * 1.2;
    gl_PointSize = max(uSize * mix(big, 0.62 + word * reached * 0.2, k) / -mv.z, 1.0);
  }`;
const FRAG = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5 || vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor, min(vAlpha, 1.0) * smoothstep(0.5, 0.22, d));
    #include <colorspace_fragment>
  }`;

// The sheets themselves: faint paper, and the crisp text once the points have landed.
const PAGE_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const PAGE_FRAG = /* glsl */`
  uniform sampler2D uPlain, uMarked;
  uniform vec3 uInk, uAccent, uPaper;
  uniform float uShow, uCrisp, uRead;
  varying vec2 vUv;
  void main() {
    float top = 1.0 - vUv.y;
    float line = uRead * 1.25 - 0.1;
    float done = smoothstep(line, line - 0.05, top);
    float beam = exp(-pow((top - line) / 0.012, 2.0)) * step(0.001, uRead) * step(uRead, 0.999);
    float glow = exp(-max(line - top, 0.0) * 9.0) * step(top, line) * step(uRead, 0.999) * step(0.001, uRead);
    float a = texture2D(uPlain, vUv).a * uCrisp * 0.82;
    float b = texture2D(uMarked, vUv).a * uCrisp;
    vec2 e = min(vUv, 1.0 - vUv);
    float w = fwidth(vUv.x) * 1.3;
    float edge = 1.0 - smoothstep(w * 0.4, w, min(e.x, e.y * ${PAGE_RATIO.toFixed(3)}));
    vec3 col = mix(uPaper, uInk, a);
    col = mix(col, mix(uInk, uAccent, done), b);
    col = mix(col, uAccent, clamp(beam + edge * 0.6 + glow * 0.12, 0.0, 1.0));
    float alpha = max(max(max(a, b), beam * 0.9), max(edge * 0.55, 0.9)) * uShow;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }`;

// The planned path: a lit lane with two edges and arrows that run ahead.
const PATH_VERT = /* glsl */`
  attribute vec2 lane; // metres along the path, -1..1 across it
  varying vec2 vLane;
  void main() {
    vLane = lane;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const PATH_FRAG = /* glsl */`
  uniform float uDrawn, uLength, uTime, uMain;
  uniform vec3 uColor;
  varying vec2 vLane;
  void main() {
    float s = vLane.x;
    float side = abs(vLane.y);
    float head = uDrawn * uLength;
    float seen = smoothstep(head, head - 1.2, s);
    float w = fwidth(vLane.y);
    float far = 1.0 - smoothstep(uLength * 0.55, uLength, s);
    float edge = smoothstep(w * 2.4, w * 0.8, abs(side - 0.94));
    float k = fract((s + side * 0.5 - uTime * 2.6) / 1.7) * 1.7;
    float ws = fwidth(s) + 0.012;
    float arrow = smoothstep(0.0, ws, k) * smoothstep(0.2 + ws, 0.2, k) * smoothstep(0.5, 0.44, side);
    float flow = 0.5 + 0.5 * sin(s * 0.9 - uTime * 5.0);
    float a = uMain > 0.5
      ? max(max(edge, arrow * 0.85), 0.1 + 0.1 * flow)
      : smoothstep(w * 1.6, 0.0, side) * 0.4 * step(0.4, fract(s * 1.4 - uTime * 0.6));
    a = a * seen * far + smoothstep(0.6, 0.0, abs(s - head)) * step(uDrawn, 0.999) * step(0.001, uDrawn) * step(side, 0.94) * 0.6 * uMain;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

// Where things are, on wide and on tall screens. Turn 0 looks to +x, a quarter
// turn looks away from the viewer.
const AWAY = Math.PI / 2;
const WIDE = {
    car: [-4.95, -2.8, -0.42], people: [[3.7, -0.4, -1], [5.9, -3.2, 1]], trees: [[-8.6, -7, 1], [8.8, -6.2, 1.05], [-12, -3.6, 0.9], [12.4, -4, 0.95]],
    path: [[0, 6.6], [0, 3], [-0.15, -1], [0.5, -6], [2.2, -11], [5.4, -16]], drive: [5.4, 11.8],
    pages: [[-3.55, 2.55, 0.7, 0.42], [3.55, 2.2, 0.7, -0.42], [-5.5, 3.9, -2.4, 0.42], [5.7, 0.9, -2.4, -0.42]], page: 1.95,
    waiting: [[3.7, -0.8], [5.9, -3.4]],
    eye: [[[-1.4, 3.1, 9], [0, 1.7, -2.5]], [[0.5, 2.5, 7.8], [0.1, 1.75, -2.5]], [[0, 2.5, 7.6], [0, 2.1, -2.5]], [[0, 2.3, 8.4], [0.1, 3.75, -4]]],
};
const TALL = {
    car: [-1.0, -4.8, -0.9], people: [[1.35, -1.4, -1], [2.5, -6, 1]], trees: [[-4.6, -9, 1], [4.6, -8.4, 1]],
    path: [[0, 8], [0, 4], [-0.1, 0], [0.4, -5], [1.6, -11]], drive: [5.6, 11.5],
    pages: [[-0.93, 1.75, 1.2, 0.14], [0.93, 1.4, 1.2, -0.14]], page: 1.74,
    waiting: [[1.6, -1.8], [2.9, -6.2]],
    eye: [[[-0.8, 3.4, 13], [0, 4.0, -2.5]], [[0.3, 2.6, 11.4], [0, 3.8, -2.5]], [[0, 2.5, 11.2], [0, 3.6, -2.5]], [[0, 2.5, 11.6], [0, 4.1, -4]]],
};
/** On a low, wide screen the headline is as wide as ever, so its neighbours move out. */
const spread = (set, k) => ({
    ...set,
    car: [set.car[0] * k, ...set.car.slice(1)],
    ...Object.fromEntries(['people', 'waiting', 'pages'].map((key) => [key, set[key].map(([x, ...rest]) => [x * k, ...rest])])),
});
const SENSOR = [0, 6.5];
const BOX = { [KIND.car]: [4.62, 1.56, 2.0], [KIND.person]: [0.95, 1.86, 0.8] };

const ribbon = (curve, width) => {
    const steps = 110;
    const length = curve.getLength();
    const position = [];
    const lane = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
        const c = curve.getPointAt(i / steps);
        const d = curve.getTangentAt(i / steps);
        for (const side of [-1, 1]) {
            position.push(c.x - d.z * side * width, c.y, c.z + d.x * side * width);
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

/**
 * @param {Object} o
 * @param {{ name: string, lines: string[] }[]} o.pages
 * @param {{ car: string, person: string }} o.names
 * @param {boolean} [o.still] reduced motion: a picture that does not move
 */
export const createStoryCloud = ({ renderer, canvas, coarse, pages, names, still = false }) => {
    const host = canvas.parentElement;
    const tall = host.clientHeight > host.clientWidth; // fixed for the life of the scene
    const set = tall ? TALL : spread(WIDE, clamp(host.clientWidth / host.clientHeight / 1.78, 1, 1.4));
    const scene = new Scene();
    const camera = new PerspectiveCamera(46, 1, 0.1, 90);

    // The car hides what is behind it, as soon as its points have come together.
    const solid = new MeshBasicMaterial({ colorWrite: false });
    const hull = new Mesh(new BoxGeometry(4.1, 0.62, 1.56), solid);
    const cabin = new Mesh(new BoxGeometry(1.9, 0.42, 1.16), solid);
    cabin.position.set(-0.3, 0.52, 0);
    hull.add(cabin);
    hull.renderOrder = cabin.renderOrder = -1;
    scene.add(hull);

    // Pages: a place, the drawing, and the sheet that shows it.
    const m = new Matrix4();
    const q = new Quaternion();
    const v = new Vector3();
    const UP = new Vector3(0, 1, 0);
    const pageHeight = set.page * PAGE_RATIO;
    const sheets = set.pages.map(([x, y, z, turn], i) => {
        const art = drawPage(pages[i % pages.length]);
        const material = new ShaderMaterial({
            vertexShader: PAGE_VERT, fragmentShader: PAGE_FRAG, transparent: true, side: DoubleSide,
            uniforms: {
                uPlain: { value: new CanvasTexture(art.plain) }, uMarked: { value: new CanvasTexture(art.marked) },
                uInk: { value: new Color() }, uAccent: { value: new Color() }, uPaper: { value: new Color() },
                uShow: { value: 0 }, uCrisp: { value: 0 }, uRead: { value: 0 },
            },
        });
        for (const t of [material.uniforms.uPlain.value, material.uniforms.uMarked.value]) t.anisotropy = 4;
        const mesh = new Mesh(new PlaneGeometry(set.page, pageHeight), material);
        mesh.position.set(x, y, z);
        mesh.rotation.y = turn;
        mesh.renderOrder = i < 2 ? 2 : 1;
        scene.add(mesh);
        return { art, material, mesh, late: i * 0.12 };
    });

    // The cloud.
    const few = coarse ? 0.42 : 1;
    const count = (n) => Math.round(n * few);
    const groups = [
        { obj: 0, kind: KIND.ground, list: groundPoints(count(15000), SENSOR) },
        { obj: 0, kind: KIND.city, list: cityPoints(count(13000)) },
        { obj: 0, kind: KIND.tree, paper: true, list: set.trees.flatMap(([x, z, s]) => treePoints(count(2600), x, z, s)) },
        { obj: 1, kind: KIND.car, paper: true, list: carPoints(count(15000)) },
        { obj: 2, kind: KIND.person, paper: true, list: personPoints(count(5200), set.people[0][2]) },
        { obj: 3, kind: KIND.person, paper: true, list: personPoints(count(5200), set.people[1][2]) },
    ];
    const total = groups.reduce((n, g) => n + g.list.length, 0);
    const [aPosition, aPage, aRig, aMeta] = [3, 4, 4, 4].map((size) => new Float32Array(total * size));
    const papers = groups.reduce((n, g) => n + (g.paper ? g.list.length : 0), 0);
    const spots = sheets.map(({ art }) => pagePoints(art, Math.ceil(papers / sheets.length)));
    let n = 0;
    let leaf = 0;
    for (const { obj, kind, paper, list } of groups) {
        for (const it of list) {
            aPosition.set([it.x, it.y, it.z], n * 3);
            aRig.set(it.rig, n * 4);
            const r = Math.sin(n * 78.233 + 3.1) * 43758.5453;
            aMeta.set([obj, kind, it.glow, r - Math.floor(r)], n * 4);
            if (paper) {
                const sheet = leaf % sheets.length;
                const spot = spots[sheet][Math.floor(leaf / sheets.length)];
                sheets[sheet].mesh.updateMatrix();
                v.set(spot.x * set.page, spot.y * pageHeight, 0.01).applyMatrix4(sheets[sheet].mesh.matrix);
                aPage.set([v.x, v.y, v.z, 1 + spot.key], n * 4);
                leaf += 1;
            }
            n += 1;
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(aPosition, 3));
    geometry.setAttribute('page', new BufferAttribute(aPage, 4));
    geometry.setAttribute('rig', new BufferAttribute(aRig, 4));
    geometry.setAttribute('meta', new BufferAttribute(aMeta, 4));
    const places = Array.from({ length: 4 }, () => new Vector4());
    const material = new ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        uniforms: {
            uPlace: { value: places }, uSensor: { value: { x: SENSOR[0], y: SENSOR[1] } },
            uTime: { value: 0 }, uIntro: { value: still ? 1 : 0 }, uScan: { value: 0 }, uClasses: { value: 0 }, uLift: { value: 0 },
            uRead: { value: 0 }, uLand: { value: 0 }, uCrisp: { value: 0 }, uSize: { value: 30 }, uWheel: { value: 0 }, uSweep: { value: 0 },
            uRaw: { value: new Color() }, uInk: { value: new Color() }, uColors: { value: Array.from({ length: 5 }, () => new Color()) },
        },
    });
    const u = material.uniforms;
    const cloud = new Points(geometry, material);
    cloud.frustumCulled = false;
    cloud.renderOrder = 3;
    scene.add(cloud);

    // The path that is taken, and the ones that were considered.
    const curves = [0, -1, 1].map((bend) => new CatmullRomCurve3(set.path.map(([x, z], i) => new Vector3(x + bend * 0.32 * Math.max(0, i - 1) ** 1.7, 0.02, z))));
    const lanes = curves.map((curve, i) => {
        const { geometry: g, length } = ribbon(curve, i ? 0.5 : 1.12);
        const lane = new ShaderMaterial({
            vertexShader: PATH_VERT, fragmentShader: PATH_FRAG, transparent: true, depthWrite: false, side: DoubleSide,
            uniforms: { uDrawn: { value: 0 }, uLength: { value: length }, uTime: u.uTime, uMain: { value: i ? 0 : 1 }, uColor: { value: new Color() } },
        });
        const mesh = new Mesh(g, lane);
        mesh.frustumCulled = false;
        scene.add(mesh);
        return { mesh, material: lane };
    });

    // Box edges are thin bars, not GL lines, which are one pixel on every screen.
    // Each edge is two hairlines that grow from the corners and meet in the
    // middle, and every corner carries a short, stronger bracket.
    const EDGES = [];
    for (let axis = 0; axis < 3; axis++) {
        for (const a of [-1, 1]) for (const b of [-1, 1]) for (const from of [-1, 1]) EDGES.push({ axis, a, b, from });
    }
    const HAIR = 0.011;
    const BRACKET = 0.03;
    const barGeometry = new BoxGeometry(1, 1, 1);
    const cages = [[1, KIND.car, names.car], [2, KIND.person, names.person], [3, KIND.person, names.person]].map(([obj, kind, name], i) => {
        const mesh = new InstancedMesh(barGeometry, new MeshBasicMaterial({ transparent: true, depthWrite: false }), EDGES.length * 2);
        mesh.frustumCulled = false;
        const fill = new Mesh(barGeometry, new MeshBasicMaterial({ transparent: true, depthWrite: false }));
        fill.scale.set(...BOX[kind]);
        mesh.add(fill);
        scene.add(mesh);
        const art = document.createElement('canvas');
        // sizeAttenuation off: labels keep one size in pixels, like the site's own
        const tag = new Sprite(new SpriteMaterial({ map: new CanvasTexture(art), transparent: true, depthTest: false, sizeAttenuation: false }));
        tag.center.set(0.5, 0);
        tag.renderOrder = 4;
        scene.add(tag);
        return { mesh, fill, tag, art, kind, obj, i, name, size: BOX[kind], text: '', typed: -1, closed: -1 };
    });
    const sc = new Vector3();
    /** @param {number} k 0..1: the brackets lock on first, then the edges close */
    const closeCage = (cage, k) => {
        if (k === cage.closed) return;
        cage.closed = k;
        const edge = ease(span([0.35, 1], k));
        q.identity();
        EDGES.forEach(({ axis, a, b, from }, i) => {
            const [x, y, z] = [axis, (axis + 1) % 3, (axis + 2) % 3];
            const put = (slot, len, thick) => {
                const pos = [0, 0, 0];
                const dim = [thick, thick, thick];
                pos[x] = from * (cage.size[x] / 2 - len / 2);
                pos[y] = (a * cage.size[y]) / 2;
                pos[z] = (b * cage.size[z]) / 2;
                dim[x] = Math.max(len, 1e-4);
                cage.mesh.setMatrixAt(slot, m.compose(v.fromArray(pos), q, sc.fromArray(dim)));
            };
            put(i * 2, (cage.size[x] / 2) * edge, HAIR);
            put(i * 2 + 1, Math.min(cage.size[x] * 0.2, 0.3), BRACKET);
        });
        cage.mesh.instanceMatrix.needsUpdate = true;
        cage.mesh.visible = k > 0;
        cage.mesh.scale.setScalar(MathUtils.lerp(1.3, 1, ease(span([0, 0.6], k))));
        cage.mesh.material.opacity = ease(span([0, 0.45], k));
        cage.fill.material.opacity = 0.07 * edge;
    };

    const TAG = { font: '500 11px "IBM Plex Mono", ui-monospace, Menlo, monospace', pad: 8, height: 22, sharp: 3 };
    let tone = null;
    let focal = 1;
    /** The label is typed out: a hairline frame and the first `chars` characters. */
    const writeTag = (cage, chars) => {
        cage.typed = chars;
        if (!tone) return;
        const ctx = cage.art.getContext('2d');
        const w = cage.art.width / TAG.sharp;
        const colour = cage.kind === KIND.car ? tone.accent2 : tone.accent;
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
        cage.tag.scale.set((h * cage.art.width) / cage.art.height, h, 1);
    };
    const buildTag = (cage) => {
        const [x, z] = cage.kind === KIND.car ? set.car : set.people[cage.i - 1];
        cage.text = `${cage.name.toUpperCase()} ${Math.hypot(x - SENSOR[0], z - SENSOR[1]).toFixed(1)} m`;
        const ctx = cage.art.getContext('2d');
        ctx.font = TAG.font;
        const w = Math.ceil(ctx.measureText(cage.text).width) + TAG.pad * 2;
        cage.art.width = w * TAG.sharp;
        cage.art.height = TAG.height * TAG.sharp;
        // the canvas changed size, so the texture has to be uploaded again
        cage.tag.material.map.dispose();
        cage.tag.material.map = new CanvasTexture(cage.art);
        cage.tag.material.map.colorSpace = 'srgb';
        cage.tag.material.needsUpdate = true;
        sizeTag(cage);
        writeTag(cage, cage.typed);
    };

    // Where the visitor points; a finger does not lean the camera.
    const lean = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => {
        if (e.pointerType === 'touch') return;
        lean.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        lean.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (!still) window.addEventListener('pointermove', onMove, { passive: true });

    let p = 0;
    let time = 0;
    let live = still;
    let intro = still ? 1 : 0;
    let rolled = 0;
    let dirty = true;
    let gone = false;
    const eye = new Vector3();
    const target = new Vector3();
    const tip = new Vector3();
    /** Which of the four camera places counts, and how far it has moved on. */
    const STOPS = [0, 0.3, 0.58, 0.9];
    const film = () => {
        let i = 0;
        while (i < 2 && p > STOPS[i + 1]) i += 1;
        const k = ease(span([STOPS[i], STOPS[i + 1]], p));
        const [[a, ta], [b, tb]] = [set.eye[i], set.eye[i + 1]];
        eye.fromArray(a).lerp(v.fromArray(b), k);
        target.fromArray(ta).lerp(v.fromArray(tb), k);
        // Short phones and tablets have less room under the text, so the street sinks a little.
        if (tall) target.y += clamp((camera.aspect - 0.46) * 3, 0, 0.8);
        eye.x += lean.x * 0.5 + Math.sin(time * 0.23) * 0.12;
        eye.y -= lean.y * 0.22 - Math.sin(time * 0.31) * 0.05;
        camera.position.copy(eye);
        camera.lookAt(target);
    };

    const pose = (dt) => {
        time += dt;
        intro = damp(intro, live ? 1 : 0, live ? 2.6 : 7, dt);
        lean.x = damp(lean.x, lean.tx, 3, dt);
        lean.y = damp(lean.y, lean.ty, 3, dt);
        u.uTime.value = time;
        u.uIntro.value = intro;
        u.uSweep.value = time * 0.19;
        const scan = span(BEATS.scan, p);
        u.uScan.value = scan;
        u.uClasses.value = ease(span(BEATS.classes, p));
        const lift = span(BEATS.lift, p);
        const land = span(BEATS.land, p);
        const read = span(BEATS.read, p);
        u.uLift.value = lift;
        u.uLand.value = land;
        u.uRead.value = read;
        // once the sheets show the text itself, the points on it would only blur it
        u.uCrisp.value = 0.92 * ease(clamp(lift * 4 - 3, 0, 1)) * (1 - ease(clamp(land * 5, 0, 1)));

        // The car stands in the street until it has become text; it returns on the path.
        const drive = ease(span(BEATS.drive, p));
        const back = lift >= 1;
        if (back) {
            const at = set.drive[0] + (set.drive[1] - set.drive[0]) * drive + Math.sin(time * 0.5) * 0.12;
            const length = lanes[0].material.uniforms.uLength.value;
            const t = clamp(at / length, 0, 1);
            curves[0].getPointAt(t, v);
            curves[0].getTangentAt(t, tip);
            places[1].set(v.x, Math.sin(time * 9) * 0.004, v.z, Math.atan2(-tip.z, tip.x));
        } else {
            places[1].set(set.car[0], 0, set.car[1], set.car[2]);
        }
        hull.position.set(places[1].x, 0.6, places[1].z);
        hull.rotation.y = places[1].w;
        hull.visible = back ? land > 0.9 : lift < 0.02 && scan > 0.55;
        rolled += dt * (back ? 5 + drive * 6 : 0);
        u.uWheel.value = rolled + drive * 14;
        set.people.forEach(([x, z, way], i) => {
            // They walk up and down a little; at the path they wait.
            const turn = still ? 0 : time * 0.42 + i * 2;
            if (back) places[i + 2].set(set.waiting[i][0], 0.12, set.waiting[i][1], 0);
            else places[i + 2].set(x + way * Math.sin(turn) * 0.45, still ? 0.7 : Math.abs(Math.cos(turn)), z, 0);
        });

        const box = span(BEATS.boxes, p);
        const label = span(BEATS.labels, p);
        const leave = span([BEATS.lift[0] - 0.02, BEATS.lift[0] + 0.05], p);
        const again = span([BEATS.path[0], BEATS.path[1]], p);
        cages.forEach((c) => {
            const place = places[c.obj];
            const shown = back ? (c.kind === KIND.car ? 0 : clamp(again * 1.3 - c.i * 0.12, 0, 1)) : clamp(box * 1.3 - c.i * 0.15, 0, 1) * (1 - ease(leave));
            closeCage(c, shown);
            c.mesh.position.set(place.x, c.size[1] / 2, place.z);
            c.mesh.rotation.y = place.w;
            const t = back ? 0 : clamp(label * 1.3 - c.i * 0.15, 0, 1);
            c.tag.position.set(place.x, c.size[1] + 0.16 + (c.i === 2 ? 0.4 : 0), place.z);
            c.tag.material.opacity = ease(span([0, 0.25], t)) * (1 - ease(leave)) * intro;
            c.tag.visible = c.tag.material.opacity > 0.01;
            const chars = Math.round(c.text.length * span([0.1, 1], t));
            if (chars !== c.typed) writeTag(c, chars);
        });

        sheets.forEach(({ material: sheet, mesh, late }) => {
            const show = ease(clamp(lift * 1.6 - 0.45 - late, 0, 1)) * (1 - ease(clamp(land * 2.2 - late, 0, 1)));
            sheet.uniforms.uShow.value = show * intro;
            sheet.uniforms.uCrisp.value = ease(clamp(lift * 3.2 - 2.1 - late, 0, 1)) * (1 - ease(clamp(land * 5, 0, 1)));
            sheet.uniforms.uRead.value = clamp(read * 1.4 - late, 0, 1);
            mesh.visible = show > 0.002;
            sheet.depthWrite = show > 0.6; // a page in front hides the one behind it
        });
        const path = ease(span(BEATS.path, p));
        lanes.forEach((lane, i) => { lane.material.uniforms.uDrawn.value = i ? clamp(path * 1.8, 0, 1) : path; lane.mesh.visible = path > 0; });
        film();
    };
    pose(0);
    // Labels and pages drawn before the web font arrived are drawn again.
    document.fonts?.load(TAG.font).then(() => {
        if (gone) return;
        if (tone) cages.forEach(buildTag);
        sheets.forEach((s, i) => {
            const art = drawPage(pages[i % pages.length]);
            for (const [key, image] of [['uPlain', art.plain], ['uMarked', art.marked]]) {
                s.material.uniforms[key].value.image = image;
                s.material.uniforms[key].value.needsUpdate = true;
            }
        });
        dirty = true;
    }, () => {});

    return {
        /** @param {number} at scroll progress through the pinned stage, 0..1 */
        progress(at) { p = at; dirty = true; },
        /** @param {boolean} on the stage is on screen and the hero has left it */
        show(on) { live = on || still; },
        theme(c) {
            tone = c;
            u.uRaw.value.set(c.muted);
            u.uInk.value.set(c.ink ?? c.muted);
            [c.dim, c.muted, c.ok, c.accent2, c.accent].forEach((x, i) => u.uColors.value[i].set(x));
            u.uColors.value[2].lerp(new Color(c.muted), 0.4);
            lanes.forEach((l, i) => l.material.uniforms.uColor.value.set(i ? c.muted : c.accent));
            sheets.forEach(({ material: s }) => {
                s.uniforms.uInk.value.set(c.ink ?? c.muted);
                s.uniforms.uAccent.value.set(c.accent);
                s.uniforms.uPaper.value.set(c.bg);
            });
            for (const cage of cages) {
                const colour = cage.kind === KIND.car ? c.accent2 : c.accent;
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
            u.uSize.value = h * renderer.getPixelRatio() * (tall ? 0.026 : 0.027) * (coarse ? 1.25 : 1);
        },
        warm: () => renderer.compileAsync(scene, camera),
        awake: () => (still ? dirty : live || intro > 0.004),
        render(dt) {
            dirty = false;
            pose(dt);
            renderer.render(scene, camera);
        },
        dispose() {
            gone = true;
            window.removeEventListener('pointermove', onMove);
            geometry.dispose();
            material.dispose();
            lanes.forEach(({ mesh, material: l }) => { mesh.geometry.dispose(); l.dispose(); });
            sheets.forEach(({ material: s, mesh }) => {
                s.uniforms.uPlain.value.dispose();
                s.uniforms.uMarked.value.dispose();
                s.dispose();
                mesh.geometry.dispose();
            });
            hull.geometry.dispose();
            cabin.geometry.dispose();
            solid.dispose();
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
