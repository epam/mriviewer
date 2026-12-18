import { Locator } from '@playwright/test';

/** Gray picture, one byte per pixel, row by row. */
export type Picture = { width: number; height: number; gray: number[] };

/** Reads pixels of the 2D canvas as the app has drawn them. */
export const canvasPicture = (canvas: Locator): Promise<Picture> =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element;
    const { data } = element.getContext('2d')!.getImageData(0, 0, width, height);
    return { width, height, gray: Array.from({ length: width * height }, (_, i) => data[i * 4]) };
  });

/** Gray level in the middle of the 2D canvas. */
export const grayInCenter = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element;
    return element.getContext('2d')!.getImageData(Math.floor(width / 2), Math.floor(height / 2), 1, 1).data[0];
  });

// Without `transition: none` the panel fades and is still half visible in the screenshot.
const HIDE_COVERS = '[data-testid="right-settings-panel"], [role="tooltip"] { opacity: 0 !important; transition: none !important; }';

/** Reads pixels of the 3D canvas from a screenshot, without panels and tooltips that cover it. */
export const screenPicture = async (canvas3D: Locator): Promise<Picture> => {
  const png = (await canvas3D.screenshot({ style: HIDE_COVERS })).toString('base64');
  return canvas3D.evaluate(async (_, base64) => {
    const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const gray = Array.from({ length: bitmap.width * bitmap.height }, (_, i) =>
      Math.round((data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3)
    );
    return { width: bitmap.width, height: bitmap.height, gray };
  }, png);
};

/** Place and size of everything brighter than `threshold`. `filled` is the bright part of the box, from 0 to 1. */
export const brightBox = ({ width, gray }: Picture, threshold: number) => {
  let [left, top, right, bottom, count] = [Infinity, Infinity, -1, -1, 0];
  gray.forEach((value, i) => {
    if (value > threshold) {
      const x = i % width;
      const y = Math.floor(i / width);
      [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
      count++;
    }
  });
  const box = { left, top, width: right - left + 1, height: bottom - top + 1 };
  return { ...box, filled: count ? count / (box.width * box.height) : 0 };
};

/** Mean difference between two pictures, in gray levels from 0 to 255. */
export const pictureDifference = (a: Picture, b: Picture) =>
  a.gray.reduce((sum, value, i) => sum + Math.abs(value - b.gray[i]), 0) / a.gray.length;
