/**
 * GitHub activity as a 3D bar chart: one bar per day, 53 weeks by 7 days.
 * One InstancedMesh, so the whole year is a single draw call.
 */
import {
    AmbientLight, BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, InstancedMesh, MathUtils, Matrix4, Mesh,
    MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Vector2, Vector3,
} from 'three';

const CELL = 1;
const BAR = 0.78;
const FLAT = 0.12;             // a day without commits is still a tile
const GROW_SECONDS = 0.7;      // one bar
const SWEEP_SECONDS = 1.3;     // first week to last week
const MAX_YAW = MathUtils.degToRad(28);
const SPOTS = 7;               // camera positions worked out per side of the drag

/** Square root scale: busy days stand out without flattening the quiet ones. */
export const barHeight = (count, max) => (count ? FLAT + 5.2 * Math.sqrt(count / Math.max(max, 1)) : FLAT);

const easeOut = (t) => 1 - (1 - t) ** 3;

export const createCommitCity = ({ renderer, canvas, days, level, lang = 'en', onHover }) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(26, 1, 1, 400);
    const root = new Group();
    scene.add(root);

    const ambient = new AmbientLight(0xffffff, 1.5);
    const sun = new DirectionalLight(0xffffff, 2.6);
    sun.position.set(-14, 26, 18);
    scene.add(ambient, sun);

    // The first day may not be a Sunday. Weekday decides the row.
    const first = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
    const weeks = Math.ceil((days.length + first) / 7);
    const max = Math.max(...days.map((d) => d.count));
    const cells = days.map((d, i) => {
        const slot = i + first;
        const week = Math.floor(slot / 7);
        return {
            x: (week - (weeks - 1) / 2) * CELL,
            z: ((slot % 7) - 3) * CELL,
            h: barHeight(d.count, max),
            delay: (week / weeks) * SWEEP_SECONDS + (slot % 7) * 0.03,
        };
    });

    const geometry = new BoxGeometry(BAR, 1, BAR);
    geometry.translate(0, 0.5, 0);
    const material = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
    const bars = new InstancedMesh(geometry, material, days.length);
    bars.frustumCulled = false;
    root.add(bars);

    const plate = new Mesh(new PlaneGeometry(weeks * CELL + 2, 7 * CELL + 2), new MeshBasicMaterial());
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = -0.02;
    root.add(plate);

    // Month names lie on the ground in front of the bars, one strip for the year.
    const strip = document.createElement('canvas');
    strip.width = 2048;
    strip.height = 80;
    const monthsMaterial = new MeshBasicMaterial({ transparent: true, depthWrite: false });
    const months = new Mesh(new PlaneGeometry(weeks * CELL, (weeks * CELL * strip.height) / strip.width), monthsMaterial);
    months.rotation.x = -Math.PI / 2;
    months.position.set(0, 0.01, 5.1);
    root.add(months);
    let tone = '';
    const writeMonths = () => {
        const ctx = strip.getContext('2d');
        ctx.clearRect(0, 0, strip.width, strip.height);
        ctx.font = '500 46px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = tone;
        ctx.textBaseline = 'middle';
        let lastX = -999;
        days.forEach((d, i) => {
            if (!d.date.endsWith('-01')) return;
            const px = (Math.floor((i + first) / 7) / weeks) * strip.width;
            if (px - lastX < 110 || px > strip.width - 90) return;
            lastX = px;
            ctx.fillText(new Date(`${d.date}T00:00:00Z`).toLocaleString(lang, { month: 'short', timeZone: 'UTC' }), px, 40);
        });
        monthsMaterial.map?.dispose();
        monthsMaterial.map = new CanvasTexture(strip);
        monthsMaterial.map.colorSpace = 'srgb';
        monthsMaterial.map.anisotropy = 8;
        monthsMaterial.needsUpdate = true;
    };

    const m = new Matrix4();
    const color = new Color();
    let ramp = [];
    let highlight = new Color();
    let hovered = -1;
    let clock = 0;
    let grown = false;
    let started = false;
    let dirty = true;
    let pitch = 0;
    let spots = null; // camera pan, drop and distance at evenly spaced angles, see resize

    const pose = (t) => {
        cells.forEach((c, i) => {
            const k = easeOut(MathUtils.clamp((t - c.delay) / GROW_SECONDS, 0, 1));
            m.makeScale(1, Math.max(FLAT, c.h * k), 1).setPosition(c.x, 0, c.z);
            bars.setMatrixAt(i, m);
        });
        bars.instanceMatrix.needsUpdate = true;
    };
    const paint = () => {
        days.forEach((d, i) => bars.setColorAt(i, color.copy(i === hovered ? highlight : ramp[level(d.count)])));
        bars.instanceColor.needsUpdate = true;
        dirty = true;
    };

    // Drag turns the chart, letting go returns it slowly to the resting angle.
    let rest = MathUtils.degToRad(-13);
    let yaw = rest;
    let target = rest;
    let dragFrom = null;
    const pointer = new Vector2();
    const ray = new Raycaster();
    const top = new Vector3();

    const clearHover = () => {
        if (hovered < 0) return;
        hovered = -1;
        paint();
        onHover?.(null);
    };
    const pick = (e) => {
        const r = canvas.getBoundingClientRect();
        pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        const hit = ray.intersectObject(bars)[0]?.instanceId ?? -1;
        if (hit === hovered) return;
        hovered = hit;
        paint();
        if (hit < 0) return onHover?.(null);
        top.set(cells[hit].x, cells[hit].h, cells[hit].z).applyMatrix4(root.matrixWorld).project(camera);
        onHover?.({ day: days[hit], x: (top.x * 0.5 + 0.5) * 100, y: (-top.y * 0.5 + 0.5) * 100 });
    };
    const down = (e) => {
        dragFrom = { x: e.clientX, yaw: target };
        clearHover();
        if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
        if (dragFrom) target = MathUtils.clamp(dragFrom.yaw + (e.clientX - dragFrom.x) * 0.005, rest - MAX_YAW, rest + MAX_YAW);
        else pick(e);
    };
    const up = () => { dragFrom = null; };
    const leave = () => { up(); clearHover(); };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', leave);
    canvas.addEventListener('pointerleave', leave);

    return {
        /** Called once the chart has really been scrolled into view. */
        start() { started = true; dirty = true; },
        /** Jump to the finished chart, for visitors who asked for less motion. */
        finish() { started = true; dirty = true; clock = 99; },
        setLang(next) {
            if (next === lang) return;
            lang = next;
            writeMonths();
            dirty = true;
        },
        theme(c) {
            ramp = [c.heat0, c.heat1, c.heat2, c.heat3, c.heat4].map((x) => new Color(x));
            highlight = new Color(c.ink);
            plate.material.color.set(c.surface);
            tone = c.muted;
            writeMonths();
            ambient.intensity = c.light ? 2.1 : 1.5;
            sun.intensity = c.light ? 1.9 : 2.6;
            paint();
        },
        resize(w, h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            // Step back until the whole year fits at the resting angle, and
            // pan so that it sits in the middle in spite of the perspective.
            pitch = MathUtils.degToRad(w < 640 ? 34 : 30);
            const half = Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
            // On a phone the year runs into the depth, which keeps the bars big.
            rest = MathUtils.degToRad(w < 640 ? -62 : -13);
            yaw = target = rest;
            dirty = true;
            const fit = (angle, from, floor) => {
                root.rotation.y = angle;
                root.updateMatrixWorld();
                const ends = [-1, 1].flatMap((sx) => [[-4, 0], [-4, 3], [5.8, 0]].map(([z, y]) => (
                    new Vector3(sx * (weeks * CELL * 0.5 + 0.4), y, z).applyMatrix4(root.matrixWorld)
                )));
                let pan = 0;
                let drop = 0; // lowers the camera, which uses the room above the bars
                let dist = from;
                for (; dist < 400; dist += 1) {
                    camera.position.set(pan, Math.sin(pitch) * dist - drop, Math.cos(pitch) * dist);
                    camera.lookAt(pan, 1.1 - drop, 0);
                    camera.updateMatrixWorld();
                    const seen = ends.map((v) => v.clone().project(camera));
                    const lo = Math.min(...seen.map((v) => v.x));
                    const hi = Math.max(...seen.map((v) => v.x));
                    const low = Math.min(...seen.map((v) => v.y));
                    const high = Math.max(...seen.map((v) => v.y));
                    if (hi - lo < 1.94 && Math.abs(hi + lo) < 0.06 && low > floor && (!drop || high < 0.9)) break;
                    if (low < floor || (drop && high > 0.9)) drop -= ((high + low) / 2) * (half / camera.aspect) * dist * 0.7;
                    pan += ((hi + lo) / 2) * half * dist * 0.5;
                }
                return { pan, drop, dist };
            };
            // A turned chart can be wider or reach lower than the resting one,
            // so fit it at angles across the whole drag range as well.
            // Those only ever step back from the resting distance.
            const atRest = fit(rest, 12, -Infinity);
            spots = Array.from({ length: 2 * SPOTS + 1 }, (_, i) => (
                i === SPOTS ? atRest : fit(rest + ((i - SPOTS) / SPOTS) * MAX_YAW, atRest.dist, -0.97)
            ));
            root.rotation.y = rest;
            root.updateMatrixWorld();
        },
        awake: () => dirty || Boolean(dragFrom) || (started && !grown)
            || Math.abs(target - yaw) > 1e-4 || Math.abs(rest - target) > 1e-4,
        render(dt) {
            if (!spots) return;
            if (started && !grown) {
                clock += dt;
                grown = clock > SWEEP_SECONDS + GROW_SECONDS + 0.3;
                pose(grown ? 99 : clock);
            } else if (!started) {
                pose(0);
            }
            if (!dragFrom) target += (rest - target) * Math.min(dt * 0.6, 1);
            yaw += (target - yaw) * Math.min(dt * 8, 1);
            root.rotation.y = yaw;
            const at = MathUtils.clamp(((yaw - rest) / MAX_YAW + 1) * SPOTS, 0, 2 * SPOTS);
            const a = spots[Math.floor(at)];
            const b = spots[Math.ceil(at)];
            const x = MathUtils.lerp(a.pan, b.pan, at % 1);
            const dist = MathUtils.lerp(a.dist, b.dist, at % 1);
            const drop = MathUtils.lerp(a.drop, b.drop, at % 1);
            camera.position.set(x, Math.sin(pitch) * dist - drop, Math.cos(pitch) * dist);
            camera.lookAt(x, 1.1 - drop, 0);
            dirty = false;
            renderer.render(scene, camera);
        },
        dispose() {
            canvas.removeEventListener('pointerdown', down);
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', up);
            canvas.removeEventListener('pointercancel', leave);
            canvas.removeEventListener('pointerleave', leave);
            geometry.dispose();
            material.dispose();
            plate.geometry.dispose();
            plate.material.dispose();
            months.geometry.dispose();
            monthsMaterial.map?.dispose();
            monthsMaterial.dispose();
            bars.dispose();
        },
    };
};
