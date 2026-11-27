import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initImageLoader } from '../../js/heightmap-import/image-loader.js';

class Field extends EventTarget {
    style = {};
    hidden = true;
    disabled = false;
    textContent = '';
    files = [];
    value = '';
    clicks = 0;
    click() { this.clicks++; }
}

function fixture() {
    const fields = Object.fromEntries([
        'heightmapFile', 'importBtn', 'importPreview', 'importDims',
        'importFileName', 'importExpect', 'importLoadStatus', 'importLoadProgress'
    ].map(id => [id, new Field()]));
    const context = {
        drawImage() {},
        getImageData() {
            return {
                data: Uint8ClampedArray.of(0, 0, 0, 255, 255, 255, 255, 255)
            };
        }
    };
    fields.importPreview.getContext = () => context;
    const root = {
        getElementById: id => fields[id],
        createElement: () => ({ getContext: () => context })
    };
    return { fields, context, root, loader: initImageLoader({ root }) };
}

const frame = () => new Promise(resolve => setImmediate(resolve));

async function waitFor(check) {
    for (let i = 0; i < 100 && !check(); i++) await frame();
    assert.ok(check());
}

test('image loading, success, failed decoding and retry', async t => {
    let resolveDecode, rejectDecode;
    const oldImage = globalThis.Image;
    const oldFrame = globalThis.requestAnimationFrame;

    t.after(() => {
        if (oldImage === undefined) delete globalThis.Image;
        else globalThis.Image = oldImage;
        if (oldFrame === undefined) delete globalThis.requestAnimationFrame;
        else globalThis.requestAnimationFrame = oldFrame;
    });

    globalThis.requestAnimationFrame = callback => setImmediate(callback);
    globalThis.Image = class {
        naturalWidth = 2;
        naturalHeight = 1;
        decode() {
            return new Promise((resolve, reject) => {
                resolveDecode = resolve;
                rejectDecode = reject;
            });
        }
    };

    t.mock.method(console, 'error', () => {});
    const { fields, loader, context } = fixture();
    const { heightmapFile: input, importBtn: button,
        importLoadProgress: progress, importLoadStatus: status } = fields;

    const pending = loader.loadDefault();

    assert.equal(progress.hidden, false);
    assert.equal(button.disabled, true);
    assert.equal(input.disabled, true);

    await waitFor(() => resolveDecode);
    resolveDecode();
    await pending;

    assert.deepEqual([...loader.raster.gray], [0, 255]);
    assert.equal(button.clicks, 1);
    assert.equal(button.disabled, false);
    assert.equal(progress.hidden, true);

    const file = new File(['bad'], 'test.png', { type: 'image/png' });

    function select() {
        resolveDecode = rejectDecode = null;
        input.files = [file];
        input.dispatchEvent(new Event('change'));
    }

    select();
    assert.equal(loader.raster, null);
    await waitFor(() => rejectDecode);
    rejectDecode(new Error('Invalid image'));
    await waitFor(() => progress.hidden);

    assert.match(status.textContent, /Could not open/);
    assert.equal(button.disabled, true);
    assert.equal(input.disabled, false);

    select();
    await waitFor(() => resolveDecode);

    context.getImageData = () => {
        throw new Error('Canvas allocation failed');
    };

    resolveDecode();
    await waitFor(() => progress.hidden);

    assert.match(status.textContent, /Could not prepare/);
    assert.equal(button.disabled, true);

    select();
    await waitFor(() => resolveDecode);

    context.getImageData = () => ({
        data: Uint8ClampedArray.of(0, 0, 0, 255, 255, 255, 255, 255)
    });

    resolveDecode();
    await waitFor(() => progress.hidden);

    assert.equal(button.disabled, false);
    assert.equal(button.clicks, 1);
    assert.match(status.textContent, /Image ready/);
});