import { Page } from '@playwright/test';
import { expect as baseExpect, test, expectKnownBug } from './helpers/fixtures';
import { brightBox, pictureDifference, screenPicture } from './helpers/image';
import { BALL_SCAN, makeKtx, makeNifti, Scan, TWO_BLOCKS_SCAN } from './helpers/scans';
import { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';

const BACKGROUND = 40;

// CI has no graphics card: one picture of the 3D view takes seconds there.
const expect = baseExpect.configure({ timeout: 20000 });
test.describe.configure({ timeout: 90000 });

// Why: The two modes are drawn by different code, and a broken one can show an empty view without an error.
test('[T3-01] should draw the scan in fast 3D and in full 3D', { tag: '@smoke' }, async ({ home, viewer }) => {
  await home.openScan(['ball.nii', makeNifti(BALL_SCAN)]);
  const isDrawn = async () => brightBox(await screenPicture(viewer.canvas3D), BACKGROUND).filled;

  await viewer.showFast3D();
  await expect.poll(isDrawn).toBeGreaterThan(0.1);

  await viewer.show2D();
  await viewer.switchTo3DViewer();
  await expect(viewer.canvas3D).toHaveAttribute('data-render-ready', 'true');
  await expect.poll(isDrawn).toBeGreaterThan(0.1);
});

// Why: The shape is known, so holes and wrong proportions are visible in numbers.
test('[T3-05] should show a ball as a filled circle in surface mode', async ({ page, home, viewer }) => {
  await home.openScan(['ball.nii', makeNifti(BALL_SCAN)]);
  await viewer.showFast3D();
  await page.getByRole('tab').getByText('I', { exact: true }).click();

  const ball = async () => brightBox(await screenPicture(viewer.canvas3D), BACKGROUND);
  // A circle fills pi / 4 of the square around it.
  await expect.poll(async () => Math.abs((await ball()).filled - Math.PI / 4)).toBeLessThan(0.04);
  const { width, height } = await ball();
  expect(width / height).toBeGreaterThan(0.95);
  expect(width / height).toBeLessThan(1.05);
});

// Why: Rotation must follow the pointer. A view that drifts makes it hard to find the same place again.
test('[T3-13] should return to the same view after rotating there and back', async ({ page, home, viewer }) => {
  const stick: Scan = { ...BALL_SCAN, voxel: (x, y, z) => (x > 8 && x < 56 && y > 12 && y < 20 && z > 4 && z < 12 ? 200 : 0) };
  await home.openScan(['stick.ktx', makeKtx(stick)]);
  await viewer.showFast3D();
  const before = await screenPicture(viewer.canvas3D);
  const canvas = (await viewer.canvas3D.boundingBox())!;
  const [x, y] = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
  const drag = async (from: number, to: number) => {
    await page.mouse.move(x + from, y);
    await page.mouse.down();
    await page.mouse.move(x + to, y, { steps: 10 });
    await page.mouse.up();
  };
  const changeFromStart = async () => pictureDifference(await screenPicture(viewer.canvas3D), before);

  // Both drags must start on the canvas, clear of the floating settings panel.
  await drag(0, -150);
  await expect.poll(changeFromStart).toBeGreaterThan(0.5);
  await drag(-150, 0);
  await expect.poll(changeFromStart).toBeLessThan(0.05);
});

test.describe('Eraser', () => {
  const brightPart = async (viewer: ViewerPage2d) => brightBox(await screenPicture(viewer.canvas3D), BACKGROUND);

  /** Erases the block on the left side of the picture. */
  const eraseOneBlock = async (page: Page, viewer: ViewerPage2d) => {
    await page.getByRole('tab').getByText('E', { exact: true }).click();
    const before = await brightPart(viewer);
    const canvas = (await viewer.canvas3D.boundingBox())!;
    const [x, y] = [canvas.x + before.left + before.width * 0.15, canvas.y + before.top + before.height / 2];
    await page.mouse.click(x, y); // the 3D view has to be in focus to get the Control key
    await page.keyboard.down('Control');
    await page.mouse.down();
    await page.mouse.move(x + 10, y, { steps: 3 });
    await page.mouse.up();
    await page.keyboard.up('Control');
    await expect.poll(async () => (await brightPart(viewer)).width / before.width).toBeLessThan(0.6);
    return before;
  };

  test.beforeEach(async ({ home, viewer }) => {
    await home.openScan(['blocks.ktx', makeKtx(TWO_BLOCKS_SCAN)]);
    await viewer.showFast3D();
  });

  // Why: Erasing is working behavior even while Undo and Save need application fixes.
  test('[T3-20] should erase one block without changing the other block or source voxels', async ({ page, viewer }) => {
    const original = (await viewer.exportScan()).voxels;
    const before = await eraseOneBlock(page, viewer);
    const after = await brightPart(viewer);
    expect(after.height).toBe(before.height);
    expect(after.left).toBeGreaterThan(before.left);
    expect((await viewer.exportScan()).voxels).toEqual(original);
  });

  // Why: The user must be able to take back a mistake, and the scan must stay as it was.
  // Known bug: the buttons "Undo" and "Save" do nothing.
  test(
    '[T3-20] should bring back the erased part after "Undo" and leave the scan unchanged',
    { tag: '@known-bug' },
    async ({ page, viewer }) => {
      const original = (await viewer.exportScan()).voxels;
      const before = await eraseOneBlock(page, viewer);

      await page.getByText('Undo', { exact: true }).click();

      await expectKnownBug('Undo restores the erased 3D region', () => expect.poll(() => brightPart(viewer)).toEqual(before));
      expect((await viewer.exportScan()).voxels).toEqual(original);
    }
  );

  // Why: The eraser is used to remove parts that are not needed. Without saving the work is lost.
  test(
    '[T3-20] should remove the erased part from the exported file and from 3D after "Save"',
    { tag: '@known-bug' },
    async ({ page, viewer }) => {
      const original = (await viewer.exportScan()).voxels;
      const before = await eraseOneBlock(page, viewer);

      await page.getByText('Save', { exact: true }).click();

      const { voxels } = await viewer.exportScan();
      const [xDim] = TWO_BLOCKS_SCAN.dims;
      const bright = (file: number[], isErasedSide: boolean) =>
        file.filter((value, i) => value > 0 && i % xDim < xDim / 2 === isErasedSide).length;
      const sides = [true, false].map((side) => bright(voxels, side) / bright(original, side)).sort();
      await expectKnownBug('Save commits the erased mask to exported voxels', () => expect(sides[0]).toBeLessThan(0.5));
      expect(sides[1]).toBe(1);

      await viewer.show2D();
      await viewer.showFast3D();
      await page.getByRole('tab').getByText('I', { exact: true }).click();
      await expectKnownBug('Saved erasing survives rebuilding the 3D view', () =>
        expect.poll(async () => (await brightPart(viewer)).width / before.width).toBeLessThan(0.6)
      );
    }
  );
});
