import {
    warpTerrain,
    smoothElevation,
    sharpenRidges,
    applySoilCreep,
    applyDetailNoise
} from '../terrain-post.js';

import { DETAIL_NOISE_DAMPEN_STRENGTH } from '../terrain-config.js';

export function shapeImported(mesh, r_xyz, elev, data, seed) {
    if (data.preserveInitialTerrain === true) return;

    if (data.terrainWarp > 0) warpTerrain(mesh, elev, r_xyz, seed, data.terrainWarp);

    const sea = new Uint8Array(mesh.numRegions);

    for (let r = 0; r < sea.length; r++) {
        if (elev[r] <= 0) sea[r] = 1;
    }

    if (data.smoothing > 0) {
        smoothElevation(mesh, elev, sea, Math.round(1 + data.smoothing * 4), 0.2 + data.smoothing * 0.5);
    }

    applyDetailNoise(mesh, r_xyz, elev, sea, seed, {
        dampenField: null,
        dampenStrength: DETAIL_NOISE_DAMPEN_STRENGTH,
        amplitudeField: null
    });

    if (data.ridgeSharpening > 0) {
        sharpenRidges(mesh, elev, sea, Math.round(1 + data.ridgeSharpening * 3), data.ridgeSharpening * 0.08);
    }

    applySoilCreep(mesh, elev, sea, 3, 0.1125);
}