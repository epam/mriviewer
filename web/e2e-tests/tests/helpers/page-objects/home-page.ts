import { Page } from '@playwright/test';
import { Locator } from 'playwright';
import { TEST_IDS } from '../testIds';
import { getTestFile } from '../files';
import { iconButton } from '../icon-button';

/** File name and content. */
export type ScanFile = [name: string, bytes: Uint8Array];

export class HomePage {
  readonly page: Page;
  readonly openFromDeviceButton: Locator;
  readonly openFromDeviceModal: Locator;
  readonly openFileFromDeviceButton: Locator;
  readonly openFromDeviceInput: Locator;
  readonly imageQualityModal: Locator;
  readonly imageQualityModalYesButton: Locator;
  readonly imageQualityModalNoButton: Locator;
  readonly openAnotherFileButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.openFromDeviceButton = page.getByTestId(TEST_IDS.OPEN_FROM_DEVICE_BUTTON);
    this.openFromDeviceModal = page.getByTestId(TEST_IDS.OPEN_FROM_DEVICE_MODAL);
    this.openFileFromDeviceButton = page.getByTestId(TEST_IDS.OPEN_FILE_FROM_DEVICE_BUTTON);
    this.openFromDeviceInput = page.getByTestId(TEST_IDS.OPEN_FROM_DEVICE_INPUT);
    this.imageQualityModal = page.getByTestId(TEST_IDS.IMAGE_QUALITY_MODAL);
    this.imageQualityModalYesButton = page.getByTestId(TEST_IDS.IMAGE_QUALITY_MODAL_YES_BUTTON);
    this.imageQualityModalNoButton = this.imageQualityModal.getByText('No', { exact: true });
    this.openAnotherFileButton = iconButton(page, 'folder');
  }

  async showOpenFromDeviceModal() {
    await this.openFromDeviceButton.click();
  }

  async openFileFromDevice(filePaths: string | string[]) {
    await this.showOpenFromDeviceModal();
    await this.openFileFromDeviceButton.click();
    await this.openFromDeviceInput.setInputFiles(
      Array.isArray(filePaths) ? filePaths.map((filePath) => getTestFile(filePath)) : getTestFile(filePaths)
    );
  }

  async open16BitsFileFromDevice(filePaths: string | string[]) {
    await this.openFileFromDevice(filePaths);
    await this.imageQualityModalYesButton.click();
    await this.imageQualityModal.waitFor({ state: 'hidden' });
  }

  /** Opens files made by a test, from the start screen or instead of the opened scan. */
  async openScan(...files: ScanFile[]) {
    await this.openFromDeviceButton.or(this.openAnotherFileButton).click();
    const [fileChooser] = await Promise.all([this.page.waitForEvent('filechooser'), this.openFileFromDeviceButton.click()]);
    await fileChooser.setFiles(files.map(([name, bytes]) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) })));
  }
}
