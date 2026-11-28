export function fixedOceanMask(z) {
    return Uint8Array.from(z, value => value <= 0 ? 1 : 0);
}

export function assertPreservedElevations(original, finished) {
    if (original.length !== finished.length) {
        throw new Error('Preserved terrain has an unexpected number of cells');
    }

    for (let i = 0; i < original.length; i++) {
        if (!Number.isFinite(original[i]) || !Object.is(original[i], finished[i])) {
            throw new Error(`Terrain preservation failed at cell ${i}`);
        }
    }

    return {
        cellsChecked: original.length,
        cellsChanged: 0,
        maxChangeMeters: 0
    };
}
