import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { AGENT_PANELS } from '../../data/agentPanels';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery';
import { useSceneStage } from '../../hooks/useSceneStage';
import { SceneCanvas } from '../../three/SceneCanvas';
import '../../three/scene.css';

const loadStage = () => import('../../three/agentStage').then((m) => m.createAgentStage);
const FlatAgentCore = lazy(() => import('./FlatAgentCore'));

/**
 * The stage in the assistant panel. It shows the active agent as a 3D figure
 * and swaps it when the agent is switched, here or in the voice guide.
 *
 * @param {boolean} isGenerating the agent is thinking, listening or speaking
 */
const AIAssistantVisual = ({ isGenerating, persona = 'ashwin' }) => {
    const config = AGENT_PANELS[persona] || AGENT_PANELS.ashwin;
    const containerRef = useRef(null);
    const sceneRef = useRef(null);
    const inputRef = useRef({ pointer: { x: 0, y: 0, active: false, rawX: 0, rawY: 0 }, pulse: null });
    const latest = useRef(null);
    latest.current = { persona, isGenerating };
    const still = usePrefersReducedMotion();
    const [failed, setFailed] = useState(false);
    const [hudReadout, setHudReadout] = useState('SYNC // 00°');

    // Two of the same head next to each other make no sense: the guide steps aside.
    const inView = useInView(containerRef, { amount: 0.6 });
    useSceneStage(inView && !failed);
    // The first agent builds up once the visitor can see it.
    const seen = useInView(containerRef, { amount: 0.4, once: true });
    latest.current.seen = seen;
    useEffect(() => { if (seen) sceneRef.current?.enter(); }, [seen]);

    useEffect(() => { sceneRef.current?.setAgent(persona); }, [persona]);
    useEffect(() => { sceneRef.current?.setActive(isGenerating); }, [isGenerating]);

    const handlePointerMove = useCallback((e) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        Object.assign(inputRef.current.pointer, {
            x: Math.max(-1, Math.min(1, nx)),
            y: Math.max(-1, Math.min(1, ny)),
            rawX: e.clientX - rect.left,
            rawY: e.clientY - rect.top,
            active: true,
        });
        const deg = Math.round(((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 360);
        setHudReadout(`VEC // ${String(deg).padStart(3, '0')}°`);
    }, []);

    const handlePointerLeave = useCallback(() => {
        inputRef.current.pointer.active = false;
        setHudReadout('SYNC // 00°');
    }, []);

    const handlePulseClick = useCallback(() => {
        sceneRef.current?.nod();
        inputRef.current.pulse?.();
    }, []);

    return (
        <div
            ref={containerRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            onClick={handlePulseClick}
            title="Move the cursor and the agent looks at you. Click for a surprise."
            className="w-full flex-1 min-h-[21rem] rounded-2xl relative overflow-hidden bg-surface-2/60 border border-rule hover:border-accent/50 backdrop-blur-md flex flex-col items-center justify-between p-3 select-none transition-colors duration-500 cursor-crosshair group"
        >
            {/* Subtle Cyber Grid lines */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.05]"
                style={{
                    backgroundImage:
                        'linear-gradient(var(--accent) 1px, transparent 1px), linear-gradient(90deg, var(--accent) 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                }}
            />

            {/* Top HUD Telemetry Bar */}
            <div className="relative z-10 w-full flex items-center justify-between text-[9px] font-mono text-ink-dim/70 leading-none pointer-events-none">
                <span>┌ [{config.cornerPrefix} // {config.topologyLabel}]</span>
                <span className="group-hover:text-accent transition-colors">
                    {hudReadout} ┐
                </span>
            </div>

            {/* The agent as a 3D figure; the flat core shows until it is ready */}
            <SceneCanvas
                key={still}
                fill
                load={loadStage}
                options={{ agent: persona, still }}
                onReady={(scene) => {
                    sceneRef.current = scene;
                    scene?.setAgent(latest.current.persona);
                    scene?.setActive(latest.current.isGenerating);
                    if (latest.current.seen) scene?.enter();
                }}
                onFail={() => setFailed(true)}
                fallback={(
                    <Suspense fallback={null}>
                        <FlatAgentCore isGenerating={isGenerating} persona={persona} input={inputRef} />
                    </Suspense>
                )}
            />

            {/* Keeps the status line readable on the chest of the figure */}
            <div className="absolute inset-x-0 bottom-0 h-11 pointer-events-none bg-gradient-to-t from-surface-1 to-transparent" />

            {/* Bottom Status & Telemetry Footer */}
            <div className="relative z-10 w-full flex items-center justify-between text-[9px] font-mono text-ink-dim/70 leading-none pointer-events-none mt-auto max-lg:justify-center">
                <span className="max-lg:hidden">└ {config.footerLeft}</span>
                <div className="flex items-center gap-1.5">
                    <span
                        className="w-1.5 h-1.5 rounded-full animate-pulse"
                        style={{
                            background: config.accentHex || 'var(--accent)',
                            boxShadow: `0 0 6px ${config.accentHex || 'var(--accent)'}`,
                        }}
                    />
                    <span className="text-[10px] tracking-wider font-semibold text-ink-muted uppercase">
                        {isGenerating ? config.generatingText : config.idleText}
                    </span>
                </div>
                <span className="max-lg:hidden">{isGenerating ? 'STREAM' : '60Hz'} ┘</span>
            </div>
        </div>
    );
};

export default AIAssistantVisual;
