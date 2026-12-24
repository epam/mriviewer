import { expect, test } from './helpers/fixtures';
import { brightBox, canvasPicture, grayInCenter, pictureDifference } from './helpers/image';
import { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';
import { grayOfSlice, makeGraySlices, makeKtx } from './helpers/scans';

const dark = makeKtx(makeGraySlices(12));
const marker = makeKtx({
  dims: [64, 64, 8],
  spacing: [1, 1, 1],
  voxel: (x, y) => (x >= 30 && x < 34 && y >= 30 && y < 34 ? 240 : 20),
});

async function markerBox(viewer: ViewerPage2d) {
  const { width, height, gray } = await canvasPicture(viewer.canvas);
  // Ignore the voxel readout below the image.
  return brightBox({ width, height, gray: gray.slice(0, width * (height - 30)) }, 200);
}

async function center(viewer: ViewerPage2d) {
  const box = (await viewer.canvas.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// FIX: a mouse release outside the image does not stop dragging
test.fixme('[Checklist 20] releasing Explore outside the image stops dragging on return', async ({ home, viewer, page }) => {
  await home.openScan(['marker.ktx', marker]);
  await viewer.toolbarButton('hand').click();
  await expect.poll(async () => (await markerBox(viewer)).filled).toBeGreaterThan(0.9);
  const before = await markerBox(viewer);
  const { x, y } = await center(viewer);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 4 });
  await expect.poll(async () => (await markerBox(viewer)).left).toBe(before.left + 60);
  const toolbar = (await viewer.topToolbar.boundingBox())!;
  await page.mouse.move(toolbar.x + toolbar.width / 2, toolbar.y + toolbar.height / 2);
  await page.mouse.up();
  const released = await markerBox(viewer);
  await page.mouse.move(x, y);
  await page.mouse.move(x + 90, y, { steps: 5 });
  expect(await markerBox(viewer)).toEqual(released);
});

test('[Checklist 45–47] bound the zoom and restore the original field of view', async ({ home, viewer }) => {
  await home.openScan(['marker.ktx', marker]);
  const width = async () => (await markerBox(viewer)).width;
  await expect.poll(width).toBeGreaterThan(0);
  const initial = await markerBox(viewer);
  const zoomIn = viewer.toolbarButton('zoom_in');
  const zoomOut = viewer.toolbarButton('zoom_out');
  await zoomOut.click();
  expect(await markerBox(viewer)).toEqual(initial);
  for (let i = 0; i < 9; i++) await zoomIn.click();
  await expect.poll(width).toBeGreaterThan(initial.width * 8);
  const maximum = await width();
  await zoomIn.click();
  expect(await width()).toBe(maximum);
  await zoomOut.click();
  await expect.poll(width).toBeLessThan(maximum);
  expect(await width()).toBeGreaterThan(initial.width);
  await viewer.toolbarButton('zoom_100').click();
  await expect.poll(() => markerBox(viewer)).toEqual(initial);
});

// Read only the selected patch on the dark slice so status text and tooltips cannot count as annotations.
const ink = (viewer: ViewerPage2d, offset: number) =>
  viewer.canvas.evaluate((canvas: HTMLCanvasElement, dx) => {
    const { data } = canvas.getContext('2d')!.getImageData(canvas.width / 2 + dx - 48, canvas.height / 2 - 22, 96, 44);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 160) count++;
    return count;
  }, offset);

async function clearAnnotations(viewer: ViewerPage2d, confirm: boolean) {
  const page = viewer.canvas.page();
  const [dialog] = await Promise.all([
    page.waitForEvent('dialog').then(async (prompt) => {
      if (confirm) await prompt.accept();
      else await prompt.dismiss();
      return prompt;
    }),
    viewer.toolbarButton('clear').click(),
  ]);
  expect(dialog.type()).toBe('confirm');
  expect(dialog.message()).toMatch(/clear all objects/i);
}

