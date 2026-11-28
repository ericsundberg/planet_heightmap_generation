import assert from "node:assert/strict";
import { test } from "node:test";

import { hydrology, Water } from "../../v2/js/finish/finish-hydro.js";
import { FINISH } from "../../v2/js/finish/finish-config.js";
import { fixedOceanMask } from "../../v2/js/finish/fixed-terrain.js";

function chainMesh(n) {
    const adjOffset = [0];
    const adjList = [];

    for (let i = 0; i < n; i++) {
        if (i > 0) adjList.push(i - 1);
        if (i < n - 1) adjList.push(i + 1);
        adjOffset.push(adjList.length);
    }

    const xyz = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
        xyz[3 * i] = Math.cos(i * 0.01);
        xyz[3 * i + 1] = Math.sin(i * 0.01);
    }

    return {
        numCells: n,
        xyz,
        adjOffset: Int32Array.from(adjOffset),
        adjList: Int32Array.from(adjList)
    };
}

function simulate(values, options = {}) {
    const {
        preserveTerrain = true,
        finish = {},
        runoff = 100
    } = options;

    const z = Float32Array.from(values);
    const original = z.slice();
    const n = z.length;
    const ocean = fixedOceanMask(z);

    const F = {
        ...FINISH,
        breachKm: 0,
        lakeKeepKm2: 0,
        lakeHugeKm2: 0,
        ...finish
    };

    const result = hydrology({
        mesh: chainMesh(n),
        z,
        ocean,
        runoff: new Float32Array(n).fill(runoff),
        pet: new Float32Array(n).fill(100),
        rain: new Float32Array(n).fill(1000),
        wetMonths: new Float32Array(n).fill(12),
        preserveTerrain,
        fillHollows: false
    }, F);

    return { z, original, ocean, result };
}

function assertDry(result) {
    assert.ok(result.lake.every(value => value === Water.NONE));
}

test("shallow wet depressions drain instead of becoming lakes", () => {
    const { z, original, result } = simulate([
        -5, 1, 0.995, 0.994, 1.2
    ]);

    assertDry(result);
    assert.deepEqual(z, original);
    assert.ok(result.q[1] > 0);
    assert.ok(result.stats.toSeaShare > 0.99);
});

test("depressions below the minimum lake area remain dry", () => {
    const values = [-5, 1, 0.7, 0.65, 1.2];
    const cellKm2 = 4 * Math.PI * 6371 ** 2 / values.length;

    const { z, original, result } = simulate(values, {
        finish: {
            lakeMinKm2: cellKm2 * 3
        }
    });

    assertDry(result);
    assert.deepEqual(z, original);
    assert.ok(result.stats.toSeaShare > 0.99);
});

test("qualifying basins can retain freshwater lakes", () => {
    const { z, original, ocean, result } = simulate([
        -5, 1, 0.7, 0.65, 1.2
    ]);

    assert.deepEqual(
        [...result.lake],
        [0, 0, Water.FRESH, Water.FRESH, 0]
    );

    assert.deepEqual(z, original);
    assert.deepEqual(ocean, fixedOceanMask(original));

    assert.equal(result.stats.freshLakes, 1);
    assert.ok(result.stats.generatedLakeKm2 > 0);

    for (let i = 0; i < z.length; i++) {
        if (result.lake[i]) {
            assert.ok(result.lakeLevel[i] > z[i]);
        }
    }
});

test("discharge-dependent lake rejection uses virtual drainage", () => {
    const { z, original, result } = simulate(
        [-5, 1, 0.7, 0.65, 1.2],
        {
            finish: {
                lakeKeepKm2: 1e12
            }
        }
    );

    assertDry(result);
    assert.deepEqual(z, original);

    assert.equal(result.stats.cutCells, 0);
    assert.ok(result.stats.virtualCutOperations > 0);
    assert.ok(result.stats.virtualCutMaxMeters > 0);
    assert.ok(result.stats.toSeaShare > 0.99);
});

test("ordinary hydrology still physically excavates drainage channels", () => {
    const values = [-5, 1, 0.7, 0.65, 1.2];

    const finish = {
        lakeKeepKm2: 1e12
    };

    const preserved = simulate(values, { finish });

    const ordinary = simulate(values, {
        preserveTerrain: false,
        finish
    });

    assert.deepEqual(preserved.z, preserved.original);
    assert.notDeepEqual(ordinary.z, ordinary.original);

    assert.deepEqual(
        preserved.result.lake,
        ordinary.result.lake
    );

    assert.deepEqual(
        preserved.result.q,
        ordinary.result.q
    );

    assert.ok(ordinary.result.stats.cutCells > 0);
});

test("a basin without runoff does not acquire a generated lake", () => {
    const { z, original, result } = simulate(
        [-5, 1, 0.7, 0.65, 1.2],
        {
            runoff: 0
        }
    );

    assertDry(result);
    assert.deepEqual(z, original);
});
