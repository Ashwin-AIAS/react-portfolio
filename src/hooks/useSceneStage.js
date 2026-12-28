import { useEffect } from 'react';

// Several scenes can ask at once, so the mark stays until the last one is done.
let scenes = 0;
const mark = () => document.documentElement.toggleAttribute('data-scene-stage', scenes > 0);

/** While `active`, the floating guide steps aside (src/three/scene.css). */
export const useSceneStage = (active) => {
    useEffect(() => {
        if (!active) return undefined;
        scenes += 1;
        mark();
        return () => {
            scenes -= 1;
            mark();
        };
    }, [active]);
};
