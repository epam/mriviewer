import { readFileSync } from 'node:fs';
import { expect, test } from './helpers/fixtures';
import { getTestFile } from './helpers/files';
import { canvasPicture, grayInCenter } from './helpers/image';
import { grayOfSlice, makeGraySlices, makeKtx, makeDicomSeries, makeNifti, POSITION_SCAN } from './helpers/scans';

const slices = makeKtx(makeGraySlices(12));
const dicom = readFileSync(getTestFile('dcm/1-01.dcm'));

test('[Checklist 8] open an Analyze HDR/IMG pair with the correct geometry and intensities', async ({ home, viewer }) => {
  // Analyze 7.5 header for unsigned 8-bit voxels, little endian.
  const header = Buffer.alloc(348);
  header.writeInt32LE(header.length, 0);
  header.write('CHAR', 4);
  header.writeInt32LE(16384, 32);
  header.write('r', 38);
  [3, 16, 16, 8].forEach((dim, i) => header.writeInt16LE(dim, 40 + 2 * i));
  header.writeInt16LE(2, 70);
  header.writeInt16LE(8, 72);
  [0.5, 0.75, 2].forEach((mm, i) => header.writeFloatLE(mm, 80 + 4 * i));
  const pixels = Uint8Array.from({ length: 16 * 16 * 8 }, (_, i) => 20 + Math.floor(i / 256) * 10);
  await home.openScan(['scan.hdr', header], ['scan.img', pixels]);
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(60);
  const file = await viewer.exportScan();
  expect(file.dims).toEqual([16, 16, 8]);
  expect(file.spacingMm).toEqual([0.5, 0.75, 2]);
  expect(file.voxels).toEqual(Array.from(pixels, (value) => Math.round((value * 4095) / 255)));
});

// FIX: only one of two DICOM series is listed
test.fixme('[Checklist 9] keep two DICOM series separately selectable', async ({ home, viewer }) => {
  const other = makeDicomSeries({ ...POSITION_SCAN, dims: [40, 24, 8] });
  await home.openScan(['first.dcm', dicom], ...other.map((bytes, i): [string, Uint8Array] => [`second-${i}.dcm`, bytes]));
  await home.imageQualityModalYesButton.click();
  const series = viewer.rightSettingsPanel.getByText(/^vol .* slices/);
  await expect(series).toHaveCount(2);
  // The series have different image sizes, so the exported file tells which one is selected.
  for (const [max, size] of [
    [0, [320, 320]],
    [7, [40, 24]],
    [0, [320, 320]],
  ] as const) {
    await series.filter({ hasText: `[${max + 1}] slices` }).click();
    await expect(viewer.sliceSlider).toHaveAttribute('max', String(max));
    expect((await viewer.exportScan()).dims.slice(0, 2)).toEqual(size);
    await expect.poll(async () => new Set((await canvasPicture(viewer.canvas)).gray).size).toBeGreaterThan(50);
  }
});

test('[Checklist 11] drop a file directly on the local upload area', async ({ home, viewer }) => {
  await home.showOpenFromDeviceModal();
  const target = home.openFromDeviceModal.locator('svg:has(use[*|href="/sprite.svg#dropzone"]) + div');
  await target.drop({ files: { name: 'drop.ktx', mimeType: 'application/octet-stream', buffer: Buffer.from(slices) } });
  await expect(viewer.sliceSlider).toHaveAttribute('max', '11');
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(6));
});

for (const status of [200, 403]) {
  test(`[Checklist ${status === 200 ? 12 : 13}] direct URL responds with HTTP ${status}`, async ({ page, home, viewer }) => {
    const url = 'https://scans.example.org/scan.ktx';
    await page.route(url, (route) =>
      route.fulfill({
        status,
        headers: { 'Access-Control-Allow-Origin': '*' },
        contentType: 'application/octet-stream',
        body: status === 200 ? Buffer.from(slices) : 'Access denied',
      })
    );
    await page.getByText('Open From URL', { exact: true }).click();
    await page.getByPlaceholder('Enter URL').fill(url);
    await Promise.all([page.waitForResponse(url), page.getByText('Submit', { exact: true }).click()]);
    if (status === 403) {
      await expect(page.getByText(/403.*scan\.ktx/)).toBeVisible();
      await expect(viewer.canvas).toBeHidden();
      await page.getByText('Ok', { exact: true }).click();
      await home.openScan(['recovery.ktx', slices]);
    }
    await expect(viewer.sliceSlider).toHaveAttribute('max', '11');
    await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(6));
  });
}

