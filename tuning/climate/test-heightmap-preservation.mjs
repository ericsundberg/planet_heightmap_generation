import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shapeImported } from '../../js/heightmap-import/shape.js';
import { initTerrainControls } from '../../js/heightmap-import/terrain-controls.js';

import {
    applyDetailNoise,
    applySoilCreep
} from '../../js/terrain-post.js';

import {
    DETAIL_NOISE_DAMPEN_STRENGTH
} from '../../js/terrain-config.js';

function terrain() {
    return {
        mesh: {
            numRegions: 3,
            adjOffset: Int32Array.of(0, 2, 4, 6),
            adjList: Int32Array.of(1, 2, 0, 2, 0, 1)
        },
        xyz: Float32Array.of(
            1, 0, 0,
            0, 1, 0,
            0, 0, 1
        ),
        elev: Float32Array.of(-0.5, 0.3, 0.7)
    };
}

test('preservation leaves every sampled elevation unchanged', () => {
    const { mesh, xyz, elev } = terrain();
    const original = elev.slice();

    shapeImported(mesh, xyz, elev, {
        preserveInitialTerrain: true,
        terrainWarp: 1,
        smoothing: 1,
        ridgeSharpening: 1
    }, 1234);

    assert.deepEqual(elev, original);
});

test('disabled preservation retains original default shaping', () => {
    const { mesh, xyz, elev } = terrain();
    const expected = elev.slice();
    const original = elev.slice();

    const sea = Uint8Array.from(
        expected,
        value => value <= 0 ? 1 : 0
    );

    applyDetailNoise(mesh, xyz, expected, sea, 1234, {
        dampenField: null,
        dampenStrength: DETAIL_NOISE_DAMPEN_STRENGTH,
        amplitudeField: null
    });

    applySoilCreep(mesh, expected, sea, 3, 0.1125);

    shapeImported(mesh, xyz, elev, {
        preserveInitialTerrain: false,
        terrainWarp: 0,
        smoothing: 0,
        ridgeSharpening: 0
    }, 1234);

    assert.deepEqual(elev, expected);
    assert.notDeepEqual(elev, original);
});

test('omitted preservation setting retains legacy behavior', () => {
    const a = terrain();
    const b = terrain();

    shapeImported(a.mesh, a.xyz, a.elev, {}, 1234);

    shapeImported(b.mesh, b.xyz, b.elev, {
        preserveInitialTerrain: false
    }, 1234);

    assert.deepEqual(a.elev, b.elev);
});

function fixture() {
    const preserve = Object.assign(new EventTarget(), {
        checked: false,
        defaultChecked: true
    });

    const fields = {
        heightmapPreserveInitial: preserve
    };

    for (const id of ['sTw', 'sS', 'sRs', 'sGl', 'sHEr', 'sTEr']) {
        fields[id] = {
            value: '0.5',
            disabled: false
        };
    }

    let changes = 0;

    const controls = initTerrainControls({
        root: {
            getElementById: id => fields[id]
        },
        onChange: () => { changes++; }
    });

    return {
        controls,
        fields,
        preserve,
        changes: () => changes
    };
}

test('default preservation disables initial sculpting only', () => {
    const { controls, fields } = fixture();

    assert.equal(fields.sTw.disabled, true);
    assert.equal(fields.sS.disabled, true);
    assert.equal(fields.sRs.disabled, true);

    assert.equal(fields.sGl.disabled, false);
    assert.equal(fields.sHEr.disabled, false);
    assert.equal(fields.sTEr.disabled, false);

    assert.deepEqual(controls.read(), {
        preserveInitialTerrain: true,
        terrainWarp: 0,
        smoothing: 0,
        ridgeSharpening: 0,
        glacialErosion: 0.5,
        hydraulicErosion: 0.5,
        thermalErosion: 0.5
    });
});

test('disabling preservation restores selected sculpting values', () => {
    const { controls, fields, preserve, changes } = fixture();

    preserve.checked = false;
    preserve.dispatchEvent(new Event('change'));

    assert.equal(changes(), 1);
    assert.equal(fields.sTw.disabled, false);
    assert.equal(fields.sS.disabled, false);
    assert.equal(fields.sRs.disabled, false);

    assert.equal(controls.read().terrainWarp, 0.5);
    assert.equal(controls.read().smoothing, 0.5);
    assert.equal(controls.read().ridgeSharpening, 0.5);

    preserve.checked = true;
    preserve.dispatchEvent(new Event('change'));

    assert.equal(controls.read().terrainWarp, 0);
    assert.equal(fields.sTw.value, '0.5');
});