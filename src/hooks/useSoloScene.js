import { useEffect, useRef, useState } from 'react';

/**
 * Lets one project scene play at a time. Of all the scenes on screen it picks
 * the one under the pointer, else the one closest to the middle of the
 * viewport. The others keep showing their last frame.
 */
const players = new Set();
let queued = 0;

const choose = () => {
    queued = 0;
    let best = null;
    let bestAway = Infinity;
    for (const p of players) {
        if (!p.allowed) continue;
        const r = p.el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
        const away = p.hovered ? -1 : Math.abs((r.top + r.bottom) / 2 - window.innerHeight / 2);
        // Side by side cards differ by a fraction of a pixel; keep the first.
        if (away < bestAway - 1) { best = p; bestAway = away; }
    }
    for (const p of players) p.set(p === best);
};
const queue = () => { if (!queued) queued = requestAnimationFrame(choose); };

/**
 * @param {React.RefObject<HTMLElement>} ref the box of the scene
 * @param {boolean} allowed false while something covers the scene
 */
export const useSoloScene = (ref, allowed = true) => {
    const [playing, setPlaying] = useState(false);
    const player = useRef(null);

    useEffect(() => {
        const el = ref.current;
        const me = { el, set: setPlaying, allowed: true, hovered: false };
        const enter = () => { me.hovered = true; queue(); };
        const leave = () => { me.hovered = false; queue(); };
        player.current = me;
        if (!players.size) {
            window.addEventListener('scroll', queue, { passive: true });
            window.addEventListener('resize', queue);
        }
        players.add(me);
        el.addEventListener('pointerenter', enter);
        el.addEventListener('pointerleave', leave);
        queue();
        return () => {
            players.delete(me);
            el.removeEventListener('pointerenter', enter);
            el.removeEventListener('pointerleave', leave);
            if (players.size) return queue();
            window.removeEventListener('scroll', queue);
            window.removeEventListener('resize', queue);
        };
    }, [ref]);

    useEffect(() => {
        player.current.allowed = allowed;
        queue();
    }, [allowed]);

    return playing;
};
