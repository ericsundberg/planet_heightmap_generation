const TERRAIN_CONTROLS = {
    terrainWarp: 'sTw',
    smoothing: 'sS',
    ridgeSharpening: 'sRs',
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
        for (const id of Object.values(TERRAIN_CONTROLS)) {
            get(id).disabled = preserve.checked;
        }
    }

    function read() {
        const settings = {
            preserveInitialTerrain: preserve.checked
        };

        for (const [key, id] of Object.entries(TERRAIN_CONTROLS)) {
            settings[key] = preserve.checked ? 0 : Number(get(id).value);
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