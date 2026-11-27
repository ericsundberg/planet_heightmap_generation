
// Sample the equirectangular image onto the existing Y-up sphere mesh.
import { createHeightmapDecoder } from './elevation.js';

function validateRaster(image, width, height) {
    if (!(image instanceof Uint8Array) || !Number.isSafeInteger(width) ||
        !Number.isSafeInteger(height) || width < 1 || height < 1 ||
        !Number.isSafeInteger(width * height) || image.length !== width * height) {
        throw new RangeError('Invalid 8-bit heightmap dimensions or pixel buffer.');
    }
}

/** The original worker's bilinear interpolation and longitude wrapping. */
function sampleBilinear(pixels, imgW, imgH, px, py) {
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

export function sampleHeightmap(mesh, r_xyz, image, imgW, imgH, options) {
    validateRaster(image, imgW, imgH);

    const decode = createHeightmapDecoder(options);
    const elev = new Float32Array(mesh.numRegions);

    for (let r = 0; r < mesh.numRegions; r++) {
        const x = r_xyz[3 * r], y = r_xyz[3 * r + 1], z = r_xyz[3 * r + 2];
        const lat = Math.asin(Math.max(-1, Math.min(1, y)));
        const lon = Math.atan2(x, z);

        const px = (lon / Math.PI + 1) * 0.5 * imgW;
        const py = (0.5 - lat / Math.PI) * imgH;

        const value = sampleBilinear(image, imgW, imgH, px, py);

        // Floating-point rounding can place a valid byte sample just above 255.
        elev[r] = decode(Math.max(0, Math.min(255, value)));
    }

    return elev;
}
