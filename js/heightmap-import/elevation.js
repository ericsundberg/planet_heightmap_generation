
// Convert grayscale samples to Orogen's raw mesh elevation, not kilometres.
import { heightKmToElev } from '../color-map.js';
import { normalizeImportOptions, OCEAN_ELEVATION } from './config.js';

export function createHeightmapDecoder(options) {
    const { mode, seaLevel, maxElevationMeters } = normalizeImportOptions(options);
    const range = 255 - seaLevel;

    return (value) => {
        if (!Number.isFinite(value) || value < 0 || value > 255) {
            throw new RangeError('Grayscale sample must be between 0 and 255.');
        }

        if (value < seaLevel) return OCEAN_ELEVATION;

        if (value === seaLevel) {
            // Preserve the original zero-height boundary in legacy mode.
            return mode === 'legacy' ? 0 : OCEAN_ELEVATION;
        }

        const fraction = (value - seaLevel) / range;

        return mode === 'legacy'
            ? Math.sqrt(fraction)
            : heightKmToElev(fraction * maxElevationMeters / 1000);
    };
}
