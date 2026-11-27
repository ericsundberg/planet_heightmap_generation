
 // Validated settings for the current 8-bit import path.
export const MAX_LAND_METERS = 6000;
export const OCEAN_ELEVATION = -0.5;

export function normalizeImportOptions(options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new TypeError('Heightmap encoding settings must be an object.');
    }

    const {
        mode = 'legacy',
        seaLevel = mode === 'legacy' ? 1 : 0,
        maxElevationMeters = MAX_LAND_METERS
    } = options;

    if (mode !== 'legacy' && mode !== 'linear') {
        throw new RangeError('Heightmap encoding must be legacy or linear.');
    }

    if (!Number.isInteger(seaLevel) || seaLevel < 0 || seaLevel > 254) {
        throw new RangeError('Sea level must be an integer from 0 to 254.');
    }

    if (!Number.isFinite(maxElevationMeters) || maxElevationMeters < 1 ||
        maxElevationMeters > MAX_LAND_METERS) {
        throw new RangeError('Maximum elevation must be between 1 and 6000 metres.');
    }

    if (mode === 'legacy' && maxElevationMeters !== MAX_LAND_METERS) {
        throw new RangeError('Legacy encoding requires a maximum elevation of 6000 metres.');
    }

    return { mode, seaLevel, maxElevationMeters };
}
