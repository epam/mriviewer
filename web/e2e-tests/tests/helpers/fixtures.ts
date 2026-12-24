import { test as base, expect } from '@playwright/test';
import { openHomePage } from './page';
import { HomePage } from './page-objects/home-page';
import { ViewerPage2d } from './page-objects/viewer-page-2d';

type Fixtures = {
  noPageErrors: void;
  home: HomePage;
  viewer: ViewerPage2d;
};

/** Opens the app before a test and fails the test when the page throws an error. */
export const test = base.extend<Fixtures>({
  noPageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await use();
      expect(errors, 'errors thrown by the page').toEqual([]);
    },
    { auto: true },
  ],
  home: async ({ page }, use) => {
    await openHomePage(page);
    await use(new HomePage(page));
  },
  viewer: async ({ page }, use) => use(new ViewerPage2d(page)),
});

export { expect };
