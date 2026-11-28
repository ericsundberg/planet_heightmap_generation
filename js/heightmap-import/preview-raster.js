import { MAX_LAND_METERS } from './config.js';

export function samplePreview({ gray, width, height }) {
    const scale = Math.min(400 / width, 400 / height, 1);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const samples = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        const row = Math.floor((y + 0.5) * height / h) * width;
        for (let x = 0; x < w; x++) {
            const col = Math.floor((x + 0.5) * width / w);
            samples[y * w + x] = gray[row + col];
        }
    }
    return { samples, width: w, height: h };
}

export function previewColor(value, metres, mode) {
    if (mode === 'source') return [value, value, value];
    if (metres <= 0) return [54, 93, 128];
    if (mode === 'mask') return [233, 217, 168];
    const shade = Math.round(70 + 185 * Math.min(metres / MAX_LAND_METERS, 1));
    return [shade, shade, shade];
}

export function renderPreview(canvas, preview, elevations, mode) {
    const { samples, width, height } = preview;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Preview canvas unavailable');
    const image = context.createImageData(width, height);
    const colors = Array.from(elevations, (m, v) => previewColor(v, m, mode));
    for (let i = 0; i < samples.length; i++) {
        image.data.set(colors[samples[i]], i * 4);
        image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
}