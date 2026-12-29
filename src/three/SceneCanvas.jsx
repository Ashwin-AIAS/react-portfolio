import React, { useEffect, useRef, useState } from 'react';

/**
 * Mounts one 3D scene when it comes near the viewport and removes it, together
 * with its GPU memory, when it is far away again. three.js itself is only
 * downloaded at that moment. `fallback` shows until the scene has drawn, and
 * stays when WebGL is missing (onFail is called then).
 * `fill` stretches it over its positioned parent instead of taking a height
 * from className.
 *
 * @param {() => Promise<(ctx: object) => object>} load resolves to the scene factory
 */
export const SceneCanvas = ({ load, options, onReady, onFail, fallback = null, paused = false, fill = false, className = '', label }) => {
    const hostRef = useRef(null);
    const canvasRef = useRef(null);
    const mountedRef = useRef(null);
    const latest = useRef(null);
    latest.current = { load, options, onReady, onFail, paused };
    const [near, setNear] = useState(false);
    const [state, setState] = useState('idle'); // idle | ready | failed

    useEffect(() => {
        // The last entry is the current one: a busy page delivers several at once.
        const io = new IntersectionObserver((entries) => setNear(entries.at(-1).isIntersecting), { rootMargin: '60% 0px' });
        io.observe(hostRef.current);
        return () => io.disconnect();
    }, []);

    useEffect(() => {
        if (!near) return undefined;
        let gone = false;
        (async () => {
            try {
                const [{ mountScene, hasWebGL }, create] = await Promise.all([import('./runtime'), latest.current.load()]);
                // React removes the canvas a moment before this effect is cleaned up.
                if (gone || !canvasRef.current) return;
                if (!hasWebGL()) throw new Error('no webgl');
                const mounted = mountScene(canvasRef.current, create, latest.current.options);
                mountedRef.current = mounted;
                mounted.setPaused(latest.current.paused);
                latest.current.onReady?.(mounted.scene);
                if (mounted.ready) await mounted.ready;
                if (gone) return;
                setState('ready');
            } catch {
                if (gone) return;
                setState('failed');
                latest.current.onFail?.();
            }
        })();
        return () => {
            gone = true;
            latest.current.onReady?.(null);
            mountedRef.current?.dispose();
            mountedRef.current = null;
            setState('idle');
        };
    }, [near]);

    useEffect(() => { mountedRef.current?.setPaused(paused); }, [paused]);

    return (
        <div ref={hostRef} className={`${fill ? 'absolute inset-0' : 'relative'} ${className}`}>
            {state !== 'ready' && fallback}
            {near && state !== 'failed' && (
                <canvas
                    ref={canvasRef}
                    role={label ? 'img' : undefined}
                    aria-label={label}
                    aria-hidden={label ? undefined : true}
                    className="absolute inset-0 w-full h-full transition-opacity duration-500"
                    style={{ opacity: state === 'ready' ? 1 : 0, touchAction: 'pan-y' }}
                />
            )}
        </div>
    );
};
