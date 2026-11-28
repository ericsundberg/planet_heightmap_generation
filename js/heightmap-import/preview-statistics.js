import { createHeightmapDecoder } from './elevation.js';
import { elevToHeightKm } from '../color-map.js';

export function buildWeightedHistogram({ gray, width, height }) {
    if (!(gray instanceof Uint8Array) || !Number.isSafeInteger(width) ||
        !Number.isSafeInteger(height) || width < 1 || height < 1 ||
        gray.length !== width * height) throw new RangeError('Invalid raster');

    const histogram = new Float64Array(256);
    for (let y = 0; y < height; y++) {
        const weight = Math.sin(Math.PI * (y + 0.5) / height);
        const end = (y + 1) * width;
        for (let i = y * width; i < end; i++) histogram[gray[i]] += weight;
    }
    return histogram;
}

export function elevationTable(options) {
    const decode = createHeightmapDecoder(options);
    return Float64Array.from({ length: 256 }, (_, value) =>
        1000 * elevToHeightKm(decode(value)));
}

export function summarizeHeightmap(histogram, elevations) {
    let total = 0, land = 0, sum = 0, minimum = Infinity, maximum = -Infinity;
    for (let value = 0; value < 256; value++) {
        const weight = histogram[value], metres = elevations[value];
        total += weight;
        if (!weight || metres <= 0) continue;
        land += weight;
        sum += weight * metres;
        minimum = Math.min(minimum, metres);
        maximum = Math.max(maximum, metres);
    }
    const landPercent = 100 * land / total;
    return {
        landPercent, waterPercent: 100 - landPercent,
        minimum: land ? minimum : null,
        maximum: land ? maximum : null,
        mean: land ? sum / land : null
    };
}