// FIX: an unrelated file in a DICOM upload is skipped without a message
test.fixme('[Checklist 118] report an unrelated file mixed into a DICOM upload', async ({ page, home, viewer }) => {
  await home.selectScan(['first.dcm', dicom], ['bad.jpg', new Uint8Array([1, 2])], ['next.dcm', readFileSync(getTestFile('dcm/1-02.dcm'))]);
  await expect(page.getByText('File Read Error')).toBeVisible();
  await expect(home.imageQualityModal).toBeHidden();
  await expect(page.getByText(/bad\.jpg/i)).toBeVisible();
  await expect(viewer.canvas).toBeHidden();
});

test('[Checklist 121] reject a zero-byte scan and allow recovery', async ({ page, home, viewer }) => {
  await home.selectScan(['empty.nii', new Uint8Array()]);
  await expect(page.getByText('File Read Error')).toBeVisible();
  await expect(page.getByText(/empty|too small|bad header/i)).toBeVisible();
  await page.getByText('Ok', { exact: true }).click();
  if (await home.openFromDeviceModal.isVisible()) await page.keyboard.press('Escape');
  await home.openScan(['valid.ktx', slices]);
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(6));
});

test('[Checklist 10, 11] open a local folder containing a DICOM series', async ({ page, home, viewer }) => {
  await home.showOpenFromDeviceModal();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), home.openFromDeviceModal.getByText('Open Folder').click()]);
  await chooser.setFiles(getTestFile('dcm'));
  await home.imageQualityModalYesButton.click();
  await expect(viewer.sliceSlider).toHaveAttribute('max', '19');
  await expect.poll(async () => new Set((await canvasPicture(viewer.canvas)).gray).size).toBeGreaterThan(50);
});

test('[Checklist 100] NIfTI export retains anisotropic spacing and interior slice order', async ({ home, viewer }) => {
  await home.openScan(['positions.nii', makeNifti(POSITION_SCAN)]);
  const { dims, spacingMm, voxels } = await viewer.exportScan();
  expect(dims).toEqual(POSITION_SCAN.dims);
  expect(spacingMm).toEqual(POSITION_SCAN.spacing);

  // The reader rescales intensities and clears the border. Compare relative intensities at the same interior voxel.
  const [width, height, depth] = dims;
  const indices = Array.from({ length: depth - 2 }, (_, i) => i + 1);
  indices.sort((a, b) => POSITION_SCAN.voxel(10, 8, a) - POSITION_SCAN.voxel(10, 8, b));
  const values = indices.map((z) => voxels[(z * height + 8) * width + 10]);
  for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThan(values[i - 1]);
});

// FIX: the last DICOM slice and the slice spacing are wrong in the saved file
test.fixme('[Checklist 97, 103] preserve spacing and all 19 real DICOM images in the saved volume', async ({ home, viewer }) => {
  const files = Array.from({ length: 19 }, (_, i) => `dcm/1-${String(i + 1).padStart(2, '0')}.dcm`);
  await home.open16BitsFileFromDevice(files);
  const file = await viewer.exportScan();
  // Adjacent ImagePositionPatient values differ by 3.6 mm. The slice thickness is only 3 mm.
  expect.soft(file.spacingMm).toEqual([0.5625, 0.5625, expect.closeTo(3.6, 4)]);
  const [columns, rows, depth] = file.dims;
  expect([columns, rows]).toEqual([320, 320]);
  expect(depth).toBeGreaterThanOrEqual(files.length);
  const sliceSize = columns * rows;
  const levels = Array.from({ length: depth }, (_, i) => new Set(file.voxels.slice(i * sliceSize, (i + 1) * sliceSize)).size);
  expect(
    levels.slice(0, files.length).every((count) => count > 50),
    `Gray levels per slice: ${levels}`
  ).toBe(true);
  expect(file.voxels.slice(files.length * sliceSize).every((value) => value === 0)).toBe(true);
});

test('[Checklist 112] reload clears the local scan and slice selection', async ({ home, viewer, page }) => {
  await home.openScan(['session.ktx', slices]);
  await viewer.sliceSlider.press('Home');
  await viewer.canvas.hover();
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(0));
  await page.reload();
  await expect(home.openFromDeviceButton).toBeVisible();
  await expect(viewer.canvas).toBeHidden();
  await expect(viewer.sliceSlider).toBeHidden();
  await home.openScan(['fresh.ktx', slices]);
  await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(6));
});
