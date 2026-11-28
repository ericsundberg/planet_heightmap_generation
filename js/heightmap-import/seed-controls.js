import { DEFAULT_IMPORT_SEED, MAX_IMPORT_SEED, validateImportSeed, randomImportSeed } from './seed.js';

export function initImportSeedControls(root = document) {
    const field = root.getElementById('heightmapSeed');
    const randomize = root.getElementById('heightmapRandomSeed');
    const applied = root.getElementById('heightmapAppliedSeed');
    field.max = String(MAX_IMPORT_SEED);
    field.value = String(DEFAULT_IMPORT_SEED);

    function read() {
        if (!field.reportValidity()) return null;
        return validateImportSeed(field.valueAsNumber);
    }

    function markApplied(seed) {
        applied.textContent = `Applied seed: ${validateImportSeed(seed)}`;
    }

    randomize.addEventListener('click', () => {
        field.value = String(randomImportSeed(field.valueAsNumber));
    });
    return { read, markApplied };
}