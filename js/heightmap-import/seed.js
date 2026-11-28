import { SEED_MAX } from '../planet-code.js';

export const DEFAULT_IMPORT_SEED = 1234;
export const MAX_IMPORT_SEED = SEED_MAX - 1;

export function validateImportSeed(seed = DEFAULT_IMPORT_SEED) {
    if (!Number.isInteger(seed) || seed < 0 || seed > MAX_IMPORT_SEED) {
        throw new RangeError(`Import seed must be an integer from 0 to ${MAX_IMPORT_SEED}.`);
    }
    return seed;
}

export function randomImportSeed(previous, random = Math.random) {
    const candidate = Math.floor(random() * SEED_MAX);
    return validateImportSeed(candidate === previous ? (candidate + 1) % SEED_MAX : candidate);
}