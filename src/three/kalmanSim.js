/**
 * The simulated LiDAR and RADAR tracker of LAB 02, without any drawing. Both
 * views read the same `state`. Positions are pixels of the 560 x 320 arena,
 * and one pixel is METRES_PER_PX. No three.js in here.
 */
export const ARENA = { width: 560, height: 320 };
export const EGO = { x: 280, y: 302 };      // the sensor car
export const METRES_PER_PX = 0.04;
export const STEP = 1 / 30;

const gaussianRandom = () => {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
};

/** Radius of the 2 sigma circle in pixels, as drawn and as read out. */
const radiusOf = (cov) => Math.max(6, Math.sqrt(cov) * 3.2);

export const createKalmanSim = () => {
    const { width: W, height: H } = ARENA;
    const state = {
        t: 0,
        target: { x: 240, y: 150, vx: 0, vy: 0 },
        pointer: { x: 240, y: 150, active: false },
        // Kalman state: [x, y, vx, vy]
        est: { x: 240, y: 150, vx: 0, vy: 0 },
        cov: 18.0, // scalar trace approximation for visual covariance ellipse
        radius: radiusOf(18.0),
        historyGt: [],
        historyEst: [],
        lidarMeas: [],
        radarMeas: [],
        frameCount: 0,
        lidarErr: null,
        radarErr: null,
        gain: 0,
        settings: { lidarActive: true, radarActive: true },
    };

    return {
        state,
        reset() {
            state.historyGt = [];
            state.historyEst = [];
            state.lidarMeas = [];
            state.radarMeas = [];
            state.cov = 25.0;
            state.radius = radiusOf(state.cov);
        },
        /** Where the visitor points, in arena pixels. Used in manual mode. */
        aim(x, y) {
            state.pointer = { x: Math.min(Math.max(x, 0), W), y: Math.min(Math.max(y, 0), H), active: true };
        },
        /**
         * One step of STEP seconds.
         * @param {{ lidarActive: boolean, radarActive: boolean, weatherNoise: number, autoTrajectory: boolean }} settings
         */
        step(settings) {
            const { lidarActive, radarActive, weatherNoise, autoTrajectory } = settings;
            const s = state;
            const dt = STEP;
            s.settings = settings;
            s.t += dt;
            s.frameCount += 1;

            // 1. Update Ground Truth Target Position (Figure-8 autonomous highway lane change or manual pointer)
            const prevX = s.target.x;
            const prevY = s.target.y;

            if (!autoTrajectory && s.pointer.active) {
                s.target.x += (s.pointer.x - s.target.x) * 0.18;
                s.target.y += (s.pointer.y - s.target.y) * 0.18;
            } else {
                const cx = W * 0.5;
                const cy = H * 0.5;
                const rx = W * 0.34;
                const ry = H * 0.28;
                s.target.x = cx + rx * Math.sin(s.t * 0.9);
                s.target.y = cy + ry * Math.sin(s.t * 1.8);
            }

            s.target.vx = (s.target.x - prevX) / dt;
            s.target.vy = (s.target.y - prevY) / dt;

            // 2. Kalman Filter Predict Step: x_k|k-1 = F * x_k-1
            s.est.x += s.est.vx * dt;
            s.est.y += s.est.vy * dt;
            const processNoiseQ = 1.6;
            s.cov = Math.min(85, s.cov + processNoiseQ);

            // 3. Generate Noisy Sensor Measurements
            // LiDAR degrades more in fog/rain (weatherNoise); RADAR is weather-resilient but has higher angular noise
            const lidarSigma = 9.5 * weatherNoise;
            const radarSigma = 17.0 * (1 + (weatherNoise - 1) * 0.25);

            s.lidarErr = null;
            s.radarErr = null;
            s.gain = 0;

            if (lidarActive) {
                const zLx = s.target.x + gaussianRandom() * lidarSigma;
                const zLy = s.target.y + gaussianRandom() * lidarSigma;
                s.lidarErr = Math.hypot(zLx - s.target.x, zLy - s.target.y);
                s.lidarMeas.push({ x: zLx, y: zLy });
                if (s.lidarMeas.length > 18) s.lidarMeas.shift();

                // Kalman Measurement Update for LiDAR (Position [x, y])
                const R_lidar = lidarSigma * lidarSigma * 0.18;
                const K = s.cov / (s.cov + R_lidar);
                s.gain = K;
                const innovX = zLx - s.est.x;
                const innovY = zLy - s.est.y;
                s.est.x += K * innovX;
                s.est.y += K * innovY;
                s.est.vx += (K * 0.55 * innovX) / dt;
                s.est.vy += (K * 0.55 * innovY) / dt;
                s.cov = (1 - K) * s.cov;
            }

            if (radarActive) {
                const zRx = s.target.x + gaussianRandom() * radarSigma;
                const zRy = s.target.y + gaussianRandom() * radarSigma;
                // RADAR directly measures radial velocity via Doppler shift
                const zRvx = s.target.vx + gaussianRandom() * 14.0;
                const zRvy = s.target.vy + gaussianRandom() * 14.0;

                s.radarErr = Math.hypot(zRx - s.target.x, zRy - s.target.y);
                s.radarMeas.push({ x: zRx, y: zRy, vx: zRvx, vy: zRvy });
                if (s.radarMeas.length > 14) s.radarMeas.shift();

                // Kalman Measurement Update for RADAR (Position + Doppler Velocity)
                const R_radar = radarSigma * radarSigma * 0.22;
                const K_pos = s.cov / (s.cov + R_radar);
                const K_vel = 0.38;
                s.gain = Math.max(s.gain, K_pos);
                s.est.x += K_pos * (zRx - s.est.x);
                s.est.y += K_pos * (zRy - s.est.y);
                s.est.vx += K_vel * (zRvx - s.est.vx);
                s.est.vy += K_vel * (zRvy - s.est.vy);
                s.cov = (1 - K_pos * 0.8) * s.cov;
            }
            s.radius = radiusOf(s.cov);

            // Record Trajectory Trails
            s.historyGt.push({ x: s.target.x, y: s.target.y });
            s.historyEst.push({ x: s.est.x, y: s.est.y });
            if (s.historyGt.length > 75) s.historyGt.shift();
            if (s.historyEst.length > 75) s.historyEst.shift();
        },
    };
};
