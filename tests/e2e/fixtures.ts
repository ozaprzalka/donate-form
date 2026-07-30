import { test as base } from '@playwright/test';
import { DonatePage } from './pages/donate-page';

type Fixtures = {
  donatePage: DonatePage;
};

export const test = base.extend<Fixtures>({
  donatePage: async ({ page }, use) => {
    const donatePage = new DonatePage(page);
    await donatePage.goto();
    await use(donatePage);
  },
});
