/**
 * Shared runtime for every 3D scene on the site.
 *
 * One small contract: a scene factory gets a renderer, a canvas and options,
 * and returns { render(dt), resize(w, h), theme(colors), dispose() } and,
 * optionally, awake(): false while nothing moves, so no frame is drawn then,
 * and warm(): a promise the first frame waits for, for scenes whose shaders
 * would otherwise freeze the page while they compile.
 * This file owns everything the scenes have in common: the renderer, pixel
 * ratio, size, the frame loop, pausing and cleanup.
 */
import { SRGBColorSpace, WebGLRenderer } from 'three';

const TOKENS = {
    bg: '--bg', surface: '--surface-2', rule: '--rule', ink: '--text', muted: '--text-muted', dim: '--text-dim',
    accent: '--accent', accent2: '--accent-2', ok: '--ok', err: '--err',
    heat0: '--heat-0', heat1: '--heat-1', heat2: '--heat-2', heat3: '--heat-3', heat4: '--heat-4',
};

/** Any CSS colour, flattened onto a background, as [r, g, b] in 0..255. */
const flatten = (ctx, css, under) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = under;
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
};

/** Reads the design tokens. The heat ramp is translucent, so it is flattened. */
export const readTheme = () => {
    const style = getComputedStyle(document.documentElement);
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const under = style.getPropertyValue(TOKENS.surface).trim();
    const out = { light: document.documentElement.classList.contains('theme-light') };
    for (const [key, token] of Object.entries(TOKENS)) {
        out[key] = `rgb(${flatten(ctx, style.getPropertyValue(token).trim() || '#888', under).join(',')})`;
    }
    return out;
};

export const hasWebGL = () => {
    try {
        const gl = document.createElement('canvas').getContext('webgl2');
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
        return Boolean(gl);
    } catch {
        return false;
    }
};

/**
 * @param {HTMLCanvasElement} canvas
 * @param {(ctx: object) => object} createScene
 * @param {object} options passed through to the scene
 */
export const mountScene = (canvas, createScene, options = {}) => {
    const host = canvas.parentElement;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = SRGBColorSpace;
    // Reading the compile log makes the page wait for the GPU driver.
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));

    const scene = createScene({ renderer, canvas, coarse, ...options });
    let raf = 0;
    let last = 0;
    let visible = false;
    let paused = false;
    let gone = false;
    let held = Boolean(scene.warm);
    const draw = (dt) => { if (!held) scene.render(dt); };

    const frame = (now) => {
        raf = requestAnimationFrame(frame);
        // A frame can carry a time stamp from just before the loop started.
        const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
        last = now;
        if (scene.awake?.() !== false) draw(dt);
    };
    const sync = () => {
        const run = visible && !paused && !document.hidden;
        if (run && !raf) {
            last = performance.now();
            raf = requestAnimationFrame(frame);
        } else if (!run && raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
    };

    // Layout size, not getBoundingClientRect: <Section> scales on scroll and
    // that scale must not end up in the drawing buffer.
    const size = () => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        scene.resize(w, h);
        draw(0);
    };
    const paint = () => {
        scene.theme(readTheme());
        draw(0);
    };

    const ro = new ResizeObserver(size);
    ro.observe(host);
    const io = new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; sync(); }, { rootMargin: '10%' });
    io.observe(host);
    // Palette and light mode are classes on <html>.
    const mo = new MutationObserver(paint);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', sync);
    paint();
    size();
    const start = () => { held = false; if (!gone) draw(0); };
    const ready = scene.warm ? scene.warm().then(start, start) : null;

    return {
        scene,
        /** Null when the first frame is already drawn. */
        ready,
        /** For scenes that something else covers, which no observer can see. */
        setPaused(v) { paused = v; sync(); },
        dispose() {
            gone = true;
            held = true;
            cancelAnimationFrame(raf);
            ro.disconnect();
            io.disconnect();
            mo.disconnect();
            document.removeEventListener('visibilitychange', sync);
            scene.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
};
