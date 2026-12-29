/**
 * What the metal of the agent figures mirrors: a dark studio with a few soft
 * boxes. three.js can filter any scene for that, but its general shaders keep
 * the graphics driver busy for a quarter of a second, and the page with it.
 * The studio is only five rectangles, so one small shader works out their
 * blurred light directly, for every roughness.
 *
 * The texture has the layout of three's PMREMGenerator: a cube whose mip levels
 * go from a mirror to a fully rough surface.
 */
import {
    BackSide, BoxGeometry, CubeCamera, HalfFloatType, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh,
    NoBlending, ShaderMaterial, Vector2, Vector3, WebGLCubeRenderTarget,
} from 'three';

const SIZE = 128;
const LAST = Math.log2(SIZE) - 3; // the roughest level has faces of 8 x 8
const ROOM = 0.16;
/** brightness, middle, half width and half height, seen from the figure */
const BOXES = [
    [9, [0, 8, 3], 3.5, 2.5],
    [6, [-8, 2, 4], 1.5, 3.5],
    [6, [8, 2, 4], 1.5, 3.5],
    [1.6, [0, -2, 9], 4.5, 0.75],
    [2.5, [0, 3, -9], 6, 0.5],
];

const vertexShader = /* glsl */`
    varying vec3 vDir;
    void main() {
        vDir = (modelMatrix * vec4(position, 0.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
    }
`;

const fragmentShader = /* glsl */`
    varying vec3 vDir;
    uniform vec3 middle[${BOXES.length}];
    uniform vec2 extent[${BOXES.length}];
    uniform float power[${BOXES.length}];
    uniform float blur;

    // How much of a blurred edge pair covers this angle.
    float cover(float x, float half_) {
        vec2 e = vec2(x + half_, x - half_) / blur;
        vec2 s = 1.0 / (1.0 + exp(-1.7 * e));
        return s.x - s.y;
    }

    void main() {
        vec3 d = normalize(vDir);
        float light = ${ROOM.toFixed(2)};
        for (int i = 0; i < ${BOXES.length}; i++) {
            vec3 n = middle[i];
            vec3 u = normalize(cross(abs(n.y) > 0.8 ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0), n));
            vec3 v = cross(n, u);
            float a = atan(dot(d, u), dot(d, n));
            float b = asin(clamp(dot(d, v), -1.0, 1.0));
            light += power[i] * cover(a, extent[i].x) * cover(b, extent[i].y);
        }
        gl_FragColor = vec4(vec3(light), 1.0);
    }
`;

/** @returns {{ texture: import('three').Texture, warm: () => Promise<void>, dispose: () => void }} */
export const createStudioLight = (renderer) => {
    const target = new WebGLCubeRenderTarget(SIZE, {
        type: HalfFloatType, colorSpace: LinearSRGBColorSpace, minFilter: LinearMipmapLinearFilter,
        generateMipmaps: false, depthBuffer: false,
    });
    for (let lod = 0; lod <= LAST; lod++) target.texture.mipmaps.push({ width: SIZE >> lod, height: SIZE >> lod });
    target.texture.isPMREMTexture = true;

    const material = new ShaderMaterial({
        name: 'StudioLight', vertexShader, fragmentShader,
        uniforms: {
            middle: { value: BOXES.map(([, m]) => new Vector3(...m).normalize()) },
            extent: { value: BOXES.map(([, m, w, h]) => { const far = Math.hypot(...m); return new Vector2(Math.atan(w / far), Math.atan(h / far)); }) },
            power: { value: BOXES.map(([p]) => p) },
            blur: { value: 0.03 },
        },
        side: BackSide, blending: NoBlending, depthTest: false, depthWrite: false,
    });
    const room = new Mesh(new BoxGeometry(5, 5, 5), material);
    const eye = new CubeCamera(1, 10, target);
    let gone = false;

    return {
        texture: target.texture,
        async warm() {
            // The shader for a texture differs from the one for the screen.
            const before = renderer.getRenderTarget();
            renderer.setRenderTarget(target);
            const compiled = renderer.compileAsync(room, eye.children[0]);
            renderer.setRenderTarget(before);
            await compiled;
            if (gone) return;
            for (let lod = 0; lod <= LAST; lod++) {
                const roughness = 1 - Math.sqrt(1 - lod / LAST);
                // A reflection spreads about as wide as the square of the roughness.
                material.uniforms.blur.value = Math.hypot(0.03, 0.62 * roughness * roughness);
                eye.activeMipmapLevel = lod;
                target.viewport.set(0, 0, SIZE >> lod, SIZE >> lod);
                eye.update(renderer, room);
            }
            target.viewport.set(0, 0, SIZE, SIZE);
        },
        dispose() {
            gone = true;
            target.dispose();
            material.dispose();
            room.geometry.dispose();
        },
    };
};
