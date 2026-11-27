
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeImportOptions } from '../../js/heightmap-import/config.js';
import { createHeightmapDecoder } from '../../js/heightmap-import/elevation.js';
import { sampleHeightmap } from '../../js/heightmap-import/sampling.js';
import { elevToHeightKm } from '../../js/color-map.js';

const meters = raw => elevToHeightKm(raw) * 1000;

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) <= 1, `${actual} m differs from ${expected} m`);
}

// Frozen v3.0.1 reference, for regression checks only.
const oldDecode = v => v < 1 ? -0.5 : Math.sqrt((v - 1) / 254);

function oldSample(pixels, imgW, imgH, px, py) {
    py = Math.max(0, Math.min(py, imgH - 1));

    const x0 = Math.floor(px), y0 = Math.floor(py);
    const x1 = (x0 + 1) % imgW, y1 = Math.min(y0 + 1, imgH - 1);
    const fx = px - x0, fy = py - y0;
    const xa = ((x0 % imgW) + imgW) % imgW;

    return pixels[y0 * imgW + xa] * (1 - fx) * (1 - fy) +
        pixels[y0 * imgW + x1] * fx * (1 - fy) +
        pixels[y1 * imgW + xa] * (1 - fx) * fy +
        pixels[y1 * imgW + x1] * fx * fy;
}

function oldMeshSample(mesh, r_xyz, image, imgW, imgH) {
    const elev = new Float32Array(mesh.numRegions);

    for (let r = 0; r < mesh.numRegions; r++) {
        const x = r_xyz[3 * r], y = r_xyz[3 * r + 1], z = r_xyz[3 * r + 2];
        const lat = Math.asin(Math.max(-1, Math.min(1, y)));
        const lon = Math.atan2(x, z);

        elev[r] = oldDecode(oldSample(
            image, imgW, imgH,
            (lon / Math.PI + 1) * 0.5 * imgW,
            (0.5 - lat / Math.PI) * imgH
        ));
    }

    return elev;
}

function spherePoints(n) {
    const xyz = new Float32Array(n * 3);

    for (let r = 0; r < n; r++) {
        const y = 1 - 2 * r / (n - 1);
        const lon = r * Math.PI * (3 - Math.sqrt(5));
        const radius = Math.sqrt(1 - y * y);

        xyz.set([
            radius * Math.sin(lon),
            y,
            radius * Math.cos(lon)
        ], r * 3);
    }

    return xyz;
}

const options = {
    mode: 'linear',
    seaLevel: 127,
    maxElevationMeters: 4000
};

test('default options preserve v3.0.1', () => {
    assert.deepEqual(normalizeImportOptions(), {
        mode: 'legacy',
        seaLevel: 1,
        maxElevationMeters: 6000
    });

    const decode = createHeightmapDecoder();

    for (let i = 0; i <= 1020; i++) {
        assert.equal(decode(i / 4), oldDecode(i / 4));
    }

    assert.equal(decode(1), 0);
});

test('legacy supports an adjustable threshold while retaining the same curve', () => {
    const decode = createHeightmapDecoder({
        mode: 'legacy',
        seaLevel: 127
    });

    assert.equal(decode(126.5), -0.5);
    assert.equal(decode(127), 0);
    assert.equal(decode(191), Math.sqrt(0.5));
    assert.equal(decode(255), 1);
});

test('linear encoding uses physical metres and a configurable maximum', () => {
    const decode = createHeightmapDecoder(options);

    near(meters(decode(0)), -5000);
    near(meters(decode(127)), -5000);
    assert.ok(decode(127.001) > 0);

    near(meters(decode(159)), 1000);
    near(meters(decode(191)), 2000);
    near(meters(decode(255)), 4000);

    const blackOcean = createHeightmapDecoder({ mode: 'linear' });

    assert.ok(blackOcean(1) > 0);
    near(meters(blackOcean(255)), 6000);
});

test('both modes stay monotonic and handle threshold extremes', () => {
    for (const mode of ['legacy', 'linear']) {
        for (const seaLevel of [0, 1, 127, 254]) {
            const decode = createHeightmapDecoder({ mode, seaLevel });
            let last = -Infinity;

            for (let i = 0; i <= 1020; i++) {
                const v = i / 4;
                const raw = decode(v);

                assert.ok(raw >= last);
                assert.equal(raw > 0, v > seaLevel);

                last = raw;
            }
        }
    }
});

test('invalid options and samples are rejected', () => {
    const invalidOptions = [
        null,
        [],
        'linear',
        { mode: 'bathymetric' },
        { seaLevel: -1 },
        { seaLevel: 255 },
        { seaLevel: 1.5 },
        { seaLevel: '127' },
        { mode: 'linear', maxElevationMeters: 0 },
        { mode: 'linear', maxElevationMeters: 8849 },
        { mode: 'linear', maxElevationMeters: NaN },
        { mode: 'linear', maxElevationMeters: '4000' },
        { maxElevationMeters: 4000 }
    ];

    for (const invalid of invalidOptions) {
        assert.throws(() => createHeightmapDecoder(invalid));
    }

    for (const invalid of [-1, 256, NaN, Infinity, '100']) {
        assert.throws(() => createHeightmapDecoder()(invalid), RangeError);
    }
});

test('default mesh sampling exactly reproduces the original Float32 elevations', () => {
    const mesh = { numRegions: 4096 };
    const xyz = spherePoints(mesh.numRegions);

    const raster = Uint8Array.from(
        { length: 32 * 16 },
        (_, i) => (i * 83 + (i % 7) * 13) % 256
    );

    const rasters = [
        raster,
        new Uint8Array(512),
        new Uint8Array(512).fill(255)
    ];

    for (const image of rasters) {
        assert.deepEqual(
            sampleHeightmap(mesh, xyz, image, 32, 16),
            oldMeshSample(mesh, xyz, image, 32, 16)
        );
    }
});

test('mesh sampling honors encoding, wraps the seam, and handles the poles', () => {
    const mesh = { numRegions: 4 };

    const xyz = new Float32Array([
        0, 0, -1,
        -0, 0, -1,
        0, 1, 0,
        0, -1, 0
    ]);

    const image = new Uint8Array([
        0, 127, 191, 255,
        0, 127, 191, 255
    ]);

    const raw = sampleHeightmap(mesh, xyz, image, 4, 2, options);

    assert.equal(raw[0], raw[1]);
    assert.equal(raw[0], -0.5);

    near(meters(raw[2]), 2000);
    near(meters(raw[3]), 2000);
});

test('malformed raster dimensions and buffers are rejected', () => {
    const mesh = { numRegions: 2 };
    const xyz = spherePoints(2);

    const invalidRasters = [
        [new Uint8Array(8), 3, 2],
        [new Uint16Array(8), 4, 2],
        [new Uint8Array(0), 0, 0],
        [new Uint8Array(8), 4.5, 2],
        [null, 4, 2]
    ];

    for (const [image, width, height] of invalidRasters) {
        assert.throws(
            () => sampleHeightmap(mesh, xyz, image, width, height),
            RangeError
        );
    }
});
