import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initHeightmapControls } from '../../js/heightmap-import/controls.js';

class Field extends EventTarget {
    constructor(value, min = 0, max = 254) {
        super();
        Object.assign(this, { value, min, max, disabled: false });
    }

    get valueAsNumber() {
        return this.value.trim() ? Number(this.value) : NaN;
    }

    get validity() {
        const n = this.valueAsNumber;
        return {
            valid: Number.isInteger(n) && n >= this.min && n <= this.max
        };
    }

    reportValidity() {
        return this.validity.valid;
    }

    change(value, event = 'input') {
        this.value = value;
        this.dispatchEvent(new Event(event));
    }
}

function fixture() {
    const mode = new Field('legacy');
    const sea = new Field('1');
    const seaInput = new Field('1');
    const maximum = new Field('6000', 1, 6000);

    const fields = {
        heightmapMode: mode,
        heightmapSeaLevel: sea,
        heightmapSeaInput: seaInput,
        heightmapMaximum: maximum
    };

    const controls = initHeightmapControls({
        getElementById: id => fields[id]
    });

    return { mode, sea, seaInput, maximum, controls };
}

test('page default is 15 while legacy maximum stays locked', () => {
    const { sea, seaInput, maximum, controls } = fixture();

    assert.equal(sea.value, '15');
    assert.equal(seaInput.value, '15');
    assert.equal(maximum.disabled, true);
    assert.deepEqual(controls.read(), {
        mode: 'legacy',
        seaLevel: 15,
        maxElevationMeters: 6000
    });
});

test('slider and numeric field synchronize in both directions', () => {
    const { sea, seaInput, controls } = fixture();

    sea.change('21');
    assert.equal(seaInput.value, '21');

    seaInput.change('0');
    assert.equal(sea.value, '0');

    seaInput.change('254');
    assert.equal(sea.value, '254');
    assert.equal(controls.read().seaLevel, 254);
});

test('invalid numeric input blocks imports without moving the slider', () => {
    const { sea, seaInput, controls } = fixture();

    for (const value of ['', '-1', '255', '15.5']) {
        seaInput.change(value);

        assert.equal(sea.value, '15');
        assert.equal(controls.read(), null);
    }

    sea.change('16');
    assert.equal(controls.read().seaLevel, 16);
});

test('switching encoding retains the sea threshold and validates maximum', () => {
    const { mode, seaInput, maximum, controls } = fixture();

    seaInput.change('22');
    mode.change('linear', 'change');

    assert.equal(maximum.disabled, false);

    maximum.change('3000');

    assert.deepEqual(controls.read(), {
        mode: 'linear',
        seaLevel: 22,
        maxElevationMeters: 3000
    });

    maximum.change('6001');
    assert.equal(controls.read(), null);

    mode.change('legacy', 'change');
    assert.equal(maximum.disabled, true);

    assert.deepEqual(controls.read(), {
        mode: 'legacy',
        seaLevel: 22,
        maxElevationMeters: 6000
    });
});