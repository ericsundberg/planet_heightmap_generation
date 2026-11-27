import { normalizeImportOptions, MAX_LAND_METERS } from './config.js';

const DEFAULT_SEA_LEVEL = 15;

export function initHeightmapControls(root = document) {
    const mode = root.getElementById('heightmapMode');
    const sea = root.getElementById('heightmapSeaLevel');
    const seaInput = root.getElementById('heightmapSeaInput');
    const maximum = root.getElementById('heightmapMaximum');

    function updateMode() {
        maximum.value = String(MAX_LAND_METERS);
        maximum.disabled = mode.value === 'legacy';
    }

    function read() {
        if (!seaInput.reportValidity()) return null;
        if (!maximum.disabled && !maximum.reportValidity()) return null;
        return normalizeImportOptions({
            mode: mode.value,
            seaLevel: seaInput.valueAsNumber,
            maxElevationMeters: maximum.disabled ? MAX_LAND_METERS : maximum.valueAsNumber
        });
    }

    sea.value = String(DEFAULT_SEA_LEVEL);
    seaInput.value = sea.value;
    sea.addEventListener('input', () => { seaInput.value = sea.value; });
    seaInput.addEventListener('input', () => {
        if (seaInput.validity.valid) sea.value = seaInput.value;
    });
    mode.addEventListener('change', updateMode);
    updateMode();
    return { read };
}