import { Page } from '@playwright/test';
import { expect, test } from './helpers/fixtures';
import { brightBox, canvasPicture, pictureDifference, screenPicture } from './helpers/image';
import { HomePage } from './helpers/page-objects/home-page';
import { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';
import { BALL_SCAN, makeKtx, makeNifti, Scan, SOBEL_SCAN } from './helpers/scans';

/** 64 x 64 voxels of 1 x 2 mm, so a mistake with the voxel size changes every measured value. */
const FLAT_SCAN: Scan = { dims: [64, 64, 8], spacing: [1, 2, 1], voxel: () => 100 };

type Point = [x: number, y: number];

/** Text in the 2D view is drawn on the canvas, so it is collected while the app draws it. */
const recordCanvasText = (page: Page) =>
  page.evaluate(() => {
    const texts: string[] = [];
    const { fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      texts.push(text);
      return fillText.call(this, text, x, y, maxWidth);
    };
    Object.assign(window, { canvasTexts: texts });
  });

const canvasTexts = (page: Page) => page.evaluate(() => (window as unknown as { canvasTexts: string[] }).canvasTexts.join('\n'));

/** Opens the flat scan and returns the screen position of the middle of a voxel. */
async function openFlatScan(home: HomePage, viewer: ViewerPage2d, page: Page) {
  await home.openScan(['flat.nii', makeNifti(FLAT_SCAN)]);
  const image = async () => {
    const picture = await canvasPicture(viewer.canvas);
    return { ...brightBox(picture, 50), pictureWidth: picture.width };
  };
  await expect.poll(async () => (await image()).filled).toBeGreaterThan(0.99);
  const { left, top, width, height, pictureWidth } = await image();
  const box = (await viewer.canvas.boundingBox())!;
  const scale = box.width / pictureWidth;
  await recordCanvasText(page);
  // Opening a NIfTI file clears the outer voxels, so the visible part starts at voxel 1 and is 2 voxels smaller.
  const [xDim, yDim] = FLAT_SCAN.dims;
  return ([x, y]: Point): Point => [
    box.x + (left + ((x - 0.5) / (xDim - 2)) * width) * scale,
    box.y + (top + ((y - 0.5) / (yDim - 2)) * height) * scale,
  ];
}

async function clickAll(page: Page, points: Point[]) {
  for (const [x, y] of points) {
    await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.down();
    await page.mouse.up();
  }
}

for (const [direction, end, distance] of [
  ['along a row', [40, 10], '30.000 mm'],
  ['along a column', [10, 30], '40.000 mm'],
  ['diagonally', [40, 30], '50.000 mm'],
] as const) {
  test(`[Checklist 16, 23] measure a distance ${direction}`, async ({ home, viewer, page }) => {
    const at = await openFlatScan(home, viewer, page);
    await viewer.toolbarButton('line').click();
    await page.mouse.move(...at([10, 10]));
    await page.mouse.down();
    await page.mouse.move(...at([end[0], end[1]]), { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => canvasTexts(page)).toContain(distance);
  });
}

for (const [name, second, angle] of [
  ['a right angle', [10, 25], '90.000°'],
  ['an oblique angle with voxels that are not square', [30, 20], '45.000°'],
] as const) {
  test(`[Checklist 17, 24] measure ${name}`, async ({ home, viewer, page }) => {
    // FIX: angles ignore the voxel size (26.6 instead of 45 degrees)
    test.fixme(angle === '45.000°', 'angles ignore the voxel size (26.6 instead of 45 degrees)');
    const at = await openFlatScan(home, viewer, page);
    await viewer.toolbarButton('angle').click();
    await clickAll(page, [at([10, 10]), at([30, 10]), at([second[0], second[1]])]);
    await expect.poll(() => canvasTexts(page)).toContain(angle);
  });
}

test('[Checklist 18, 26] measure a rectangular area', async ({ home, viewer, page }) => {
  const at = await openFlatScan(home, viewer, page);
  await viewer.toolbarButton('square').click();
  await clickAll(page, [at([10, 10]), at([30, 20])]);
  await expect.poll(() => canvasTexts(page)).toContain('400.00 mm^2');
});

// FIX: polygon area depends on the position of the polygon (800 instead of 400 mm^2)
test.fixme('[Checklist 18, 25] measure the area of a polygon', async ({ home, viewer, page }) => {
  const at = await openFlatScan(home, viewer, page);
  await viewer.toolbarButton('area').click();
  const corners: Point[] = [
    [10, 10],
    [30, 10],
    [30, 20],
    [10, 20],
  ];
  await clickAll(page, [...corners, corners[0]].map(at));
  await expect.poll(() => canvasTexts(page)).toContain('400.00 mm^2');
});

/** Every voxel value tells where it is. */
const VALUE_SCAN: Scan = { dims: [32, 32, 8], spacing: [1, 1, 1], voxel: (x, y, z) => 60 + x + y * 3 + z * 4 };

// The middle of the image is voxel 16, 16 of the middle slice: 60 + 16 + 16 * 3 + 4 * 4.
for (const [format, file] of [
  ['KTX', ['values.ktx', makeKtx(VALUE_SCAN)]],
  ['NIfTI', ['values.nii', makeNifti(VALUE_SCAN)]],
] as const) {
  test(`[Checklist 21, 48] show the coordinates and the value of the voxel under the pointer, ${format}`, async ({
    home,
    viewer,
    page,
  }) => {
    // FIX: the readout shows a rescaled 8-bit value instead of the value from the file
    test.fixme(format === 'NIfTI', 'the readout shows a rescaled 8-bit value instead of the value from the file');
    await home.openScan([file[0], file[1]]);
    await recordCanvasText(page);
    await viewer.toolbarButton('target').click();
    await viewer.canvas.hover();
    await expect.poll(() => canvasTexts(page)).toMatch(/x: 16\s+y: 16\s+z: 4\s+val: 140/);
  });
}

// One block is on the middle slice of each projection only, in its own corner of the screen.
const PROJECTION_SCAN: Scan = {
  dims: [32, 32, 32],
  spacing: [1, 1, 1],
  voxel: (x, y, z) => {
    const inside = (value: number, from: number, to: number) => value >= from && value < to;
    const axial = inside(x, 2, 8) && inside(y, 2, 8) && inside(z, 14, 19);
    const sagittal = inside(x, 14, 19) && inside(y, 22, 30) && inside(z, 2, 8);
    const coronal = inside(x, 2, 8) && inside(y, 14, 19) && inside(z, 22, 30);
    return axial || sagittal || coronal ? 240 : 20;
  },
};

test('[Checklist 41–43] axial, sagittal and coronal show their own plane', async ({ home, viewer }) => {
  await home.openScan(['planes.ktx', makeKtx(PROJECTION_SCAN)]);
  const corner = async () => {
    const picture = await canvasPicture(viewer.canvas);
    const box = brightBox({ ...picture, gray: picture.gray.slice(0, picture.width * (picture.height - 30)) }, 200);
    const isLeft = box.left + box.width / 2 < picture.width / 2;
    const isTop = box.top + box.height / 2 < picture.height / 2;
    return `${isTop ? 'top' : 'bottom'} ${isLeft ? 'left' : 'right'}`;
  };
  await expect.poll(corner).toBe('top left');
  await viewer.toolbarButton('saggital').click();
  await expect.poll(corner).toBe('top right');
  await viewer.toolbarButton('coronal').click();
  await expect.poll(corner).toBe('bottom left');
  await viewer.toolbarButton('transverse').click();
  await expect.poll(corner).toBe('top left');
});

async function brightWidth(viewer: ViewerPage2d) {
  const picture = await canvasPicture(viewer.canvas);
  return brightBox(picture, 150).width;
}

test('[Checklist 33] the Sobel filter leaves only the edge on the screen', async ({ home, viewer }) => {
  await home.openScan(['edge.ktx', makeKtx(SOBEL_SCAN)]);
  await expect.poll(() => brightWidth(viewer)).toBeGreaterThan(0);
  const before = await brightWidth(viewer);
  await viewer.applyFilter('edge-detection');
  await expect.poll(() => brightWidth(viewer)).toBeLessThan(before / 4);
});

// FIX: there is no way to switch the Sobel filter off
test.fixme('[Checklist 33] the Sobel filter can be switched off again', async ({ home, viewer }) => {
  await home.openScan(['edge.ktx', makeKtx(SOBEL_SCAN)]);
  await expect.poll(() => brightWidth(viewer)).toBeGreaterThan(0);
  const before = await brightWidth(viewer);
  await viewer.applyFilter('edge-detection');
  await viewer.applyFilter('edge-detection');
  await expect.poll(() => brightWidth(viewer)).toBe(before);
});

// A head phantom: a bright skull, a dark gap and the brain in the middle.
const HEAD_SCAN: Scan = {
  dims: [64, 64, 64],
  spacing: [1, 1, 1],
  voxel: (x, y, z) => {
    const radius = Math.hypot(x - 31.5, y - 31.5, z - 31.5);
    if (radius < 20) return 120;
    return radius >= 26 && radius < 30 ? 250 : 0;
  },
};

// FIX: brain detection keeps the skull of the phantom
test.fixme('[Checklist 32] brain detection keeps the brain and removes the skull', async ({ home, viewer, page }) => {
  await home.openScan(['head.ktx', makeKtx(HEAD_SCAN)]);
  await expect.poll(() => brightWidth(viewer)).toBeGreaterThan(0);
  const skull = await brightWidth(viewer);
  test.setTimeout(120000);
  await viewer.toolbarButton('brain').click();
  await expect(page.getByRole('progressbar')).toBeHidden({ timeout: 90000 });
  await expect.poll(async () => brightBox(await canvasPicture(viewer.canvas), 60).width).toBeGreaterThan(0);
  await expect.poll(async () => brightBox(await canvasPicture(viewer.canvas), 60).width).toBeLessThan(skull * 0.8);
});

test('[Checklist 94] the page keeps drawing frames while a filter runs', async ({ home, viewer, page }) => {
  await home.openScan(['head.ktx', makeKtx(HEAD_SCAN)]);
  const progress = page.getByRole('progressbar');
  await viewer.toolbarButton('edge-detection').click();
  await expect(progress).toBeVisible();
  const longestPause = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let longest = 0;
        let frames = 0;
        let last = performance.now();
        const frame = (now: number) => {
          longest = Math.max(longest, now - last);
          last = now;
          if (++frames < 20) requestAnimationFrame(frame);
          else resolve(longest);
        };
        requestAnimationFrame(frame);
      })
  );
  expect(longestPause).toBeLessThan(1000);
  await expect(progress).toBeHidden({ timeout: 20000 });
});

