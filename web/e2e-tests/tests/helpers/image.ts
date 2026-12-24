import { Locator } from '@playwright/test';

/** Gray picture, one byte per pixel, row by row. */
export type Picture = { width: number; height: number; gray: number[] };

/**
 * Reads the pixels of the canvas, or of its screenshot.
 * They leave the browser as one block of text: a list with a million numbers takes seconds on a slow machine.
 */
const readPicture = async (canvas: Locator, screenshot?: string): Promise<Picture> => {
  const { width, height, base64 } = await canvas.evaluate(async (element: HTMLCanvasElement, png) => {
    let context = png ? null : element.getContext('2d');
    if (png) {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const copy = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
      context = copy.getContext('2d');
      context!.drawImage(bitmap, 0, 0);
    }
    const { width, height } = context!.canvas;
    const { data } = context!.getImageData(0, 0, width, height);
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = Math.round((data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3);
    }
    const url = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(new Blob([gray]));
    });
    return { width, height, base64: url.slice(url.indexOf(',') + 1) };
  }, screenshot);
  return { width, height, gray: Array.from(Buffer.from(base64, 'base64')) };
};

/** Reads pixels of the 2D canvas as the app has drawn them. */
export const canvasPicture = (canvas: Locator) => readPicture(canvas);

/** Gray level in the middle of the 2D canvas. */
export const grayInCenter = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element;
    return element.getContext('2d')!.getImageData(Math.floor(width / 2), Math.floor(height / 2), 1, 1).data[0];
  });

// Without `transition: none` the panel fades and is still half visible in the screenshot.
export const HIDE_COVERS = '[data-testid="right-settings-panel"], [role="tooltip"] { opacity: 0 !important; transition: none !important; }';

/** Reads pixels of the 3D canvas from a screenshot, without panels and tooltips that cover it. */
export const screenPicture = async (canvas3D: Locator) =>
  readPicture(canvas3D, (await canvas3D.screenshot({ style: HIDE_COVERS })).toString('base64'));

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
