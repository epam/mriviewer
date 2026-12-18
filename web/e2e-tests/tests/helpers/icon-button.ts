import { Page } from '@playwright/test';

/** Toolbar buttons have no text, so they are found by the name of their icon. */
export const iconButton = (page: Page, icon: string) =>
  page.locator(`xpath=//button[.//*[local-name()="use" and @*[local-name()="href"]="/sprite.svg#${icon}"]]`);
