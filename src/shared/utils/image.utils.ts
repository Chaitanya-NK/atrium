import { IMAGE_EXPORT_QUALITY } from '@/shared/constants/image.constants';

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = src;
  });
}

/** Rotates an image 90° clockwise. Returns a new blob: URL; the caller must revoke it. */
export async function rotateClockwise(src: string, type: string): Promise<string> {
  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalHeight;
  canvas.height = img.naturalWidth;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.translate(canvas.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('encode_failed'))),
      type,
      IMAGE_EXPORT_QUALITY,
    ),
  );
  return URL.createObjectURL(blob);
}

/** "data:image/jpeg;base64,…" → a File we can upload. */
export function dataUrlToFile(dataUrl: string, name: string): File {
  const [header = '', base64 = ''] = dataUrl.split(',');
  const type = /^data:(.*?);base64$/.exec(header)?.[1] ?? 'application/octet-stream';
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new File([bytes], name, { type });
}
