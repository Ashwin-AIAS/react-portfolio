import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import { useCanPin, usePrefersReducedMotion } from '../../hooks/useMediaQuery';
import { SceneCanvas } from '../../three/SceneCanvas';
import '../../three/scene.css';

const loadStory = () => import('../../three/storyCloud').then((m) => m.createStoryCloud);

// Sits between the street and the copy. Darkest (well, most --bg) under the
// headline, clear by the edges, so the points read around the words and never
// through them — in either theme, since it is the page's own background.
const MASK = {
    background:
        'radial-gradient(ellipse 60% 45% at 50% 50%, color-mix(in srgb, var(--bg) 72%, transparent) 0%, color-mix(in srgb, var(--bg) 40%, transparent) 50%, transparent 85%)',
};

/** On phones the copy stands higher, which leaves the lower half to the street. */
const LIFT = 'max-md:portrait:-translate-y-[10vh] [@media(max-height:480px)]:translate-y-6';

// The ground runs out softly instead of stopping at the edge of the stage.
const SOFT_EDGE = 'linear-gradient(to bottom, transparent 0%, #000 14%, #000 78%, transparent 100%)';
const STREET = { maskImage: SOFT_EDGE, WebkitMaskImage: SOFT_EDGE };

/** Scroll progress at which "see", "read" and "act" light. They belong to the
 *  boxes, pages and path in BEATS (src/three/storyCloud.js). */
const LIGHTS = [0.24, 0.58, 0.82];
/** The part of the scroll each word has for itself, for the rail at the bottom. */
const CHAPTERS = [[0, 0.36], [0.36, 0.7], [0.7, 1]];

const EASE = [0.16, 1, 0.3, 1];
// The hero's spring: wheel steps read as a camera move, not a slideshow.
const CAMERA = { stiffness: 140, damping: 30, mass: 0.4 };

/** Overlap with the hero's runway where both pin, in vh. The hero's stage is
 *  fading out while this one is already in place, so one dissolves into the other. */
const OVERLAP = 118;

// `blur(0px)` still promotes a layer, so the resting state is a real `none`.
const toBlur = (px) => (px < 0.05 ? 'none' : `blur(${px}px)`);

/** Colour isn't animated: an accent copy fades in over the ink one, so the
 *  change stays on opacity like everything else on the stage. */
const AccentWord = ({ word, lit, still }) => {
    const fade = { initial: false, transition: { duration: still ? 0 : 0.6, ease: EASE } };
    return (
        <span className="relative inline-block">
            <motion.span className="inline-block" animate={{ opacity: lit ? 0 : 1 }} {...fade}>
                {word}
            </motion.span>
            <motion.span aria-hidden="true" className="absolute inset-0 text-accent" animate={{ opacity: lit ? 1 : 0 }} {...fade}>
                {word}
            </motion.span>
        </span>
    );
};

/**
 * The words rise out of their masks like every section heading (Section.jsx).
 *
 * @param {Object} props
 * @param {boolean} [props.shown] the words have risen
 * @param {number} [props.lit] how many accent words are lit
 * @param {boolean} [props.still] no animation at all
 */
const Headline = ({ t, shown = true, lit = LIGHTS.length, still = false }) => {
    const words = t.hero.statement.split(' ');
    const rise = (delay) => ({ duration: shown ? 0.9 : 0.4, ease: EASE, delay: shown ? delay : 0 });
    return (
        <>
            {/* Capped at 7xl and ~8.2em so it stays clear of the boxes and the guide's
                caption card on a 1366px screen. */}
            <p className="font-display text-5xl md:text-7xl [@media(max-height:480px)]:!text-4xl font-bold tracking-tighter text-ink leading-[0.95] max-w-[8.2em] mx-auto [text-wrap:balance]">
                {words.map((word, i) => {
                    const [, core, tail] = word.match(/^(.*?)([.,!?]*)$/);
                    const n = t.hero.statementAccents.indexOf(core);
                    return (
                        <React.Fragment key={i}>
                            <span className="word-mask">
                                <motion.span
                                    className="inline-block whitespace-nowrap"
                                    initial={still ? false : { y: '112%' }}
                                    animate={{ y: shown ? '0%' : '112%' }}
                                    transition={rise(i * 0.06)}
                                >
                                    {n < 0 ? word : <><AccentWord word={core} lit={n < lit} still={still} />{tail}</>}
                                </motion.span>
                            </span>
                            {i < words.length - 1 && ' '}
                        </React.Fragment>
                    );
                })}
            </p>
            <motion.p
                className="mt-6 text-base md:text-lg text-ink-muted font-light leading-relaxed max-w-xl mx-auto [text-wrap:balance]"
                initial={still ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 12 }}
                transition={rise(0.4)}
            >
                {t.hero.statementSub}
            </motion.p>
        </>
    );
};

