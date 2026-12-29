/**
 * The workshop of the agent figures: worn metal, glowing parts, and armour that
 * can come apart. Every plate knows its own middle, so that one number, `build`,
 * takes a whole figure from flying plates (1) to a finished figure (0).
 */
import {
    AdditiveBlending, BufferAttribute, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
    NormalBlending, Quaternion, SphereGeometry, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { merge, mirror, plate, pts } from './plates';

let haloTexture = null;
const halo = () => {
    if (haloTexture) return haloTexture;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.38)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    haloTexture = new CanvasTexture(c);
    return haloTexture;
};
export const freeHalo = () => { haloTexture?.dispose(); haloTexture = null; };

export const NOISE = /* glsl */`
  float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

// aFly: a random number, how late the plate settles (0 first), how far it flies
const FLY = /* glsl */`
  attribute vec3 aMid;
  attribute vec3 aFly;
  attribute float aEdge;
  uniform float uBuild;
  varying vec3 vPlace;
  varying float vEdge;
  varying float vAway;
  varying float vSolid;
  float away() {
    float t = clamp(uBuild * 1.7 - (1.0 - aFly.y) * 0.7, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t) * step(0.001, uBuild);
  }
  mat3 spin(float a, vec3 k) {
    k = normalize(k);
    float s = sin(a), c = cos(a), o = 1.0 - c;
    return mat3(o * k.x * k.x + c, o * k.x * k.y + k.z * s, o * k.z * k.x - k.y * s,
      o * k.x * k.y - k.z * s, o * k.y * k.y + c, o * k.y * k.z + k.x * s,
      o * k.z * k.x + k.y * s, o * k.y * k.z - k.x * s, o * k.z * k.z + c);
  }
  mat3 tumble(float t) { return spin(t * (2.0 + 3.5 * aFly.x) * aFly.z, vec3(aFly.x - 0.5, 0.8, fract(aFly.x * 7.3) - 0.5)); }`;
const FLY_POSITION = /* glsl */`
  float gone = away();
  vPlace = transformed;
  vEdge = aEdge;
  vAway = gone;
  vSolid = 1.0 - aFly.z;
  vec3 from = aMid - vec3(49.0, -70.0, -14.0);
  vec3 route = normalize(from + vec3(0.001)) * (34.0 + 46.0 * aFly.x) + vec3(-from.y, from.x, 0.0) * 0.55 * gone;
  transformed = aMid + tumble(gone) * (transformed - aMid) * (1.0 - gone * gone * aFly.z) + route * gone * aFly.z;`;

const hash = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Collects geometry per material, so that a figure is a handful of draw calls. */
export const createKit = ({ colors, light, onLoad }) => {
    const materials = [];
    const keep = (m) => { materials.push(m); return m; };
    const batches = new Map();
    const group = new Group();
    const uniforms = { uBuild: { value: 0 }, uPower: { value: 1 }, uTime: { value: 0 }, uHot: { value: new Color(colors[0]) } };
    const casters = [];
    let count = 0;

    /** A part that turns or grows around its own middle, inside `parent`. */
    const part = (x, y, z, parent) => {
        const pivot = new Group();
        pivot.position.set(x, -y, z);
        const inner = new Group();
        inner.position.set(-x, y, -z);
        pivot.add(inner);
        parent.add(pivot);
        return { pivot, inner };
    };
    const neck = part(49, 86, -6, group);
    const body = part(49, 160, -8, group);
    body.inner.position.z -= 10; // the chest stands behind the chin
    body.inner.position.y += 8;

    const kit = {
        group, uniforms, light, colors, onLoad,
        neck: neck.pivot, torso: body.pivot,
        /** Heads differ in height, so the chest can come up to the chin. */
        raise(by) { body.inner.position.y += by; },
        head: neck.inner, body: body.inner,
        keep, casters,
        /** Painted metal; `wear` shows bare metal on the edges and in scratches. */
        metal(color, { wear = 0.75, ...o } = {}) {
            const m = keep(new MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.34, ...o }));
            const uWear = { value: wear };
            m.customProgramCacheKey = () => 'agent-metal';
            m.onBeforeCompile = (s) => {
                Object.assign(s.uniforms, uniforms, { uWear });
                s.vertexShader = s.vertexShader
                    .replace('#include <common>', `#include <common>\n${FLY}`)
                    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = tumble(away()) * objectNormal;')
                    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${FLY_POSITION}`);
                s.fragmentShader = s.fragmentShader
                    .replace('#include <common>', `#include <common>
  uniform float uWear;
  uniform vec3 uHot;
  varying vec3 vPlace;
  varying float vEdge;
  varying float vAway;
  varying float vSolid;${NOISE}`)
                    .replace('#include <color_fragment>', `#include <color_fragment>
  // The bodies under the plates do not fly, they burn away.
  float ash = noise3(vPlace * 0.19) * 0.7 + noise3(vPlace * 0.6) * 0.3;
  float burn = vSolid * vAway * 1.05;
  if (burn > 0.001 && ash < burn) discard;
  float ember = vSolid * step(0.001, burn) * smoothstep(0.1, 0.0, ash - burn);
  float grain = (noise3(vPlace * 0.13) * 0.6 + noise3(vPlace * 0.37 + 9.0) * 0.4);
  float fine = (noise3(vPlace * 0.9) * 0.5 + noise3(vPlace * 2.3 + 4.0) * 0.5);
  float scratch = smoothstep(0.9, 0.99, noise3(vec3(vPlace.x * 0.35 + vPlace.y * 1.9, vPlace.y * 0.22 - vPlace.x * 1.4, vPlace.z * 0.4)));
  float bare = clamp(vEdge * smoothstep(0.12, 0.6, fine * 0.7 + grain * 0.5) + scratch * 0.45, 0.0, 1.0) * uWear;
  diffuseColor.rgb *= 0.74 + 0.46 * grain;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.72) + diffuseColor.rgb * 0.35, bare * 0.62);`)
                    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + (fine - 0.5) * 0.07 + (grain - 0.5) * 0.2 - bare * 0.06, 0.08, 1.0);`)
                    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uHot * (vAway * (0.35 + vEdge) * (1.0 - vSolid) + ember * 3.5);`);
            };
            return m;
        },
        /** Eyes and lamps. They come on last, with uPower. */
        glow(color, o = {}) {
            const m = keep(new MeshBasicMaterial({ color, ...o }));
            m.customProgramCacheKey = () => 'agent-glow';
            m.onBeforeCompile = (s) => {
                Object.assign(s.uniforms, uniforms);
                s.vertexShader = s.vertexShader
                    .replace('#include <common>', `#include <common>\n${FLY}`)
                    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${FLY_POSITION}`);
                s.fragmentShader = s.fragmentShader
                    .replace('#include <common>', '#include <common>\n  uniform float uPower;')
                    .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= 0.08 + 0.92 * uPower;');
            };
            return m;
        },
        /** @param {Object} [o] @param {number} [o.fly] 1 for plates that fly off, 0 for a body that burns away */
        add(material, source, parent = neck.inner, { fly = 1 } = {}) {
            const geometry = source.index ? source.toNonIndexed() : source;
            geometry.computeBoundingBox();
            const mid = geometry.boundingBox.getCenter(new Vector3());
            const n = geometry.attributes.position.count;
            const aMid = new Float32Array(n * 3);
            const aFly = new Float32Array(n * 3);
            const seed = hash(count += 1);
            const late = Math.min(1, Math.max(0, (mid.y + 150) / 145)); // the chest first, the crown last
            for (let i = 0; i < n; i++) {
                aMid.set([mid.x, mid.y, mid.z], i * 3);
                aFly.set([seed, late, fly], i * 3);
            }
            geometry.setAttribute('aMid', new BufferAttribute(aMid, 3));
            geometry.setAttribute('aFly', new BufferAttribute(aFly, 3));
            if (!geometry.attributes.aEdge) geometry.setAttribute('aEdge', new BufferAttribute(new Float32Array(n), 1));
            const key = `${material.uuid}/${parent.uuid}`;
            if (!batches.has(key)) batches.set(key, { material, parent, list: [] });
            batches.get(key).list.push(geometry);
        },
        halo(color, x, y, z, size, opacity = 0.9, parent = neck.inner) {
            const sprite = new Sprite(keep(new SpriteMaterial({
                map: halo(), color, transparent: true, opacity: light ? opacity * 0.5 : opacity, depthWrite: false,
                blending: light ? NormalBlending : AdditiveBlending,
            })));
            sprite.position.set(x, -y, z);
            sprite.userData = { size: size * 2.1, opacity: sprite.material.opacity };
            parent.add(sprite);
            return sprite;
        },
        part: (x, y, z, parent = neck.inner) => part(x, y, z, parent),
        /** Plates on one curved surface: `one`, or `both` with a mirrored twin. */
        on(surface, parent = neck.inner) {
            const cx = surface.centre[0];
            const list = (p) => (typeof p === 'string' ? pts(p) : p);
            return {
                one: (material, p, o, to = parent) => kit.add(material, plate(surface, list(p), o), to),
                both: (material, p, o, to = parent) => {
                    kit.add(material, plate(surface, list(p), o), to);
                    kit.add(material, plate(surface, mirror(list(p), cx), o), to);
                },
                /** Small round heads of bolts, on both sides. */
                bolts: (material, p, r, lift, to = parent) => list(p).forEach(([x, y]) => {
                    for (const at of [x, 2 * cx - x]) kit.add(material, disc(at, y, surface.surface(at, y) + lift, r, 0.9, 10), to);
                }),
            };
        },
        build() {
            for (const { material, parent, list } of batches.values()) {
                const mesh = new Mesh(merge(list), material);
                mesh.frustumCulled = false; // flying plates leave the box they were built in
                if (material.isMeshStandardMaterial) { mesh.castShadow = mesh.receiveShadow = true; casters.push(mesh); }
                parent.add(mesh);
            }
            batches.clear();
        },
        dispose() {
            group.traverse((o) => { if (o.isMesh || o.isPoints) o.geometry.dispose(); });
            materials.forEach((m) => { if (m.map && m.map !== haloTexture) m.map.dispose(); m.dispose(); });
        },
    };
    return kit;
};

/** A thin bar between two points, as an outline for `plate`. */
export const bar = (x0, y0, x1, y1, w) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    const [nx, ny] = [(-(y1 - y0) / l) * (w / 2), ((x1 - x0) / l) * (w / 2)];
    return [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]];
};
export const disc = (x, y, z, r, h, segments = 28) => {
    const g = new CylinderGeometry(r * 0.92, r, h, segments);
    g.rotateX(Math.PI / 2);
    g.translate(x, -y, z);
    return g;
};
const UP = new Vector3(0, 1, 0);
/** A rod or cable from one point to another. */
export const rod = ([x0, y0, z0], [x1, y1, z1], r, r1 = r, segments = 14) => {
    const d = new Vector3(x1 - x0, -(y1 - y0), z1 - z0);
    const g = new CylinderGeometry(r1, r, d.length(), segments);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, d.normalize()));
    g.translate((x0 + x1) / 2, -(y0 + y1) / 2, (z0 + z1) / 2);
    return g;
};
/** A band of a shoulder ball, `from` and `to` in 0 (top) .. 1 (bottom). */
export const shell = (x, y, z, [rx, ry, rz], from, to, tilt = 0) => new SphereGeometry(1, 36, 12, 0, Math.PI * 2, from * Math.PI, (to - from) * Math.PI)
    .scale(rx, ry, rz).rotateZ(tilt).translate(x, -y, z);

/**
 * @param {Object} o
 * @param {(level: number) => void} [o.talk]
 * @param {(time: number, energy: number, act: number) => void} [o.move] `act` is 0..1, the move only this agent has
 * @param {number} [o.reach] how far the figure may turn, 1 is all the way
 * @param {number} [o.size] @param {number} [o.sink] smaller and lower, for tall ears
 */
export const figure = (kit, { talk = () => {}, move = () => {}, sprites = [], reach = 1, size = 1, sink = 0 }) => {
    kit.build();
    let level = 0;
    const { uBuild, uPower, uTime } = kit.uniforms;
    return {
        group: kit.group,
        reach, size, sink,
        /** @param {number} build 0 finished .. 1 in pieces @param {number} power 0..1 of the lamps */
        set(build, power) {
            uBuild.value = build;
            uPower.value = power;
            // The shadow does not know that the plates are flying.
            kit.casters.forEach((m) => { m.castShadow = build < 0.02; });
        },
        /** The head turns further than the shoulders, as with people. */
        look(yaw, pitch, roll, breath) {
            kit.torso.rotation.set(0, yaw * 0.42, roll * 0.3);
            kit.torso.scale.setScalar(1 + breath * 0.006);
            kit.neck.rotation.set(pitch, yaw, roll);
            kit.neck.position.y = -86 + breath * 0.7;
        },
        talk(v) { level = v; talk(v); },
        move(time, energy, act) {
            uTime.value = time;
            const flare = energy * (0.5 + 0.5 * Math.sin(time * 5)) * 0.12 + level * 0.5 + act * 0.45;
            sprites.forEach((s) => {
                s.scale.setScalar(s.userData.size * (1 + flare) * (0.4 + 0.6 * uPower.value));
                s.material.opacity = s.userData.opacity * Math.min(1, 0.75 + level * 0.25) * uPower.value;
            });
            move(time, energy, act);
        },
        dispose: kit.dispose,
    };
};
