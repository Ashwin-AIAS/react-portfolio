import React, { useRef } from 'react';
import { SceneCanvas } from '../../three/SceneCanvas';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery';
import { useSoloScene } from '../../hooks/useSoloScene';

/**
 * A project panel filled by a 3D scene, with the flat drawing as its fallback.
 *
 * @param {boolean} onTop false while another card of the stack covers this one
 */
export const SceneVisual = ({ load, fallback, onTop = true }) => {
    const ref = useRef(null);
    const still = usePrefersReducedMotion();
    const playing = useSoloScene(ref, onTop);

    return (
        <div ref={ref} className="relative w-full h-full">
            <SceneCanvas key={still} fill load={load} options={{ still }} paused={!playing} fallback={fallback} />
        </div>
    );
};