test.describe('Text annotations', () => {
  test.beforeEach(async ({ home, viewer, page }) => {
    await home.openScan(['dark.ktx', dark]);
    await viewer.toolbarButton('T').click();
    const { width, height } = (await viewer.canvas.boundingBox())!;
    for (const offset of [-120, 0]) {
      await viewer.canvas.click({ position: { x: width / 2 + offset, y: height / 2 } });
      await page.locator('input[type="text"]:visible').fill(offset ? 'Left' : 'Center');
      await page.getByText('Apply', { exact: true }).click();
      await expect.poll(() => ink(viewer, offset)).toBeGreaterThan(50);
    }
  });

  test('[Checklist 22, 29] clear removes paint and both labels together', async ({ viewer, page }) => {
    expect(await ink(viewer, 120)).toBe(0);
    await viewer.toolbarButton('paint').click();
    const { x, y } = await center(viewer);
    await page.mouse.move(x + 80, y);
    await page.mouse.down();
    await page.mouse.move(x + 160, y, { steps: 8 });
    await page.mouse.up();
    await viewer.toolbarButton('hand').click();
    await viewer.canvas.hover();
    const patches = () => Promise.all([-120, 0, 120].map((offset) => ink(viewer, offset)));
    await expect.poll(async () => Math.min(...(await patches()))).toBeGreaterThan(50);
    await clearAnnotations(viewer, true);
    await expect.poll(patches).toEqual([0, 0, 0]);
    // A redraw must not bring any of the cleared objects back.
    await viewer.toolbarButton('hand').click();
    await viewer.canvas.hover();
    expect(await patches()).toEqual([0, 0, 0]);
  });

  // FIX: canceling a new label also removes the existing one
  test.fixme('[Checklist 27] canceling a new label leaves the existing text intact', async ({ viewer, page }) => {
    const { x, y } = await center(viewer);
    const input = page.locator('input[type="text"]:visible');
    await page.mouse.click(x + 120, y);
    await input.fill('Discard');
    await page.getByText('Cancel', { exact: true }).click();
    await expect(input).toBeHidden();
    await viewer.toolbarButton('hand').click();
    await viewer.canvas.hover();
    expect(await ink(viewer, 120)).toBe(0);
    await expect.poll(() => ink(viewer, 0)).toBeGreaterThan(50);
    expect(await ink(viewer, -120)).toBeGreaterThan(50);
  });

  test('[Checklist 27, 28] move one annotation without moving its neighbor', async ({ viewer, page }) => {
    const { x, y } = await center(viewer);
    await viewer.toolbarButton('edit').click();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(x, y + 100);
    await expect.poll(() => ink(viewer, 120)).toBeGreaterThan(50);
    expect(await ink(viewer, 0)).toBe(0);
    expect(await ink(viewer, -120)).toBeGreaterThan(50);
  });

  const deleteCenterAndCancelClear = async (viewer: ViewerPage2d) => {
    const { x, y } = await center(viewer);
    const { mouse } = viewer.canvas.page();
    await viewer.toolbarButton('eraser').click();
    await mouse.move(x, y);
    await mouse.click(x, y);
    await mouse.move(x, y + 100);
    await expect.poll(() => ink(viewer, 0)).toBe(0);
    expect(await ink(viewer, -120)).toBeGreaterThan(50);
    await clearAnnotations(viewer, false);
    expect(await ink(viewer, -120)).toBeGreaterThan(50);
  };

  test('[Checklist 29, 30] cancel clear preserves only the undeleted label after redraw', async ({ viewer }) => {
    await deleteCenterAndCancelClear(viewer);
    await viewer.toolbarButton('hand').click();
    await viewer.canvas.hover();
    expect(await ink(viewer, 0)).toBe(0);
    expect(await ink(viewer, -120)).toBeGreaterThan(50);
  });

  // FIX: the image is not redrawn after Clear all
  test.fixme('[Checklist 29] confirm clear immediately after canceling it', async ({ viewer }) => {
    await deleteCenterAndCancelClear(viewer);
    await clearAnnotations(viewer, true);
    await expect.poll(() => ink(viewer, -120)).toBe(0);
  });
});

test('[Checklist 35] enter and exit fullscreen without losing the current slice', async ({ home, viewer, page }) => {
  await home.openScan(['dark.ktx', dark]);
  const fullscreen = () => page.evaluate(() => Boolean(document.fullscreenElement));
  await viewer.toolbarButton('expand').click();
  await expect.poll(fullscreen).toBe(true);
  await expect(viewer.appLogo).toBeHidden();
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(6));
  await viewer.toolbarButton('collapse').click();
  await expect.poll(fullscreen).toBe(false);
  await expect(viewer.appLogo).toBeVisible();
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(6));
});

test('[Checklist 39] changing and restoring the DICOM window changes and restores the image', async ({ home, viewer }) => {
  await home.open16BitsFileFromDevice('dcm/1-01.dcm');
  const upper = viewer.rightSettingsPanel.getByRole('slider').last();
  await expect(upper).toHaveValue('1');
  const original = await canvasPicture(viewer.canvas);
  const difference = async () => pictureDifference(original, await canvasPicture(viewer.canvas));
  for (let i = 0; i < 5; i++) await upper.press('ArrowLeft');
  await expect(upper).toHaveValue('0.5');
  await expect.poll(difference).toBeGreaterThan(2);
  await upper.press('End');
  await expect.poll(difference).toBeLessThan(0.1);
});

test('[Checklist 34] bilateral smoothing reduces noise on both sides of a sharp edge', async ({ home, viewer, page }) => {
  const noisy = makeKtx({ dims: [32, 32, 16], spacing: [1, 1, 1], voxel: (x, y, z) => (x < 16 ? 40 : 210) + ((x + y + z) % 2 ? 8 : -8) });
  await home.openScan(['noise.ktx', noisy]);
  await viewer.toolbarButton('noise-reduction').click();
  await page.getByText('Start', { exact: true }).click();
  const progress = page.getByRole('progressbar');
  await expect(progress).toBeVisible();
  await expect(progress).toBeHidden({ timeout: 20000 });
  const { voxels } = await viewer.exportScan();
  const row = voxels.slice(8 * 32 * 32 + 16 * 32, 8 * 32 * 32 + 17 * 32).map((value) => (value * 255) / 4095);
  for (const side of [row.slice(8, 15), row.slice(17, 24)]) {
    expect(Math.max(...side) - Math.min(...side)).toBeLessThan(14);
  }
  expect(row[16] - row[15]).toBeGreaterThan(140);
});
