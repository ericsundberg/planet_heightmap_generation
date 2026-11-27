export function readImageRaster(image, root = document) {
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!Number.isSafeInteger(width * height) || width < 1 || height < 1) {
        throw new Error('Invalid image dimensions');
    }
    const canvas = root.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not allocate image canvas');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
        gray[i] = Math.round(0.299 * pixels[4 * i] + 0.587 * pixels[4 * i + 1] + 0.114 * pixels[4 * i + 2]);
    }
    return { gray, width, height };
}

export function drawImagePreview(canvas, image, width, height) {
    const scale = Math.min(400 / width, 400 / height, 1);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not allocate preview canvas');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
}