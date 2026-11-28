import { readImageRaster, drawImagePreview } from './image-raster.js';

function paintStatus() {
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

export function initImageLoader({ root = document, canSelect = () => true } = {}) {
    const get = id => root.getElementById(id);
    const input = get('heightmapFile'), button = get('importBtn');
    const preview = get('importPreview'), dims = get('importDims');
    const nameField = get('importFileName'), expect = get('importExpect');
    const status = get('importLoadStatus'), progress = get('importLoadProgress');
    let raster = null, loading = false;

    function begin(name) {
        loading = true;
        raster = null;
        input.disabled = true;
        button.disabled = true;
        preview.style.display = dims.style.display = 'none';
        if (expect) expect.style.display = 'none';
        nameField.textContent = name;
        status.textContent = 'Opening image…';
        progress.hidden = false;
        input.dispatchEvent(new Event('heightmap-raster-change'));
    }

    function ready(image, next) {
        drawImagePreview(preview, image, next.width, next.height);
        raster = next;
        dims.textContent = `${next.width} × ${next.height}`;
        preview.style.display = dims.style.display = 'block';
        if (expect) expect.style.display = 'block';
        status.textContent = 'Image ready. Select Import to continue.';
    }

    async function load(source, name) {
        if (loading || !canSelect()) return false;
        begin(name);
        let url = null, preparing = false;
        try {
            await paintStatus();
            const image = new Image();
            if (typeof source !== 'string') url = URL.createObjectURL(source);
            image.src = url ?? source;
            await image.decode();
            preparing = true;
            status.textContent = 'Preparing heightmap…';
            await paintStatus();
            ready(image, readImageRaster(image, root));
            return true;
        } catch (error) {
            console.error('[heightmap] image preparation failed:', error);
            status.textContent = preparing
                ? 'Could not prepare this image. Try a smaller image.'
                : 'Could not open this image. Choose a valid PNG, JPEG or WebP.';
            return false;
        } finally {
            if (url) URL.revokeObjectURL(url);
            loading = false;
            input.disabled = false;
            progress.hidden = true;
            button.disabled = !raster || !canSelect();
            input.dispatchEvent(new Event('heightmap-raster-change'));
        }
    }

    input.addEventListener('change', () => {
        const file = input.files[0];
        input.value = '';
        if (!file) return;
        if (!canSelect()) {
            status.textContent = 'Wait for the current operation to finish, then choose an image.';
            return;
        }
        void load(file, file.name);
    });

    return {
        get raster() { return raster; },
        loadDefault: async () => {
            if (await load('assets/earth.png', 'Earth (default)')) button.click();
        }
    };
}