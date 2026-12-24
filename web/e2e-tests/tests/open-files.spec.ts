import { readFileSync } from 'node:fs';
import { expect, test } from './helpers/fixtures';
import { getTestFile } from './helpers/files';
import { brightBox, canvasPicture, grayInCenter } from './helpers/image';
import { HomePage, ScanFile } from './helpers/page-objects/home-page';
import { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';
import { BYTE_SCAN, grayOfSlice, makeDicomSeries, makeGraySlices, makeKtx, makeNifti, POSITION_SCAN, Scan } from './helpers/scans';

const DICOM_FILES = makeDicomSeries(POSITION_SCAN).map((bytes, z): ScanFile => [`slice-${z + 1}.dcm`, bytes]);
const NIFTI_FILE: ScanFile = ['scan.nii', makeNifti(POSITION_SCAN)];

const countGrayLevels = (gray: number[]) => new Set(gray).size;

// Why: This is the first step of every user. If it fails, nothing else in the app can be used.
test('[FL-01] should show progress and then the image of one DICOM file', { tag: '@smoke' }, async ({ page, home, viewer }) => {
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.body.innerText.includes('Processing File...')) {
        document.body.dataset.progressSeen = 'true';
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });

  await home.openScan(DICOM_FILES[0]);
  await home.imageQualityModalYesButton.click();

  await expect(viewer.canvas).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-progress-seen', 'true');
  await expect(page.getByText('Processing File...')).toBeHidden();
  await expect(viewer.sliceSlider).toHaveAttribute('max', '0');
  await expect.poll(async () => countGrayLevels((await canvasPicture(viewer.canvas)).gray)).toBeGreaterThan(50);
});

// Checklist rows 4 and 5 cover DICOM payloads with alternate file extensions.
// Reuse the same scan so the filename is the only difference.
for (const extension of ['dicom', 'ima']) {
  test(`should display a DICOM slice named .${extension}`, async ({ home, viewer }) => {
    // FIX: .ima files are not opened
    test.fixme(extension === 'ima', '.ima files are not opened');
    await home.selectScan([`slice.${extension}`, readFileSync(getTestFile('dcm/1-01.dcm'))]);
    await expect(home.imageQualityModal).toBeVisible();
    await home.imageQualityModalYesButton.click();
    await expect(viewer.sliceSlider).toHaveAttribute('max', '0');
    // Exclude text and tool overlays around the edges of the canvas.
    await expect
      .poll(async () => {
        const { width, height, gray } = await canvasPicture(viewer.canvas);
        const middle = Math.floor(height / 2) * width;
        return countGrayLevels(gray.slice(middle + Math.floor(width / 4), middle + Math.floor((3 * width) / 4)));
      })
      .toBeGreaterThan(50);
  });
}

// Why: A missing file in the list means a missing slice in the scan.
// FIX: the last file of a DICOM series is not loaded
test.fixme('[FL-02] should list every file of a DICOM series', async ({ page, home, viewer }) => {
  await home.openScan(...DICOM_FILES);
  await home.imageQualityModalYesButton.click();
  await viewer.toolbarButton('report').click();

  const options = page.getByLabel('Choose slice').locator('option');
  await expect(options.first()).toBeAttached();
  await expect(options).toHaveCount(DICOM_FILES.length);
});

// Why: NIfTI is the second main format and does not ask the 16-bit question, so it opens in another way.
test('[FL-04] should open a NIfTI file', { tag: '@smoke' }, async ({ home, viewer }) => {
  // Only the middle slice has a bright block, near the first row and column. A wrong slice or a mirrored image fails.
  const marked = {
    dims: [32, 32, 8],
    spacing: [1, 1, 1],
    voxel: (x: number, y: number, z: number) => (z === 4 && x >= 4 && x < 12 && y >= 6 && y < 10 ? 200 : 0),
  };
  await home.openScan(['marked.nii', makeNifti(marked as Scan)]);

  await expect(viewer.sliceSlider).toHaveAttribute('max', '7');
  // The line under the image shows the voxel under the pointer, leave it out.
  const block = async () => {
    const { width, height, gray } = await canvasPicture(viewer.canvas);
    const box = brightBox({ width, height, gray: gray.slice(0, width * (height - 30)) }, 150);
    return { filled: box.filled, isLeft: box.left + box.width < width / 2, isTop: box.top + box.height < height / 2 };
  };
  await expect.poll(block).toMatchObject({ isLeft: true, isTop: true });
  expect((await block()).filled).toBeGreaterThan(0.9);
});

const REJECTED: [string, ScanFile, RegExp][] = [
  ['[FL-14] should explain that the file type is not supported', ['photo.jpg', new Uint8Array(100)], /Unsupported file extension: jpg/],
  ['[FL-15] should explain that the file is damaged', ['cut.nii', NIFTI_FILE[1].slice(0, 5000)], /Bad header/],
];

