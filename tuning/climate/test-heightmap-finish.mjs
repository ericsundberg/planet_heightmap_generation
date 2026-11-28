import assert from 'node:assert/strict';
import { test } from 'node:test';

import Delaunator from 'delaunator';

import { setDelaunator } from '../../js/sphere-mesh.js';
import { buildSimMesh } from '../../v2/js/core/sim-mesh.js';
import { finishPlanet, surfaceConfig } from '../../v2/js/finish/finish.js';
import { FINISH } from '../../v2/js/finish/finish-config.js';
import { terrainConfig } from '../../v2/js/terrain/terrain-config.js';
import { plainCarveInputs } from '../../v2/js/terrain/synthesize.js';

import {
    fixedOceanMask,
    assertPreservedElevations
} from '../../v2/js/finish/fixed-terrain.js';

test('source water classification includes zero elevation', () => {
    const z = Float32Array.of(-5, -0.001, 0, 0.001, 3);

    assert.deepEqual(
        [...fixedOceanMask(z)],
        [1, 1, 1, 0, 0]
    );
});

test('preservation audit detects elevation changes', () => {
    const original = Float32Array.of(-5, 0, 1, 3);

    assert.deepEqual(
        assertPreservedElevations(original, original.slice()),
        {
            cellsChecked: 4,
            cellsChanged: 0,
            maxChangeMeters: 0
        }
    );

    const altered = original.slice();
    altered[2] += 0.001;

    assert.throws(
        () => assertPreservedElevations(original, altered),
        /Terrain preservation failed/
    );
});

test('preservation audit rejects invalid elevations', () => {
    assert.throws(() =>
        assertPreservedElevations(
            Float32Array.of(NaN),
            Float32Array.of(NaN)
        )
    );

    assert.throws(() =>
        assertPreservedElevations(
            Float32Array.of(0),
            Float32Array.of(0, 1)
        )
    );
});

test('the full finish pipeline preserves an imported surface', async () => {
    setDelaunator(Delaunator);

    const seed = 1234;
    const mesh = buildSimMesh(5000, seed);
    const n = mesh.numCells;

    const original = Float32Array.from(
        { length: n },
        (_, i) => {
            const x = mesh.xyz[3 * i];
            const y = mesh.xyz[3 * i + 1];
            const z = mesh.xyz[3 * i + 2];

            if (x < -0.2) return -5;

            return 0.2 + 2 * Math.abs(y) + Math.abs(z);
        }
    );

    const cfg = terrainConfig();

    const result = await finishPlanet({
        frame: null,
        mesh,
        simMesh: mesh,
        cells: n,
        seed,
        preserveTerrain: true,
        cfg,
        driversWidth: 256,
        surface: () => ({
            heightKm: original.slice(),
            carveIn: plainCarveInputs(
                mesh.xyz,
                n,
                surfaceConfig(FINISH, cfg),
                seed
            ),
            recCell: null,
            cues: null
        })
    });

    assert.deepEqual(result.z, original);
    assert.deepEqual(result.ocean, fixedOceanMask(original));

    assert.deepEqual(result.stats.preservation, {
        cellsChecked: n,
        cellsChanged: 0,
        maxChangeMeters: 0
    });

    assert.equal(result.drivers, null);
    assert.ok(result.climate.cell.koppen.length === n);
    assert.ok(result.climate.cell.koppen.some(value => value > 0));
    assert.ok(result.rivers);
    assert.ok(result.farming);
});