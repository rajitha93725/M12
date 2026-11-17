import { test as base, expect, type Browser, type Page } from '@playwright/test';
import { BASE_URL, authFile, type Viewer } from './env';

/**
 * Opens a page in a fresh browser context signed in as the given viewer.
 * Native confirm() dialogs (used by every Delete / Revoke button) are accepted automatically.
 * Usable in beforeAll/afterAll, where the per-test page fixtures are not available.
 */
export async function openAs(browser: Browser, who: Viewer): Promise<Page> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 1366, height: 900 },
    storageState: who === 'anonymous' ? undefined : authFile(who),
  });
  const page = await context.newPage();
  page.on('dialog', (dialog) => dialog.accept().catch(() => {}));
  return page;
}

type ViewerPages = { admin: Page; standard: Page; premium: Page; anon: Page };

export const test = base.extend<ViewerPages>({
  admin: async ({ browser }, use) => {
    const page = await openAs(browser, 'admin');
    await use(page);
    await page.context().close();
  },
  standard: async ({ browser }, use) => {
    const page = await openAs(browser, 'standard');
    await use(page);
    await page.context().close();
  },
  premium: async ({ browser }, use) => {
    const page = await openAs(browser, 'premium');
    await use(page);
    await page.context().close();
  },
  anon: async ({ browser }, use) => {
    const page = await openAs(browser, 'anonymous');
    await use(page);
    await page.context().close();
  },
});

export { expect };

/**
 * Marks a test as covering a known, still-open defect: it is expected to fail until the bug is fixed,
 * and is reported as an unexpected pass once it is. Set M12_SHOW_KNOWN_DEFECTS=1 to run these as
 * normal tests and see the actual failure details.
 */
export function knownDefect(id: string, description: string) {
  test.info().annotations.push({ type: 'known defect', description: `${id}: ${description}` });
  test.fail(!process.env.M12_SHOW_KNOWN_DEFECTS, `${id}: ${description}`);
}
