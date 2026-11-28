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

export function fixedBasinBalance(cells, z, deficit, inflow, spill) {
    const ordered = [...cells].sort((a, b) => z[a] - z[b]);
    const floor = z[ordered[0]];
    const full = ordered.reduce((sum, c) => sum + deficit(c), 0);

    if (!(inflow > 0)) {
        return { level: floor, outflow: 0, terminal: true };
    }

    if (inflow >= full) {
        return { level: spill, outflow: inflow - full, terminal: false };
    }

    let spent = 0, level = floor;

    for (let i = 0; i < ordered.length;) {
        const height = z[ordered[i]];
        let cost = 0, j = i;

        while (j < ordered.length && z[ordered[j]] === height) {
            cost += deficit(ordered[j++]);
        }

        if (spent + cost > inflow) break;

        spent += cost;
        const next = j < ordered.length ? z[ordered[j]] : spill;
        level = Math.min(spill, next, height + 0.00001);
        i = j;
    }

    return { level, outflow: 0, terminal: true };
}