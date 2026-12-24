import { HIDE_COVERS } from './helpers/image';
import { test, expect } from '@playwright/test';
import { openHomePage } from './helpers/page';
import { HomePage } from './helpers/page-objects/home-page';
import { takeElementScreenshot } from './helpers/screenshots';
import { moveMouseAway } from './helpers/mouse';
import { ViewerPage2d } from './helpers/page-objects/viewer-page-2d';

const DCM_FILE_PATHS = [
  'dcm/1-01.dcm',
  'dcm/1-02.dcm',
  'dcm/1-03.dcm',
  'dcm/1-04.dcm',
  'dcm/1-05.dcm',
  'dcm/1-06.dcm',
  'dcm/1-07.dcm',
  'dcm/1-08.dcm',
  'dcm/1-09.dcm',
  'dcm/1-10.dcm',
  'dcm/1-11.dcm',
  'dcm/1-12.dcm',
  'dcm/1-13.dcm',
  'dcm/1-14.dcm',
  'dcm/1-15.dcm',
  'dcm/1-16.dcm',
  'dcm/1-17.dcm',
  'dcm/1-18.dcm',
  'dcm/1-19.dcm',
];

const VIEWPORT_SIZE = { width: 1600, height: 1024 };

test('should open initial screen view', async ({ page }) => {
  await openHomePage(page);

  await expect(page).toHaveTitle(/MRI Viewer Dicom 2d\/3d browser/);
  await expect(page).toHaveScreenshot();
});

test('should open dialog with demo data', async ({ page }) => {
  await openHomePage(page);
  await page.getByText('Demo Data').click();

  await expect(page).toHaveScreenshot();
});

test('should explain unavailable WebGL2 without crashing the app', async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await openHomePage(page);
  await new HomePage(page).open16BitsFileFromDevice(DCM_FILE_PATHS);
  await page.evaluate(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2') return null;
      return getContext.call(this, type, ...args);
    };
  });
  await new ViewerPage2d(page).switchTo3DViewer();
  const message = page.getByTestId('graphics3d-render-error');
  await expect(message).toHaveText('3D rendering requires WebGL2, which is not available in this browser.');
  expect(runtimeErrors).toEqual([]);
});

test.describe('Displaying a 2D model', () => {
  test.use({ viewport: VIEWPORT_SIZE });

  test.beforeEach(async ({ page }) => {
    await openHomePage(page);
  });

  test('should open from device', async ({ page }) => {
    const homePage = new HomePage(page);
    await homePage.showOpenFromDeviceModal();

    await takeElementScreenshot(page, homePage.openFromDeviceModal);
  });

  test('should check the image', async ({ page }) => {
    const homePage = new HomePage(page);
    const viewerPage2d = new ViewerPage2d(page);

    await homePage.open16BitsFileFromDevice(DCM_FILE_PATHS);

    await takeElementScreenshot(page, viewerPage2d.canvas);
  });

  test('should show the toolbars and the slider around the image', async ({ page }) => {
    await new HomePage(page).open16BitsFileFromDevice(DCM_FILE_PATHS);
    await moveMouseAway(page);

    await expect(page).toHaveScreenshot();
  });

  test('should show and dismiss a toolbar tooltip', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (error) => runtimeErrors.push(error.message));
    await new HomePage(page).open16BitsFileFromDevice(DCM_FILE_PATHS);
    const button = page.getByTestId('left-toolbar').getByRole('button').first();
    await button.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveAttribute('data-popper-placement', /^(top|bottom|left|right)/);
    const box = await tooltip.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    await page.mouse.move(9999, 9999);
    await expect(tooltip).toBeHidden();
    expect(runtimeErrors).toEqual([]);
  });

  test('should check the 3D viewer', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (error) => runtimeErrors.push(error.message));
    const homePage = new HomePage(page);
    const viewerPage2d = new ViewerPage2d(page);

    await homePage.open16BitsFileFromDevice(DCM_FILE_PATHS);
    await viewerPage2d.switchTo3DViewer();

    await expect(viewerPage2d.canvas3D).toHaveAttribute('data-render-ready', 'true');
    await expect(viewerPage2d.canvas3D).toHaveScreenshot({ style: HIDE_COVERS });
    expect(runtimeErrors).toEqual([]);
  });
});

type Box = { x: number; y: number; width: number; height: number };

const boxesIntersect = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// The narrowest and the widest supported screens.
const LAYOUT_VIEWPORTS = [
  { width: 1280, height: 600 },
  { width: 3440, height: 1032 },
];

test.describe('Left toolbar layout in 2D mode', () => {
  for (const viewport of LAYOUT_VIEWPORTS) {
    test.describe(`${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport });

      test('should not overlap the app logo or the zoom controls', async ({ page }) => {
        await openHomePage(page);
        await new HomePage(page).open16BitsFileFromDevice(DCM_FILE_PATHS);
        const viewerPage2d = new ViewerPage2d(page);

        const logoBox = await viewerPage2d.appLogo.boundingBox();
        const toolbarBoxes = await viewerPage2d.getBoundingBoxes(viewerPage2d.leftToolbar);
        const zoomBoxes = await viewerPage2d.getBoundingBoxes(viewerPage2d.zoomTools);

        expect(logoBox).not.toBeNull();
        expect(toolbarBoxes.length).toBeGreaterThan(0);
        expect(zoomBoxes.length).toBeGreaterThan(0);
        toolbarBoxes.forEach((toolbarBox) => {
          expect(boxesIntersect(toolbarBox, logoBox as Box)).toBe(false);
          zoomBoxes.forEach((zoomBox) => expect(boxesIntersect(toolbarBox, zoomBox)).toBe(false));
        });
      });
    });
  }
});
