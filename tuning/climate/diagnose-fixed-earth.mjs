import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import Delaunator from 'delaunator';
import { PNG } from 'pngjs';

import { makeRng } from '../../js/rng.js';
import { buildSphere, setDelaunator } from '../../js/sphere-mesh.js';
import { elevToHeightKm } from '../../js/color-map.js';
import { sampleHeightmap } from '../../js/heightmap-import/sampling.js';

import { buildSimMesh } from '../../v2/js/core/sim-mesh.js';
import { presentTerrainMesh, presentTerrainOverrides } from '../../v2/js/present/world.js';
import { finishConfigOf } from '../../v2/js/present/knobs.js';
import { terrainConfig } from '../../v2/js/terrain/terrain-config.js';
import { plainCarveInputs } from '../../v2/js/terrain/synthesize.js';
import { finishPlanet, surfaceConfig } from '../../v2/js/finish/finish.js';
import { fixedOceanMask } from '../../v2/js/finish/fixed-terrain.js';

const SEED = 1234;
const DETAIL = 204000;

const ENCODING = {
    mode: 'linear',
    seaLevel: 0,
    maxElevationMeters: 6000
};

const KNOBS = {
    nMag: 0.4,
    terrainWarp: 0,
    smoothing: 0,
    hydraulicErosion: 0,
    thermalErosion: 0,
    ridgeSharpening: 0,
    glacialErosion: 0
};

function readEarth() {
    const png = PNG.sync.read(
        readFileSync(new URL('../../assets/earth.png', import.meta.url))
    );

    const gray = new Uint8Array(png.width * png.height);

    for (let i = 0; i < gray.length; i++) {
        gray[i] = Math.round(
            0.299 * png.data[4 * i] +
            0.587 * png.data[4 * i + 1] +
            0.114 * png.data[4 * i + 2]
        );
    }

    return {
        gray,
        width: png.width,
        height: png.height
    };
}

function buildEarth() {
    const { gray, width, height } = readEarth();

    const { mesh, r_xyz } = buildSphere(
        DETAIL,
        0.75,
        makeRng(SEED)
    );

    const sampled = sampleHeightmap(
        mesh,
        r_xyz,
        gray,
        width,
        height,
        ENCODING
    );

    const z = Float32Array.from(sampled, elevToHeightKm);

    return {
        mesh: presentTerrainMesh(mesh, r_xyz),
        z
    };
}

function summarizeWater(mesh, result) {
    const cellKm2 = 4 * Math.PI * 6371 ** 2 / mesh.numCells;

    let sourceWater = 0;
    let fresh = 0;
    let salt = 0;
    let pans = 0;

    for (let i = 0; i < mesh.numCells; i++) {
        if (result.ocean[i]) sourceWater++;
        else if (result.lake[i] === 1) fresh++;
        else if (result.lake[i] === 2) salt++;
        else if (result.lake[i] === 3) pans++;
    }

    const land = mesh.numCells - sourceWater;

    return {
        sourceWaterKm2: Math.round(sourceWater * cellKm2),
        generatedFreshLakeKm2: Math.round(fresh * cellKm2),
        generatedSaltLakeKm2: Math.round(salt * cellKm2),
        generatedPanKm2: Math.round(pans * cellKm2),
        generatedLakeShareOfLand: (
            100 * (fresh + salt) / Math.max(1, land)
        ).toFixed(3) + '%',
        freshLakeBasins: result.stats.water.freshLakes,
        saltLakeBasins: result.stats.water.saltLakes,
        largestLakeBasinsKm2: result.stats.water.biggestLakesKm2
    };
}

function inspectLocation(mesh, result, name, latitude, longitude) {
    const lat = latitude * Math.PI / 180;
    const lon = longitude * Math.PI / 180;

    const c = mesh.index.nearest(
        Math.cos(lat) * Math.cos(lon),
        Math.cos(lat) * Math.sin(lon),
        Math.sin(lat)
    );

    const water = ['Land', 'Fresh lake', 'Salt lake', 'Pan'];

    return {
        name,
        classification: result.ocean[c]
            ? 'Source water'
            : water[result.lake[c]],
        elevationM: Math.round(result.z[c] * 1000),
        waterLevelM: Number.isFinite(result.lakeLevel[c])
            ? Math.round(result.lakeLevel[c] * 1000)
            : null
    };
}

setDelaunator(Delaunator);

console.log('Building reference Earth...');

const { mesh, z } = buildEarth();
const original = z.slice();

const F = finishConfigOf(KNOBS);

const cfg = terrainConfig(
    presentTerrainOverrides({ knobs: KNOBS })
);

console.log('Running fixed-terrain finish...');

const result = await finishPlanet({
    frame: null,
    mesh,
    simMesh: buildSimMesh(20000, 12345),
    cells: mesh.numCells,
    seed: SEED,
    preserveTerrain: true,
    F,
    cfg,
    driversWidth: 256,
    onStage: stage => console.log(`  ${stage}`),
    surface: () => ({
        heightKm: z.slice(),
        carveIn: plainCarveInputs(
            mesh.xyz,
            mesh.numCells,
            surfaceConfig(F, cfg),
            SEED
        ),
        recCell: null,
        cues: null
    })
});

assert.deepEqual(result.z, original);
assert.deepEqual(result.ocean, fixedOceanMask(original));

console.log('\n=== LAKE COVERAGE ===');

console.log(
    JSON.stringify(summarizeWater(mesh, result), null, 2)
);

console.log('\n=== GEOGRAPHIC PROBES ===');

const locations = [
    ['Lake Superior', 47.5, -87.5],
    ['Lake Michigan', 44.0, -87.0],
    ['Lake Huron', 44.8, -82.4],
    ['Lake Erie', 42.1, -81.2],
    ['Lake Ontario', 43.7, -77.9],
    ['Lake Victoria', -1.0, 33.0],
    ['Lake Tanganyika', -6.0, 29.5],
    ['Caspian Sea', 42.0, 51.0],
    ['Congo Basin', 0.0, 22.0],
    ['Central Amazon', -5.0, -62.0]
];

console.table(
    locations.map(location =>
        inspectLocation(mesh, result, ...location)
    )
);

console.log('\n=== HYDROLOGY ===');

console.log(
    JSON.stringify(result.stats.water, null, 2)
);

console.log('\n=== PRESERVATION ===');

console.log(result.stats.preservation);