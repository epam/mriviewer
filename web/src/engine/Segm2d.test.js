import { vi } from 'vitest';

vi.mock('@tensorflow/tfjs', () => ({}));

import Segm2d from './Segm2d';

const STAGE_SEGMENTATION_READY = 4;

const makeReadySegm = (w, h) => {
  const segm = new Segm2d({ store: { dispatch: () => {} }, forceRender: () => {} });
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      px[i] = x + 1;
      px[i + 1] = y + 1;
      px[i + 2] = 7;
      px[i + 3] = 255;
    }
  }
  segm.model = {};
  segm.stage = STAGE_SEGMENTATION_READY;
  segm.pixels = px;
  segm.pixelsWidth = w;
  segm.pixelsHeight = h;
  return segm;
};

const makeCtx = () => {
  const ctx = {
    drawn: null,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (img) => {
      ctx.drawn = img;
    },
  };
  return ctx;
};

const pixelAt = (img, x, y) => Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));

describe('Segm2d.renderImage after the canvas size changed', () => {
  it('draws the completed segmentation unscrambled at the new size', () => {
    const segm = makeReadySegm(4, 2);
    const ctx = makeCtx();

    segm.renderImage(ctx, 8, 4, null);

    expect(ctx.drawn.width).toBe(8);
    expect(ctx.drawn.height).toBe(4);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 8; x++) {
        expect(pixelAt(ctx.drawn, x, y)).toEqual([Math.floor(x / 2) + 1, Math.floor(y / 2) + 1, 7, 255]);
      }
    }
  });

  // Why: at its own size the segmentation is drawn without resampling, and a smaller canvas must not change the original.
  it('draws the original pixels at the original size, also after the canvas was smaller', () => {
    const segm = makeReadySegm(16, 8);
    const original = Array.from(segm.pixels);
    const ctx = makeCtx();

    segm.renderImage(ctx, 16, 8, null);
    expect(Array.from(ctx.drawn.data)).toEqual(original);

    segm.renderImage(ctx, 4, 2, null);
    segm.renderImage(ctx, 16, 8, null);
    expect(Array.from(ctx.drawn.data)).toEqual(original);
  });

  it('gives the same pixels after many resizes as after a single resize to the final size', () => {
    const direct = makeReadySegm(16, 8);
    const directCtx = makeCtx();
    direct.renderImage(directCtx, 6, 3, null);

    const chained = makeReadySegm(16, 8);
    const chainedCtx = makeCtx();
    [
      [4, 2],
      [32, 16],
      [5, 3],
      [12, 6],
      [6, 3],
    ].forEach(([w, h]) => chained.renderImage(chainedCtx, w, h, null));

    expect(Array.from(chainedCtx.drawn.data)).toEqual(Array.from(directCtx.drawn.data));
  });
});
