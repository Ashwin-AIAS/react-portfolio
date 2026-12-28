import React, { useEffect, useRef } from 'react';
import { motion, useInView, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery';
import { SceneCanvas } from '../../three/SceneCanvas';
import '../../three/scene.css';

const loadStreet = () => import('../../three/streetScan').then((m) => m.createStreetScan);

// Sits between the street and the copy. Darkest (well, most --bg) under the
// headline, clear by the edges, so the points read around the words and never
// through them — in either theme, since it is the page's own background.
const MASK = {
    background:
        'radial-gradient(ellipse 60% 45% at 50% 50%, color-mix(in srgb, var(--bg) 60%, transparent) 0%, color-mix(in srgb, var(--bg) 30%, transparent) 50%, transparent 85%)',
};

/** When each accent word lights, in scroll progress. The first one lights as
 *  the boxes in the street close, the others follow at an even pace. */
const LIGHTS = [[0.49, 0.52], [0.58, 0.61], [0.67, 0.7]];

/** Cuts the statement into plain strings and { word, tail, n } for the lit
 *  words. `tail` is the punctuation that must not wrap away from its word. */
const splitStatement = (statement, accents) => {
    const parts = [];
    let rest = statement;
    accents.forEach((word, n) => {
        const i = rest.indexOf(word);
        if (i < 0) return;
        const after = rest.slice(i + word.length);
        const tail = after.match(/^[.,!?]*/)[0];
        parts.push(rest.slice(0, i), { word, tail, n });
        rest = after.slice(tail.length);
    });
    return [...parts, rest];
};

/** Colour isn't animated: an accent copy fades in over the ink one, so the
 *  change stays on opacity like everything else on the stage. */
const AccentWord = ({ word, tail, progress, range }) => {
    const lit = useTransform(progress, range, [0, 1]);
    const ink = useTransform(lit, (v) => 1 - v);
    return (
        <span className="whitespace-nowrap">
            <span className="relative inline-block">
                <motion.span className="inline-block" style={{ opacity: ink, willChange: 'opacity' }}>
                    {word}
                </motion.span>
                <motion.span
                    aria-hidden="true"
                    className="absolute inset-0 text-accent"
                    style={{ opacity: lit, willChange: 'opacity' }}
                >
                    {word}
                </motion.span>
            </span>
            {tail}
        </span>
    );
};

/**
 * @param {Object} props
 * @param {import('framer-motion').MotionValue<number>} [props.progress]
 *   0..1 scroll through the stage; omitted means every word is already lit.
 */
const Headline = ({ t, progress }) => {
    const done = useMotionValue(1);
    return (
        <>
            {/* Capped at 7xl and ~8.2em so it stays clear of the boxes and the guide's
                caption card on a 1366px screen. */}
            <p className="font-display text-5xl md:text-7xl font-bold tracking-tighter text-ink leading-[0.95] max-w-[8.2em] mx-auto [text-wrap:balance]">
                {splitStatement(t.hero.statement, t.hero.statementAccents).map((part) =>
                    typeof part === 'string' ? part : (
                        <AccentWord key={part.word} word={part.word} tail={part.tail} progress={progress ?? done} range={LIGHTS[part.n]} />
                    ))}
            </p>
            <p className="mt-6 text-base md:text-lg text-ink-muted font-light leading-relaxed max-w-xl mx-auto [text-wrap:balance]">
                {t.hero.statementSub}
            </p>
        </>
    );
};

/** While the stage is pinned the floating guide steps aside. */
const markStageActive = (on) => document.documentElement.toggleAttribute('data-statement-stage', on);

/**
 * A tall runway with a one-viewport stage pinned inside it. Scroll progress p
 * through the runway is the only clock: the headline holds still in the middle
 * while a street is scanned, classified and boxed behind it. The beats are in
 * BEATS (src/three/streetScan.js); the boxes close as the first accent word lights.
 */
const PinnedStatement = ({ t }) => {
    const runwayRef = useRef(null);
    const sceneRef = useRef(null);
    const activeRef = useRef(false);
    const { scrollYProgress: p } = useScroll({ target: runwayRef, offset: ['start start', 'end end'] });

    useMotionValueEvent(p, 'change', (v) => {
        sceneRef.current?.progress(v);
        const active = v > 0 && v < 1;
        if (active === activeRef.current) return;
        activeRef.current = active;
        markStageActive(active);
    });
    useEffect(() => () => markStageActive(false), []);

    return (
        <section ref={runwayRef} className="relative h-[160vh] md:h-[250vh]">
            <div className="sticky top-0 h-screen overflow-hidden flex items-center justify-center px-6">
                <SceneCanvas
                    fill
                    load={loadStreet}
                    onReady={(scene) => {
                        sceneRef.current = scene;
                        scene?.progress(p.get());
                    }}
                />
                <div className="absolute inset-0 pointer-events-none" style={MASK} aria-hidden="true" />
                <div className="relative z-10 text-center pointer-events-none">
                    <Headline t={t} progress={p} />
                </div>
            </div>
        </section>
    );
};

/** Reduced motion: no runway, no pin, the finished scene as a still picture. */
const StillStatement = ({ t }) => {
    const ref = useRef(null);
    const inView = useInView(ref, { amount: 0.5 });
    useEffect(() => {
        markStageActive(inView);
        return () => markStageActive(false);
    }, [inView]);

    return (
        <section ref={ref} className="relative min-h-screen overflow-hidden flex items-center justify-center px-6">
            <SceneCanvas fill load={loadStreet} onReady={(scene) => scene?.progress(0.6)} />
            <div className="absolute inset-0 pointer-events-none" style={MASK} aria-hidden="true" />
            <div className="relative z-10 text-center">
                <Headline t={t} />
            </div>
        </section>
    );
};

export const StatementSection = ({ t }) => {
    const reduced = usePrefersReducedMotion();
    return reduced ? <StillStatement t={t} /> : <PinnedStatement t={t} />;
};
