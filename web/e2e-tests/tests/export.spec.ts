import { expect, test, expectKnownBug } from './helpers/fixtures';
import { brightBox, grayInCenter, pictureDifference, screenPicture } from './helpers/image';
import { BYTE_SCAN, makeKtx, scanVoxels, SOBEL_SCAN, SOBEL_RESULT } from './helpers/scans';

const [X_DIM, Y_DIM, Z_DIM] = BYTE_SCAN.dims;
const SLICE_SIZE = X_DIM * Y_DIM;
/** The app saves 8-bit values in a 12-bit range. */
const SAVED_VOXELS = scanVoxels(BYTE_SCAN).map((value) => Math.round((value * 4095) / 255));
const FILTER = 'edge-detection';

const withoutEdgeSlices = (voxels: number[]) => voxels.slice(SLICE_SIZE, SLICE_SIZE * (Z_DIM - 1));

test.beforeEach(({ home }) => home.openScan(['scan.ktx', makeKtx(BYTE_SCAN)]));

// Why: The exported file is the result of the work. Lost or changed voxels are not visible in the app.
test('[EX-01] should export every voxel from 2D', { tag: '@smoke' }, async ({ viewer }) => {
  const file = await viewer.exportScan();

  expect(file.name).toBe('dump.nii');
  expect(file.dims).toEqual(BYTE_SCAN.dims);
  file.spacingMm.forEach((spacing) => expect(spacing).toBeCloseTo(0.3, 5));
  expect(file.voxels).toEqual(SAVED_VOXELS);
});

// Why: The file must not depend on the view that was opened before the export.
test('[EX-01] should export the same scan from 3D and from 2D after 3D, except the first and the last slice', async ({ viewer }) => {
  await viewer.showFast3D();
  const from3D = await viewer.exportScan();
  await viewer.show2D();
  const after3D = await viewer.exportScan();

  for (const file of [from3D, after3D]) {
    expect(file.name).toBe('dump.nii');
    expect(file.dims).toEqual(BYTE_SCAN.dims);
    file.spacingMm.forEach((spacing) => expect(spacing).toBeCloseTo(0.3, 5));
    expect(withoutEdgeSlices(file.voxels)).toEqual(withoutEdgeSlices(SAVED_VOXELS));
  }
});

// Why: Empty edge slices in the file are lost data, and the user gets no warning.
// Known bug: after 3D the export takes the voxels prepared for 3D, where the first and the last slice are empty.
test('[EX-01] should export the first and the last slice after 3D', { tag: '@known-bug' }, async ({ viewer }) => {
  await viewer.showFast3D();
  await viewer.show2D();

  const { voxels } = await viewer.exportScan();
  expect(withoutEdgeSlices(voxels)).toEqual(withoutEdgeSlices(SAVED_VOXELS));
  await expectKnownBug('3D preparation preserves the first and last exported slices', () => expect(voxels).toEqual(SAVED_VOXELS));
});

// Why: The user applies a filter to use its result. 3D and the file must show the same as 2D.
test('[EX-02] should use the filter result in 3D and in the exported file', async ({ home, viewer }) => {
  await home.openScan(['edge.ktx', makeKtx(SOBEL_SCAN)]);
  await viewer.showFast3D();
  const original = await screenPicture(viewer.canvas3D);
  await viewer.show2D();
  await viewer.applyFilter(FILTER);
  // The middle of this scan is one of the two analytically known edge planes.
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(254);
  await viewer.showFast3D();

  const filtered = await screenPicture(viewer.canvas3D);
  expect(brightBox(filtered, 40).filled).toBeGreaterThan(0);
  expect(pictureDifference(filtered, original)).toBeGreaterThan(1);
  const file = await viewer.exportScan();
  expect(file.dims).toEqual(SOBEL_SCAN.dims);
  const sliceSize = SOBEL_SCAN.dims[0] * SOBEL_SCAN.dims[1];
  const interior = (values: number[]) => values.slice(sliceSize, -sliceSize);
  const expected = scanVoxels(SOBEL_RESULT).map((value) => Math.round((value * 4095) / 255));
  expect(interior(file.voxels)).toEqual(interior(expected));
});

// Why: The order of steps must not matter. Without this the user saves a file without the filter.
// Known bug: after 3D the export takes the voxels prepared for 3D before the filter.
test(
  '[EX-02] should export the filter result when 3D was opened before the filter',
  { tag: '@known-bug' },
  async ({ page, home, viewer }) => {
    await viewer.showFast3D();
    await viewer.show2D();
    await viewer.applyFilter(FILTER);
    const { voxels } = await viewer.exportScan();

    // The reference is the same filter on the same scan, when 3D was never opened.
    await page.reload();
    await home.openScan(['scan.ktx', makeKtx(BYTE_SCAN)]);
    await viewer.applyFilter(FILTER);
    const expected = (await viewer.exportScan()).voxels;
    expect(withoutEdgeSlices(expected)).not.toEqual(withoutEdgeSlices(SAVED_VOXELS));

    await expectKnownBug('Filtering invalidates the previous 3D export cache', () => {
      expect(withoutEdgeSlices(voxels)).toEqual(withoutEdgeSlices(expected));
    });
  }
);
