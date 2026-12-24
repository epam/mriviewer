import { expect as baseExpect, test } from './helpers/fixtures';
import { brightBox, pictureDifference, screenPicture } from './helpers/image';
import type { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';
import { BALL_SCAN, makeKtx } from './helpers/scans';

const expect = baseExpect.configure({ timeout: 20000 });
test.describe.configure({ timeout: 90000 });

const ball = makeKtx({ ...BALL_SCAN, voxel: (x, y, z) => (BALL_SCAN.voxel(x, y, z) ? 160 : 0) });

const brightnessControl = (viewer: ViewerPage2d) => viewer.rightSettingsPanel.locator('svg:has(use[*|href="/sprite.svg#brightness"])');

test('[Checklist 51, 52] switch from volume to slice tools and back without losing the model', async ({ page, home, viewer }) => {
  await home.openScan(['volume.ktx', ball]);
  await viewer.showFast3D();
  const brightness = brightnessControl(viewer);
  await expect(brightness).toBeVisible();
  const sliders = viewer.rightSettingsPanel.getByRole('slider');
  const volumeSliderCount = await sliders.count();
  const before = await screenPicture(viewer.canvas3D);
  expect(brightBox(before, 40).filled).toBeGreaterThan(0.1);
  await page.getByTestId('buttonT').click();
  await expect(brightness).toBeHidden();
  // One cut plane opacity control replaces the brightness and quality controls.
  await expect(sliders).toHaveCount(volumeSliderCount - 1);
  await page.getByTestId('buttonV').click();
  await expect(sliders).toHaveCount(volumeSliderCount);
  await expect(brightness).toBeVisible();
  await expect.poll(async () => pictureDifference(before, await screenPicture(viewer.canvas3D))).toBeLessThan(0.1);
});

for (const mode of ['V', 'T']) {
  // FIX: clicking the active V or T button switches to the other mode
  test.fixme(`[Checklist 51, 52] selecting active ${mode} again keeps its tools`, async ({ page, home, viewer }) => {
    await home.openScan(['volume.ktx', ball]);
    await viewer.showFast3D();
    const button = page.getByTestId(`button${mode}`);
    const brightness = brightnessControl(viewer);
    await expect(brightness).toBeVisible();
    if (mode === 'T') await button.click();
    await expect(brightness).toBeVisible({ visible: mode === 'V' });
    await button.click();
    await expect(brightness).toBeVisible({ visible: mode === 'V' });
  });
}

for (const [row, control] of [
  [74, 'isosurface'],
  [84, 'clipping'],
] as const) {
  test(`[Checklist ${row}] ${control} changes the rendered surface and can be reversed`, async ({ page, home, viewer }) => {
    await home.openScan(['volume.ktx', ball]);
    await viewer.showFast3D();
    await page.getByRole('tab').getByText('I', { exact: true }).click();
    const sliders = viewer.rightSettingsPanel.getByRole('slider');
    const slider = sliders.nth(control === 'isosurface' ? 0 : 1);
    const visible = async () => (await screenPicture(viewer.canvas3D)).gray.filter((gray) => gray > 40).length;
    await expect.poll(visible).toBeGreaterThan(1000);
    const initial = await visible();
    await slider.press(control === 'isosurface' ? 'End' : 'Home');
    await expect.poll(visible).toBeLessThan(initial * 0.1);
    await slider.press(control === 'isosurface' ? 'Home' : 'End');
    await expect.poll(visible).toBeGreaterThan(initial * 0.9);
  });
}

test('[Checklist 75] lowering opacity at the volume intensity changes the rendered object', async ({ page, home, viewer }) => {
  await home.openScan(['volume.ktx', ball]);
  await viewer.switchTo3DViewer();
  await expect(viewer.canvas3D).toHaveAttribute('data-render-ready', 'true');
  const before = await screenPicture(viewer.canvas3D);
  expect(brightBox(before, 40).filled).toBeGreaterThan(0.1);
  const plot = (await viewer.rightSettingsPanel.locator('canvas').boundingBox())!;
  // Histogram handle at intensity 160 and opacity 0.95, inside the plot margins.
  const x = plot.x + plot.width * (0.01 + (0.98 * 160) / 255);
  await page.mouse.move(x, plot.y + plot.height * 0.095 - 1);
  await page.mouse.down();
  await page.mouse.move(x, plot.y + plot.height * 0.93, { steps: 6 });
  await page.mouse.up();
  // Check the object itself. An average over the whole viewport depends on the amount of empty background.
  const object = before.gray.flatMap((value, i) => (value > 40 ? [i] : []));
  await expect
    .poll(async () => {
      const after = await screenPicture(viewer.canvas3D);
      return object.filter((i) => Math.abs(before.gray[i] - after.gray[i]) > 5).length / object.length;
    })
    .toBeGreaterThan(0.1);
});

test('[Checklist 77, 80] wheel zoom changes model scale and reset restores the view', async ({ page, home, viewer }) => {
  await home.openScan(['volume.ktx', ball]);
  await viewer.switchTo3DViewer();
  await expect(viewer.canvas3D).toHaveAttribute('data-render-ready', 'true');
  await viewer.canvas3D.hover();
  const before = await screenPicture(viewer.canvas3D);
  // Exclude the faint overlay at the top edge when the reset button has focus.
  const original = brightBox(before, 80);
  expect(original.filled).toBeGreaterThan(0.1);
  const width = async () => brightBox(await screenPicture(viewer.canvas3D), 80).width;
  // The viewer increases camera distance on a negative delta. Observe each frame before sending the next wheel event.
  await page.mouse.wheel(0, -120);
  await expect.poll(width).toBeLessThan(original.width);
  await page.mouse.wheel(0, 120);
  await expect.poll(width).toBe(original.width);
  await page.mouse.wheel(0, 120);
  await expect.poll(width).toBeGreaterThan(original.width);
  await viewer.toolbarButton('position').click();
  await viewer.canvas3D.hover();
  await expect.poll(width).toBe(original.width);
  await expect.poll(async () => pictureDifference(before, await screenPicture(viewer.canvas3D))).toBeLessThan(0.1);
});

// FIX: reset does not restore the orientation
test.fixme('[Checklist 78, 80] default position restores the orientation of an asymmetric model', async ({ page, home, viewer }) => {
  // A sphere looks the same after rotation. Remove one half to make orientation visible.
  const half = makeKtx({ ...BALL_SCAN, voxel: (x, y, z) => (x < 32 ? BALL_SCAN.voxel(x, y, z) : 0) });
  await home.openScan(['hemisphere.ktx', half]);
  await viewer.switchTo3DViewer();
  await expect(viewer.canvas3D).toHaveAttribute('data-render-ready', 'true');
  await viewer.canvas3D.hover();
  const before = await screenPicture(viewer.canvas3D);
  expect(brightBox(before, 40).filled).toBeGreaterThan(0.1);
  const difference = async () => pictureDifference(before, await screenPicture(viewer.canvas3D));
  const { x, y, width, height } = (await viewer.canvas3D.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 150, y + height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(difference).toBeGreaterThan(0.5);
  await viewer.toolbarButton('position').click();
  await viewer.canvas3D.hover();
  await expect.poll(difference).toBeLessThan(0.1);
});