test.describe('3D view', () => {
  test.beforeEach(async ({ home, viewer }) => {
    await home.openScan(['ball.ktx', makeKtx(BALL_SCAN)]);
    await viewer.showFast3D();
  });

  const picture = (viewer: ViewerPage2d) => screenPicture(viewer.canvas3D);

  test('[Checklist 50] T mode shows another slice after the cut slider moves', async ({ viewer, page }) => {
    await page.getByTestId('buttonT').click();
    const cut = viewer.rightSettingsPanel.getByRole('img', { name: 'Cut' }).locator('xpath=ancestor::div[2]').getByRole('slider');
    await cut.press('Home');
    const first = await picture(viewer);
    for (let i = 0; i < 5; i++) await cut.press('PageUp');
    await expect.poll(async () => pictureDifference(await picture(viewer), first)).toBeGreaterThan(0.5);
  });

  for (const [direction, wheel] of [
    ['in', -100],
    ['out', 100],
  ] as const) {
    test(`[Checklist 77] zoom ${direction} stops at its limit`, async ({ viewer, page }) => {
      await viewer.canvas3D.hover();
      const start = await picture(viewer);
      // Events are sent from the page: a hundred separate mouse commands take longer than the test.
      const turnWheel = (times: number) =>
        viewer.canvas3D.evaluate(
          (canvas, [deltaY, count]) => {
            for (let i = 0; i < count; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true }));
          },
          [wheel, times]
        );
      await turnWheel(100);
      await expect.poll(async () => pictureDifference(await picture(viewer), start)).toBeGreaterThan(0.5);
      const limit = await picture(viewer);
      await turnWheel(10);
      expect(pictureDifference(await picture(viewer), limit)).toBeLessThan(0.05);
    });
  }

  // FIX: the 3D view has no panning
  test.fixme('[Checklist 79] dragging with the right button moves the model', async ({ viewer, page }) => {
    const center = async () => {
      const box = brightBox(await picture(viewer), 40);
      return box.left + box.width / 2;
    };
    const before = await center();
    const box = (await viewer.canvas3D.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(box.x + box.width / 2 - 100, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up({ button: 'right' });
    await expect.poll(center).toBeLessThan(before - 50);
  });
});
