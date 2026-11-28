import { buildWeightedHistogram, elevationTable, summarizeHeightmap } from './preview-statistics.js';
import { samplePreview, renderPreview } from './preview-raster.js';

const LEGENDS = {
    source: 'Decoded grayscale (0–255).',
    mask: 'Blue: water. Pale tan: land.',
    elevation: 'Blue: water. Dark grey (0 m) to white (6,000 m).'
};

function metres(value) {
    if (value === null) return '—';
    return value > 0 && value < 1 ? '<1 m' : `${Math.round(value).toLocaleString()} m`;
}

function formatStats(s) {
    return `Land ${s.landPercent.toFixed(2)}% · Water ${s.waterPercent.toFixed(2)}%\n` +
        `Land elevation: min ${metres(s.minimum)} · max ${metres(s.maximum)}\n` +
        `Mean land elevation: ${metres(s.mean)}`;
}

export function initHeightmapPreview({ root = document, getRaster, controls }) {
    const get = id => root.getElementById(id);
    const panel = get('heightmapPreviewPanel'), canvas = get('importPreview');
    const mode = get('heightmapPreviewMode'), legend = get('heightmapPreviewLegend');
    const stats = get('heightmapPreviewStats');
    let raster = null, histogram = null, preview = null, pending = false;

    function refresh() {
        pending = false;
        panel.hidden = !raster;
        if (!raster) return;
        const options = controls.read(false);
        stats.textContent = '';
        canvas.style.display = 'none';
        if (!options) {
            legend.textContent = 'Enter valid elevation settings to update the preview.';
            return;
        }
        try {
            const elevations = elevationTable(options);
            const s = summarizeHeightmap(histogram, elevations);
            renderPreview(canvas, preview, elevations, mode.value);
            canvas.style.display = 'block';
            legend.textContent = LEGENDS[mode.value];
            stats.textContent = formatStats(s);
        } catch (error) {
            console.error('[heightmap] preview failed:', error);
            legend.textContent = 'Preview unavailable. The image can still be imported.';
        }
    }

    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(refresh);
    }

    function updateRaster() {
        raster = getRaster();
        histogram = preview = null;
        panel.hidden = !raster;
        if (raster) {
            try {
                histogram = buildWeightedHistogram(raster);
                preview = samplePreview(raster);
            } catch (error) {
                console.error('[heightmap] preview preparation failed:', error);
            }
        }
        schedule();
    }

    get('heightmapFile').addEventListener('heightmap-raster-change', updateRaster);
    for (const id of ['heightmapSeaLevel', 'heightmapSeaInput', 'heightmapMaximum']) {
        get(id).addEventListener('input', schedule);
    }
    get('heightmapMode').addEventListener('change', schedule);
    mode.addEventListener('change', schedule);
    updateRaster();
}