/** Three short lines at the lower edge: where the story is, and what each word stands for. */
const Rail = ({ t, p, lit, shown }) => (
    <motion.ol
        className="absolute z-10 inset-x-6 bottom-[4.25rem] md:bottom-5 mx-auto max-w-2xl grid grid-cols-3 gap-3 md:gap-6 [@media(max-height:480px)]:hidden"
        initial={false}
        animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 12 }}
        transition={{ duration: 0.7, ease: EASE, delay: shown ? 0.5 : 0 }}
    >
        {t.hero.statementTopics.map((topic, i) => <RailPart key={topic} word={t.hero.statementAccents[i]} topic={topic} p={p} range={CHAPTERS[i]} on={lit > i} />)}
    </motion.ol>
);
const RailPart = ({ word, topic, p, range, on }) => {
    const scaleX = useTransform(p, range, [0, 1]);
    return (
        <li className="font-mono text-[10px] md:text-[11px] leading-snug">
            <span className="block h-px bg-rule-strong mb-2 overflow-hidden">
                <motion.span className="block h-full bg-accent origin-left" style={{ scaleX }} />
            </span>
            <span className={`block uppercase tracking-wider transition-colors duration-500 ${on ? 'text-accent' : 'text-ink-dim'}`}>{word}</span>
            <span className={`hidden md:block transition-colors duration-500 ${on ? 'text-ink' : 'text-ink-dim'}`}>{topic}</span>
        </li>
    );
};

/** While the scene has the stage the floating guide steps aside. */
const markStageActive = (on) => document.documentElement.toggleAttribute('data-statement-stage', on);

/**
 * A tall runway with a one-viewport stage pinned inside it. Scroll progress p
 * through the runway tells the story of one cloud of points: it is a street
 * that gets scanned and boxed ("see"), then pages whose important words light up
 * ("read"), then a car that drives off on its planned path ("act"). The beats
 * are in BEATS (src/three/storyCloud.js).
 *
 * @param {boolean} props.overlap start on top of the hero's pinned stage. Phones
 *   have no pinned hero, so there the words rise as the stage scrolls in.
 */
