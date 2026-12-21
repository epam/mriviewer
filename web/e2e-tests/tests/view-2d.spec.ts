import { expect, test, expectKnownBug } from './helpers/fixtures';
import { brightBox, canvasPicture, grayInCenter } from './helpers/image';
import { CHEST_SCAN, CHEST_TISSUE, grayOfSlice, makeGraySlices, makeKtx, scanVoxels } from './helpers/scans';
import { HomePage } from './helpers/page-objects/home-page';
import { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';

const openSlices = async (home: HomePage, viewer: ViewerPage2d, count: number) => {
  await home.openScan(['scan.ktx', makeKtx(makeGraySlices(count))]);
  await expect(viewer.sliceSlider).toHaveAttribute('max', String(count - 1));
};

/** Moves the slider from the first slice to the last one, one step at a time. */
const walkThroughSlices = async (viewer: ViewerPage2d, count: number, check = async (_slice: number) => {}) => {
  await viewer.sliceSlider.focus();
  await viewer.sliceSlider.press('Home');
  for (let z = 0; z < count; z++) {
    await expect(viewer.sliceSlider).toHaveValue(String(z));
    await check(z);
    await viewer.sliceSlider.press('ArrowRight');
  }
};

// Why: A slice that cannot be reached or shows another image can hide a finding.
test('[T2-21] should reach every slice and show its image under the pointer', { tag: '@smoke' }, async ({ home, viewer }) => {
  test.slow(); // 16 slices, one by one
  await openSlices(home, viewer, 16);

  await walkThroughSlices(viewer, 16, async (z) => {
    await viewer.canvas.hover({ position: { x: 300, y: 100 + z } });
    await expect.poll(() => grayInCenter(viewer.canvas), { message: `image of slice ${z}` }).toBe(grayOfSlice(z));
  });
});

// Why: The user reads the new slice number but still looks at the old image.
// Known bug: after a slider step the image still shows the slice before this step, until the pointer moves over the image.
test('[T2-21] should show the image of the slice right after a slider step', { tag: '@known-bug' }, async ({ home, viewer }) => {
  await openSlices(home, viewer, 16);
  await viewer.sliceSlider.focus();
  await viewer.sliceSlider.press('Home');

  await expect(viewer.sliceSlider).toHaveValue('0');
  await expectKnownBug('Slider changes redraw the selected slice', () =>
    expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(0))
  );
});

// Why: Rounding works for some numbers of slices and fails for others, 16 slices do not show the problem.
// Known bug: the slice number is rounded down, so with some sizes the arrow keys cannot pass certain slices.
test('[T2-21] should reach every slice of a scan with 40 slices', { tag: '@known-bug' }, async ({ home, viewer }) => {
  await openSlices(home, viewer, 40);

  await expectKnownBug('Slider rounding allows every slice to be reached', () => walkThroughSlices(viewer, 40));
});

// Why: After zoom this is the only way to see the other parts of the image.
test('[T2-17] should move the image together with the pointer', async ({ page, home, viewer }) => {
  const isBlock = (x: number, y: number) => x >= 12 && x < 20 && y >= 14 && y < 18;
  await home.openScan(['scan.ktx', makeKtx({ dims: [32, 32, 8], spacing: [1, 1, 1], voxel: (x, y) => (isBlock(x, y) ? 250 : 20) })]);
  // The line under the image shows the voxel under the pointer, it is bright too.
  const block = async () => {
    const { width, height, gray } = await canvasPicture(viewer.canvas);
    return brightBox({ width, height, gray: gray.slice(0, width * (height - 30)) }, 200);
  };
  await expect.poll(async () => (await block()).filled).toBeGreaterThan(0.95);
  const before = await block();

  await viewer.toolbarButton('hand').click();
  const canvas = (await viewer.canvas.boundingBox())!;
  const [x, y] = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 70, y + 40, { steps: 5 });
  await page.mouse.up();

  await expect.poll(async () => (await block()).left - before.left).toBe(70);
  expect((await block()).top - before.top).toBe(40);
});

// Why: It checks the way from the menu to the saved result, the unit test checks only the calculation.
test('[SF-01] should label the lungs in the opened scan', async ({ page, home, viewer }) => {
  await home.openScan(['chest.ktx', makeKtx(CHEST_SCAN)]);
  await viewer.applyFilter('lungs');

  await expect(page.getByText('may not contain lungs')).toBeHidden();
  const { voxels } = await viewer.exportScan();
  const LUNG_LABEL = Math.round((127 * 4095) / 255);
  const tissues = scanVoxels(CHEST_SCAN);
  const inLungs = voxels.filter((_, i) => tissues[i] === CHEST_TISSUE.LUNG);
  expect(inLungs.filter((value) => value === LUNG_LABEL).length / inLungs.length).toBeGreaterThan(0.95);
});
