import { expect, Page } from '@playwright/test';
import { Locator } from 'playwright';
import { iconButton } from '../icon-button';
import { readNifti } from '../scans';
import { TEST_IDS } from '../testIds';
import path from 'path';
import * as fs from 'node:fs';

export class ViewerPage2d {
  readonly page: Page;
  readonly canvas: Locator;
  readonly canvas3D: Locator;
  readonly rightSettingsPanel: Locator;
  readonly topToolbar: Locator;
  readonly openDownloadFileModalButton: Locator;
  readonly downloadFileModal: Locator;
  readonly downloadFileButton: Locator;
  readonly switchTo3DButton: Locator;
  readonly appLogo: Locator;
  readonly leftToolbar: Locator;
  readonly zoomTools: Locator;
  readonly sliceSlider: Locator;
  readonly switchTo2DButton: Locator;
  readonly switchToFast3DButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.canvas = page.getByTestId(TEST_IDS.CANVAS);
    this.canvas3D = page.getByTestId(TEST_IDS.CANVAS_3D);
    this.rightSettingsPanel = page.getByTestId(TEST_IDS.RIGHT_SETTINGS_PANEL);
    this.topToolbar = page.getByTestId(TEST_IDS.TOP_TOOLBAR);
    this.openDownloadFileModalButton = page.getByTestId(TEST_IDS.OPEN_DOWNLOAD_FILE_MODAL_BUTTON);
    this.downloadFileModal = page.getByTestId(TEST_IDS.DOWNLOAD_FILE_MODAL);
    this.downloadFileButton = page.getByTestId(TEST_IDS.DOWNLOAD_FILE_BUTTON);
    this.switchTo3DButton = page.getByTestId(TEST_IDS.SWITCH_TO_3D_VIEWER_BUTTON);
    this.appLogo = page.getByTestId(TEST_IDS.APP_LOGO);
    this.leftToolbar = page.getByTestId(TEST_IDS.LEFT_TOOLBAR);
    this.zoomTools = page.getByTestId(TEST_IDS.ZOOM_TOOLS);
    this.sliceSlider = this.rightSettingsPanel.locator('input[type="range"]').first();
    this.switchTo2DButton = page.getByTestId('Button2D');
    this.switchToFast3DButton = page.getByTestId('ButtonLightning');
  }

  async openDownloadFileModal() {
    await this.openDownloadFileModalButton.click();
  }

  async downloadNiftiFile() {
    await this.openDownloadFileModal();

    // Trigger download and wait for it
    const [download] = await Promise.all([this.page.waitForEvent('download'), this.downloadFileButton.click()]);

    // Save the downloaded file to a known location
    const downloadPath = await download.path();
    const filename = download.suggestedFilename();
    const savePath = path.join(__dirname, 'downloads', filename);

    fs.mkdirSync(path.dirname(savePath), { recursive: true });
    fs.copyFileSync(downloadPath, savePath);

    const content = fs.readFileSync(savePath, 'utf-8');
    const stats = fs.statSync(savePath);

    return { content, name: filename, stats };
  }

  async getBoundingBoxes(container: Locator) {
    const boxes = await Promise.all((await container.getByRole('button').all()).map((button) => button.boundingBox()));
    return boxes.filter((box): box is NonNullable<typeof box> => box !== null);
  }

  async switchTo3DViewer() {
    return this.switchTo3DButton.click();
  }

  toolbarButton(icon: string) {
    return iconButton(this.page, icon);
  }

  /** Switches to 3D and waits until the scan is drawn. */
  async showFast3D() {
    await this.switchToFast3DButton.click();
    await expect(this.canvas3D).toHaveAttribute('data-render-ready', 'true', { timeout: 20000 });
  }

  async show2D() {
    await this.switchTo2DButton.click();
    await expect(this.canvas).toBeVisible();
  }

  /** Runs a filter from the toolbar and waits until it is finished. */
  async applyFilter(icon: string) {
    const progress = this.page.getByRole('progressbar');
    await this.toolbarButton(icon).click();
    await expect(progress).toBeVisible();
    await expect(progress).toBeHidden({ timeout: 20000 });
  }

  /** Saves the scan to a NIfTI file and reads this file. */
  async exportScan() {
    await this.openDownloadFileModal();
    const [download] = await Promise.all([this.page.waitForEvent('download'), this.downloadFileButton.click()]);
    const file = { name: download.suggestedFilename(), ...readNifti(fs.readFileSync(await download.path())) };
    await this.downloadFileModal.getByText('Cancel').click();
    return file;
  }
}