const PinnedStatement = ({ t, overlap }) => {
    const runwayRef = useRef(null);
    const sceneRef = useRef(null);
    const activeRef = useRef(false);
    const [armed, setArmed] = useState(false);
    const [shown, setShown] = useState(false);
    const [lit, setLit] = useState(0);
    const shownRef = useRef(shown);
    shownRef.current = shown;

    const { scrollY } = useScroll();
    const { scrollYProgress: arrive } = useScroll({ target: runwayRef, offset: ['start end', 'start start'] });
    const { scrollYProgress: pinned } = useScroll({ target: runwayRef, offset: ['start start', 'end end'] });
    const { scrollYProgress: leave } = useScroll({ target: runwayRef, offset: ['end end', 'end start'] });
    const p = useSpring(pinned, CAMERA);
    const out = useSpring(leave, CAMERA);

    // The overlap puts the stage near the viewport from the start. Building the
    // street costs a frame or two, so it waits until the page has painted and is
    // idle (usually behind the splash screen), or for the first scroll.
    useMotionValueEvent(scrollY, 'change', (v) => { if (v > 0) setArmed(true); });
    useEffect(() => {
        let idle = 0;
        const arm = () => setArmed(true);
        const timer = setTimeout(() => {
            if (window.requestIdleCallback) idle = window.requestIdleCallback(arm, { timeout: 2000 });
            else arm();
        }, 1000);
        return () => {
            clearTimeout(timer);
            if (idle) window.cancelIdleCallback(idle);
        };
    }, []);
    useMotionValueEvent(arrive, 'change', (v) => setShown(v >= (overlap ? 1 : 0.6)));
    useEffect(() => { sceneRef.current?.show(shown); }, [shown]);
    useMotionValueEvent(p, 'change', (v) => {
        sceneRef.current?.progress(v);
        setLit(LIGHTS.filter((at) => v >= at).length);
    });
    // The guide stays aside until the copy has left.
    const guideAside = () => {
        const active = pinned.get() > 0 && leave.get() < 0.5;
        if (active === activeRef.current) return;
        activeRef.current = active;
        markStageActive(active);
    };
    useMotionValueEvent(pinned, 'change', guideAside);
    useMotionValueEvent(leave, 'change', guideAside);
    useEffect(() => () => markStageActive(false), []);

    const maskOpacity = useTransform(p, [0, 0.12], [0, 1]);
    // The copy leaves the way the hero's does: up, out of focus.
    const copyY = useTransform(out, [0, 0.7], [0, -90]);
    const copyOpacity = useTransform(out, [0.05, 0.6], [1, 0]);
    const copyFilter = useTransform(useTransform(out, [0, 0.6], [0, 10]), toBlur);
    const streetOpacity = useTransform(out, [0, 0.7], [1, 0]);

    return (
        <section
            ref={runwayRef}
            className="relative pointer-events-none"
            style={{ height: overlap ? '380vh' : '300vh', marginTop: overlap ? `-${OVERLAP}vh` : undefined }}
        >
            <div className="sticky top-0 h-screen overflow-hidden flex items-center justify-center px-6">
                <motion.div className="absolute inset-0" style={{ opacity: streetOpacity }}>
                    <div className="absolute inset-0" style={STREET}>
                        {armed && (
                            <SceneCanvas
                                key={t.hero.statement}
                                fill
                                load={loadStory}
                                options={{ pages: t.hero.statementPages, names: t.hero.statementNames }}
                                onReady={(scene) => {
                                    sceneRef.current = scene;
                                    scene?.progress(p.get());
                                    scene?.show(shownRef.current);
                                }}
                            />
                        )}
                    </div>
                    <motion.div className="absolute inset-0" style={{ ...MASK, opacity: maskOpacity }} aria-hidden="true" />
                </motion.div>
                <motion.div className="relative z-10 text-center" style={{ y: copyY, opacity: copyOpacity, filter: copyFilter }}>
                    <div className={LIFT}>
                        <Headline t={t} shown={shown} lit={lit} />
                    </div>
                </motion.div>
                <motion.div className="absolute inset-x-0 bottom-0" style={{ opacity: copyOpacity }}>
                    <Rail t={t} p={p} lit={lit} shown={shown} />
                </motion.div>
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
            <div className="absolute inset-0" style={STREET}>
                <SceneCanvas
                    key={t.hero.statement}
                    fill
                    load={loadStory}
                    options={{ still: true, pages: t.hero.statementPages, names: t.hero.statementNames }}
                    onReady={(scene) => scene?.progress(1)}
                />
            </div>
            <div className="absolute inset-0 pointer-events-none" style={MASK} aria-hidden="true" />
            <div className="relative z-10 text-center">
                <div className={LIFT}>
                    <Headline t={t} still />
                </div>
            </div>
        </section>
    );
};

export const StatementSection = ({ t }) => {
    const reduced = usePrefersReducedMotion();
    const canPin = useCanPin(); // the hero's own rule
    if (reduced) return <StillStatement t={t} />;
    return <PinnedStatement key={canPin ? 'over' : 'flow'} t={t} overlap={canPin} />;
};