for (const [name, file, message] of REJECTED) {
  // Why: Everybody picks a wrong file sometimes. The user needs a clear reason and a working app after it.
  test(`${name} and then open a valid file`, async ({ page, home, viewer }) => {
    await home.selectScan(file);
    await expect(page.getByText('File Read Error')).toBeVisible();
    await expect(page.getByText(message)).toBeVisible();
    await page.getByText('Ok', { exact: true }).click();
    if (await home.openFromDeviceModal.isVisible()) {
      await page.keyboard.press('Escape');
    }

    await home.openScan(NIFTI_FILE);
    await expect(viewer.sliceSlider).toHaveAttribute('max', String(POSITION_SCAN.dims[2] - 1));
    await expect.poll(async () => countGrayLevels((await canvasPicture(viewer.canvas)).gray)).toBeGreaterThan(50);
  });
}

test.describe('Second scan', () => {
  const FIRST: ScanFile = ['first.ktx', makeKtx(BYTE_SCAN)];
  const SECOND_SCAN = makeGraySlices(12);
  const SECOND: ScanFile = ['second.ktx', makeKtx(SECOND_SCAN)];
  const MIDDLE_SLICE = 6;

  const expectSecondInFile = ({ dims, voxels }: { dims: number[]; voxels: number[] }) => {
    const [xDim, yDim] = SECOND_SCAN.dims;
    expect(dims).toEqual(SECOND_SCAN.dims);
    const middleSlice = voxels.slice(MIDDLE_SLICE * xDim * yDim, (MIDDLE_SLICE + 1) * xDim * yDim);
    expect(new Set(middleSlice)).toEqual(new Set([Math.round((grayOfSlice(MIDDLE_SLICE) * 4095) / 255)]));
  };

  const openSecond = async (home: HomePage, viewer: ViewerPage2d) => {
    await home.openScan(SECOND);
    await expect(viewer.sliceSlider).toHaveAttribute('max', '11');
  };

  test.beforeEach(async ({ home, viewer }) => {
    await home.openScan(FIRST);
    await expect(viewer.sliceSlider).toHaveAttribute('max', '15');
  });

  // Why: Data of two patients must never be mixed.
  test('[FL-23] should replace the slider range and the exported file', async ({ home, viewer }) => {
    await openSecond(home, viewer);

    expectSecondInFile(await viewer.exportScan());
  });

  // Why: The image of the previous patient on the screen can be taken for the new one.
  // FIX: the previous image stays on the screen
  test.fixme('[FL-23] should show the image of the second scan', async ({ home, viewer }) => {
    await openSecond(home, viewer);

    await expect.poll(() => grayInCenter(viewer.canvas)).toBe(grayOfSlice(MIDDLE_SLICE));
  });

  // Why: The user would save the scan of one patient under the name of another.
  // FIX: the export keeps data of the scan shown in 3D before
  test.fixme('[FL-23] should export the second scan after the first one was shown in 3D', async ({ home, viewer }) => {
    await viewer.showFast3D();
    await viewer.show2D();
    await openSecond(home, viewer);

    const file = await viewer.exportScan();
    expect(file.dims).toEqual(SECOND_SCAN.dims);
    expectSecondInFile(file);
  });
});

test.describe('[FL-25] 16-bit question', () => {
  test.beforeEach(({ home }) => home.openScan(...DICOM_FILES));

  // Why: The window range shows bone or soft tissue. Without the slider the 16-bit mode has no use.
  test('should open the image with the window range slider after "Yes"', async ({ home, viewer }) => {
    await home.imageQualityModalYesButton.click();

    await expect(viewer.canvas).toBeVisible();
    await expect(viewer.rightSettingsPanel.getByText('Window range')).toBeVisible();
  });

  // Why: This is the other way to open the same files. Opening must not stop in the middle of the dialogs.
  test('should ask for the window center and width after "No" and open the image after "Apply"', async ({ page, home, viewer }) => {
    await home.imageQualityModalNoButton.click();
    await expect(page.getByText('Select window center and width to display DICOM')).toBeVisible();
    await expect(viewer.canvas).toBeHidden();

    await page.getByText('Apply', { exact: true }).click();

    await expect(viewer.canvas).toBeVisible();
    await expect(viewer.rightSettingsPanel.getByText('Window range')).toBeHidden();
    await expect.poll(async () => countGrayLevels((await canvasPicture(viewer.canvas)).gray)).toBeGreaterThan(50);
  });
});

// Why: It checks the way through the real button and dialog, the unit test checks only the content.
test('[DI-01] should show the size and the tags of a DICOM file', async ({ page, home, viewer }) => {
  await home.openScan(...DICOM_FILES);
  await home.imageQualityModalYesButton.click();
  await viewer.toolbarButton('report').click();

  await expect(page.getByText('volume dim = 40 * 24 * 16')).toBeVisible();
  await expect(page.locator('tr', { hasText: '(0x0028,0x0010)' })).toContainText('24');
  await expect(page.locator('tr', { hasText: '(0x0028,0x0011)' })).toContainText('40');
  await expect(page.locator('tr', { hasText: '(0x0028,0x0030)' })).toContainText('1.25,0.5');
});
