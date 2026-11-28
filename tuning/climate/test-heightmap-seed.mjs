import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SEED_MAX } from '../../js/planet-code.js';
import { makeRng } from '../../js/rng.js';
import { generateFibonacciSphere } from '../../js/sphere-mesh.js';
import { sampleHeightmap } from '../../js/heightmap-import/sampling.js';
import { DEFAULT_IMPORT_SEED, MAX_IMPORT_SEED, validateImportSeed, randomImportSeed } from '../../js/heightmap-import/seed.js';
import { initImportSeedControls } from '../../js/heightmap-import/seed-controls.js';

test('default and boundary seeds are valid', () => {
    assert.equal(DEFAULT_IMPORT_SEED, 1234);
    assert.equal(MAX_IMPORT_SEED, SEED_MAX - 1);
    assert.equal(validateImportSeed(), 1234);
    assert.equal(validateImportSeed(0), 0);
    assert.equal(validateImportSeed(MAX_IMPORT_SEED), MAX_IMPORT_SEED);
});

test('invalid explicit seeds are rejected', () => {
    for (const seed of [null, '', '1234', -1, 1.5, NaN, Infinity, SEED_MAX]) {
        assert.throws(() => validateImportSeed(seed), RangeError);
    }
});

test('randomization stays in range and changes the previous seed', () => {
    assert.equal(randomImportSeed(-1, () => 0), 0);
    assert.equal(randomImportSeed(0, () => 0), 1);
    assert.equal(randomImportSeed(-1, () => 1 - Number.EPSILON), MAX_IMPORT_SEED);
    assert.equal(randomImportSeed(MAX_IMPORT_SEED, () => 1 - Number.EPSILON), 0);
});

test('seed controls distinguish pending and applied values', () => {
    const field = {
        value: '', max: '',
        get valueAsNumber() { return this.value.trim() ? Number(this.value) : NaN; },
        reportValidity() {
            const n = this.valueAsNumber;
            return Number.isInteger(n) && n >= 0 && n <= Number(this.max);
        }
    };
    const randomize = new EventTarget();
    const applied = { textContent: 'Applied seed: —' };
    const fields = {
        heightmapSeed: field,
        heightmapRandomSeed: randomize,
        heightmapAppliedSeed: applied
    };
    const controls = initImportSeedControls({
        getElementById: id => fields[id]
    });

    assert.equal(controls.read(), 1234);
    controls.markApplied(1234);

    field.value = '0';

    assert.equal(controls.read(), 0);
    assert.equal(applied.textContent, 'Applied seed: 1234');

    for (const invalid of ['', '-1', '1.5', String(SEED_MAX)]) {
        field.value = invalid;
        assert.equal(controls.read(), null);
    }

    field.value = '1234';
    randomize.dispatchEvent(new Event('click'));

    assert.notEqual(controls.read(), 1234);
    assert.equal(applied.textContent, 'Applied seed: 1234');

    controls.markApplied(0);

    assert.equal(applied.textContent, 'Applied seed: 0');
});

function sampledTerrain(seed) {
    const n = 4096;
    const xyz = generateFibonacciSphere(n, 0.75, makeRng(validateImportSeed(seed)));
    const pixels = Uint8Array.of(0, 20, 100, 255, 64, 15, 200, 35);
    const elevation = sampleHeightmap({ numRegions: n }, xyz, pixels, 4, 2, {
        mode: 'legacy', seaLevel: 15, maxElevationMeters: 6000
    });
    return { xyz, elevation };
}

test('same seed reproduces sphere positions and sampled elevations exactly', () => {
    assert.deepEqual(sampledTerrain(1234), sampledTerrain(1234));
    assert.deepEqual(sampledTerrain(), sampledTerrain(1234));
    assert.deepEqual(sampledTerrain(0), sampledTerrain(0));
});

test('different seeds change sphere positions and sampled elevations', () => {
    const a = sampledTerrain(1234), b = sampledTerrain(1235);
    assert.notDeepEqual(a.xyz, b.xyz);
    assert.notDeepEqual(a.elevation, b.elevation);
});