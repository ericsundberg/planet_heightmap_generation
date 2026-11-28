import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildWeightedHistogram, elevationTable, summarizeHeightmap } from '../../js/heightmap-import/preview-statistics.js';
import { samplePreview, previewColor, renderPreview } from '../../js/heightmap-import/preview-raster.js';

const raster = (values, width, height) => ({ gray: Uint8Array.from(values), width, height });
const options = { mode: 'legacy', seaLevel: 15, maxElevationMeters: 6000 };
const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) < tolerance);

test('latitude weighting gives equatorial pixels more area', () => {
    const histogram = buildWeightedHistogram(raster([0, 255, 0], 1, 3));
    const stats = summarizeHeightmap(histogram, elevationTable(options));
    close(stats.landPercent, 50);
    close(stats.waterPercent, 50);
    close(stats.mean, 6000);
});

test('threshold equality is water in either encoding', () => {
    const histogram = buildWeightedHistogram(raster([0, 15, 16, 255], 4, 1));
    for (const mode of ['legacy', 'linear']) {
        const elevations = elevationTable({ ...options, mode });
        const stats = summarizeHeightmap(histogram, elevations);
        close(stats.landPercent, 50);
        close(stats.minimum, elevations[16]);
        close(stats.maximum, 6000);
        close(stats.mean, (elevations[16] + 6000) / 2);
        assert.ok(elevations[15] <= 0);
    }
});

test('water-only and land-only sources are handled', () => {
    const elevations = elevationTable(options);
    const water = summarizeHeightmap(buildWeightedHistogram(raster([0, 15], 2, 1)), elevations);
    assert.deepEqual(water, { landPercent: 0, waterPercent: 100, minimum: null, maximum: null, mean: null });
    const land = summarizeHeightmap(buildWeightedHistogram(raster([255], 1, 1)), elevations);
    close(land.landPercent, 100);
    close(land.mean, 6000);
});

test('changing linear maximum rescales heights but not land coverage', () => {
    const histogram = buildWeightedHistogram(raster([0, 135, 255], 3, 1));
    const a = summarizeHeightmap(histogram, elevationTable({ ...options, mode: 'linear' }));
    const b = summarizeHeightmap(histogram, elevationTable({ ...options, mode: 'linear', maxElevationMeters: 3000 }));
    close(a.landPercent, b.landPercent);
    close(b.maximum, 3000, 1);
    close(b.mean, a.mean / 2, 1);
});

test('preview is bounded and nearest sampling does not invent grey values', () => {
    const source = { gray: Uint8Array.from({ length: 1600 }, (_, i) => i % 2 ? 255 : 0), width: 800, height: 2 };
    const preview = samplePreview(source);
    assert.equal(preview.width, 400);
    assert.equal(preview.height, 1);
    assert.ok(preview.samples.every(v => v === 0 || v === 255));
    assert.throws(() => buildWeightedHistogram(raster([0], 2, 1)), RangeError);
});

test('preview modes render opaque and distinguish land from water', () => {
    assert.deepEqual(previewColor(15, 0, 'source'), [15, 15, 15]);
    assert.deepEqual(previewColor(15, 0, 'mask'), [54, 93, 128]);
    assert.deepEqual(previewColor(255, 6000, 'elevation'), [255, 255, 255]);
    let drawn;
    const context = {
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: image => { drawn = image.data; }
    };
    const canvas = { getContext: () => context };
    renderPreview(canvas, samplePreview(raster([15, 255], 2, 1)), elevationTable(options), 'mask');
    assert.deepEqual([...drawn], [54, 93, 128, 255, 233, 217, 168, 255]);
});

test('preview follows raster and settings changes without stale results', async t => {
    const { initHeightmapPreview } = await import('../../js/heightmap-import/preview.js');
    const fields = Object.fromEntries([
        'heightmapPreviewPanel', 'importPreview', 'heightmapPreviewMode',
        'heightmapPreviewLegend', 'heightmapPreviewStats', 'heightmapFile',
        'heightmapSeaLevel', 'heightmapSeaInput', 'heightmapMaximum', 'heightmapMode'
    ].map(id => [id, Object.assign(new EventTarget(), { hidden: false, style: {}, textContent: '' })]));
    fields.heightmapPreviewMode.value = 'mask';
    fields.importPreview.getContext = () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {}
    });
    const queue = [];
    const oldFrame = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = fn => queue.push(fn);
    t.after(() => {
        if (oldFrame === undefined) delete globalThis.requestAnimationFrame;
        else globalThis.requestAnimationFrame = oldFrame;
    });
    const flush = () => { while (queue.length) queue.shift()(); };
    let current = raster([0, 20, 255], 3, 1), settings = options;
    const controls = { read(report) { assert.equal(report, false); return settings; } };
    initHeightmapPreview({ root: { getElementById: id => fields[id] }, getRaster: () => current, controls });
    flush();
    assert.match(fields.heightmapPreviewStats.textContent, /Land 66\.67%/);
    settings = { ...options, seaLevel: 20 };
    fields.heightmapSeaInput.dispatchEvent(new Event('input'));
    fields.heightmapSeaLevel.dispatchEvent(new Event('input'));
    assert.equal(queue.length, 1);
    flush();
    assert.match(fields.heightmapPreviewStats.textContent, /Land 33\.33%/);
    settings = null;
    fields.heightmapSeaInput.dispatchEvent(new Event('input'));
    flush();
    assert.equal(fields.heightmapPreviewStats.textContent, '');
    assert.equal(fields.importPreview.style.display, 'none');
    current = null;
    fields.heightmapFile.dispatchEvent(new Event('heightmap-raster-change'));
    assert.equal(fields.heightmapPreviewPanel.hidden, true);
    flush();
});