import React, { useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { SceneCanvas } from '../../three/SceneCanvas';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery';
import { useSceneStage } from '../../hooks/useSceneStage';
import { useSoloScene } from '../../hooks/useSoloScene';
import '../../three/scene.css';

/**
 * A project panel filled by a 3D scene, with the flat drawing as its fallback.
 *
 * @param {boolean} onTop false while another card of the stack covers this one
 */
export const SceneVisual = ({ load, fallback, onTop = true }) => {
    const ref = useRef(null);
    const still = usePrefersReducedMotion();
    const playing = useSoloScene(ref, onTop);
    const inView = useInView(ref, { amount: 0.5 });
    const [failed, setFailed] = useState(false);
    useSceneStage(playing && inView && !failed);

    return (
        <div ref={ref} className="relative w-full h-full">
            <SceneCanvas key={still} fill load={load} options={{ still }} paused={!playing} onFail={() => setFailed(true)} fallback={fallback} />
        </div>
    );
};
