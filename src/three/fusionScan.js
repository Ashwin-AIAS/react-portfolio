/**
 * Camera and LiDAR fusion: the LiDAR gives every point its position, the
 * camera gives the points it sees their meaning. A camera swings over a scanned
 * street, and only the points inside its view take the colour of their class.
 */
import {
    BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial,
    PerspectiveCamera, Points, Quaternion, Scene, ShaderMaterial, Vector3,
} from 'three';
import { SENSOR, scanStreet } from './lidar';

const SWING = MathUtils.degToRad(25);
const SWING_SECONDS = 7;            // there and back
const ORBIT = MathUtils.degToRad(20); // to each side, 40 degrees in all
const ORBIT_SECONDS = 38;
const REACH = 19;                   // how far the camera sees, metres
const AIM = new Vector3(0, 0.4, -4.6);

const VERT = /* glsl */ `
  attribute float cls;
  uniform mat4 uCamera;
  uniform float uSize, uReach;
  uniform vec3 uRaw, uColors[5];
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    int k = int(cls + 0.5);
    vec3 own = k == 0 ? uColors[0] : k == 1 ? uColors[1] : k == 2 ? uColors[2] : k == 3 ? uColors[3] : uColors[4];
    // the same test a fusion pipeline does: project the point into the image
    vec4 c = uCamera * vec4(position, 1.0);
    float seen = step(0.0, c.w) * step(c.w, uReach) * step(abs(c.x), c.w) * step(abs(c.y), c.w);
    vColor = mix(uRaw, own, seen);
    vAlpha = mix(0.5, k == 0 ? 0.75 : 1.0, seen);
    gl_PointSize = uSize * (k >= 3 ? 1.35 : 1.0) * mix(1.0, 1.25, seen) / -mv.z;
  }`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.32, d));
    #include <colorspace_fragment>
  }`;

export const createFusionScan = ({ renderer, still = false }) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(34, 1, 0.1, 120);
    const data = scanStreet({ beams: 40, steps: 320 });

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.position, 3));
    geometry.setAttribute('cls', new BufferAttribute(data.cls, 1));
    const material = new ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        uniforms: {
            uCamera: { value: new Matrix4() }, uSize: { value: 30 }, uReach: { value: REACH },
            uRaw: { value: new Color() }, uColors: { value: Array.from({ length: 5 }, () => new Color()) },
        },
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);

    // The camera on the car. Its view is drawn as thin bars, not GL lines,
    // which are one pixel on every screen.
    const eye = new PerspectiveCamera(30, 1.6, 0.1, REACH);
    eye.position.fromArray(SENSOR);
    const rig = new Group();
    rig.position.copy(eye.position);
    scene.add(rig);
    const bar = new BoxGeometry(1, 1, 1);
    const barMaterial = new MeshBasicMaterial();
    const tall = Math.tan(MathUtils.degToRad(eye.fov / 2));
    const wide = tall * eye.aspect;
    const frame = (z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3(x * wide * z, y * tall * z, -z));
    const near = frame(1.3);
    const far = frame(REACH);
    const start = new Vector3();
    const edges = [0, 1, 2, 3].flatMap((i) => [
        [start, far[i], 0.035], [far[i], far[(i + 1) % 4], 0.05], [near[i], near[(i + 1) % 4], 0.035],
    ]);
    const bars = new InstancedMesh(bar, barMaterial, edges.length + 1);
    bars.frustumCulled = false;
    const m = new Matrix4();
    const q = new Quaternion();
    const X = new Vector3(1, 0, 0);
    edges.forEach(([a, b, thick], i) => {
        const way = b.clone().sub(a);
        const length = way.length();
        q.setFromUnitVectors(X, way.normalize());
        bars.setMatrixAt(i, m.compose(a.clone().lerp(b, 0.5), q, new Vector3(length, thick, thick)));
    });
    bars.setMatrixAt(edges.length, m.compose(new Vector3(0, 0, 0.12), q.identity(), new Vector3(0.42, 0.3, 0.42)));
    rig.add(bars);

    let clock = 0;
    let dirty = true;
    let dist = 20;
    const pose = () => {
        const yaw = still ? MathUtils.degToRad(23) : Math.sin((clock / SWING_SECONDS) * Math.PI * 2) * SWING;
        rig.rotation.y = yaw;
        eye.rotation.y = yaw;
        eye.updateMatrixWorld();
        material.uniforms.uCamera.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
        const turn = MathUtils.degToRad(16) + (still ? 0 : Math.sin((clock / ORBIT_SECONDS) * Math.PI * 2) * ORBIT);
        const pitch = MathUtils.degToRad(27);
        camera.position.set(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch))
            .multiplyScalar(dist).add(AIM);
        camera.lookAt(AIM);
    };

    return {
        theme(c) {
            const u = material.uniforms;
            u.uRaw.value.set(c.dim);
            [c.muted, c.ink, c.ok, c.accent2, c.accent].forEach((x, i) => u.uColors.value[i].set(x));
            u.uColors.value[1].lerp(new Color(c.muted), 0.5);
            u.uColors.value[2].lerp(new Color(c.muted), 0.35);
            barMaterial.color.set(c.accent);
            dirty = true;
        },
        resize(w, h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            // The street is about 20 m wide where the camera looks.
            dist = Math.max(17.5, 10 / (Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
            material.uniforms.uSize.value = h * renderer.getPixelRatio() * 0.16;
            dirty = true;
        },
        awake: () => dirty || !still,
        render(dt) {
            clock += dt;
            pose();
            dirty = false;
            renderer.render(scene, camera);
        },
        dispose() {
            geometry.dispose();
            material.dispose();
            bar.dispose();
            barMaterial.dispose();
            bars.dispose();
        },
    };
};
