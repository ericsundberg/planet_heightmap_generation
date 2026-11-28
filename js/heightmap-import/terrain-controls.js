const INITIAL_CONTROLS = {
    terrainWarp: 'sTw',
    smoothing: 'sS',
    ridgeSharpening: 'sRs'
};

const EROSION_CONTROLS = {
    glacialErosion: 'sGl',
    hydraulicErosion: 'sHEr',
    thermalErosion: 'sTEr'
};

export function initTerrainControls({
    root = document,
    onChange = () => {}
} = {}) {
    const get = id => root.getElementById(id);
    const preserve = get('heightmapPreserveInitial');

    preserve.checked = preserve.defaultChecked;

    function sync() {
        for (const id of Object.values(INITIAL_CONTROLS)) {
            get(id).disabled = preserve.checked;
        }
    }

    function read() {
        const settings = {
            preserveInitialTerrain: preserve.checked
        };

        for (const [key, id] of Object.entries(INITIAL_CONTROLS)) {
            settings[key] = preserve.checked ? 0 : Number(get(id).value);
        }

        for (const [key, id] of Object.entries(EROSION_CONTROLS)) {
            settings[key] = Number(get(id).value);
        }

        return settings;
    }

    preserve.addEventListener('change', () => {
        sync();
        onChange();
    });

    sync();

    return { read };
}