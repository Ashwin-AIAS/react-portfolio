import React, { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { SceneCanvas } from '../../three/SceneCanvas';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery';
import '../../three/scene.css';

const loadCity = () => import('../../three/commitCity').then((m) => m.createCommitCity);

const longDate = (iso, lang) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * The GitHub year as a 3D bar chart, with the flat grid as its fallback.
 *
 * @param {{ date: string, count: number }[]} days oldest first
 * @param {(count: number) => 0|1|2|3|4} level the heat step of a day
 * @param {React.ReactNode} flat the existing grid
 * @param {string} lang language of the dates and month names
 */
export const CommitCity = ({ days, level, flat, t, lang }) => {
    const boxRef = useRef(null);
    const sceneRef = useRef(null);
    const still = usePrefersReducedMotion();
    const seen = useInView(boxRef, { once: true, amount: 0.5 });
    const onStage = useInView(boxRef, { amount: 0.5 });
    const [tip, setTip] = useState(null);
    const [is3D, setIs3D] = useState(true);
    const [can3D, setCan3D] = useState(true);
    const busiest = days.reduce((a, b) => (b.count > a.count ? b : a));

    useEffect(() => {
        if (!seen) return;
        if (still) sceneRef.current?.finish();
        else sceneRef.current?.start();
    }, [seen, still]);

    useEffect(() => { sceneRef.current?.setLang(lang); }, [lang]);

    useEffect(() => {
        document.documentElement.toggleAttribute('data-scene-stage', onStage && is3D);
        return () => document.documentElement.removeAttribute('data-scene-stage');
    }, [onStage, is3D]);

    return (
        <div ref={boxRef}>
            {is3D ? (
                <div className="relative">
                    <SceneCanvas
                        className="h-[320px] md:h-[340px]"
                        load={loadCity}
                        options={{ days, level, lang, onHover: setTip }}
                        onReady={(scene) => {
                            sceneRef.current = scene;
                            if (still) scene?.finish();
                            else if (seen) scene?.start();
                        }}
                        onFail={() => { setCan3D(false); setIs3D(false); }}
                        fallback={flat}
                        label={`${t.github.chartLabel} ${longDate(busiest.date, lang)}: ${busiest.count}.`}
                    />
                    {tip && (
                        <div
                            className="absolute z-10 px-2.5 py-1.5 bg-surface-1 border border-rule font-mono text-xs text-ink whitespace-nowrap pointer-events-none"
                            style={{ left: `${tip.x}%`, top: `${tip.y}%`, transform: 'translate(-50%, -130%)', borderRadius: 'var(--r-sm)' }}
                        >
                            <span className="text-accent">{tip.day.count}</span> {longDate(tip.day.date, lang)}
                        </div>
                    )}
                </div>
            ) : flat}
            {can3D && (
                <button type="button" onClick={() => { setTip(null); setIs3D(!is3D); }} className="label mt-3 underline underline-offset-4 cursor-pointer">
                    {is3D ? t.github.showFlat : t.github.show3D}
                </button>
            )}
        </div>
    );
};
