import { test as setup, expect } from '@playwright/test';
import { USERS, authFile, type Role } from './support/env';
import { login } from './support/auth';

for (const role of ['admin', 'standard', 'premium'] as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await login(page, USERS[role].email, USERS[role].password);
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 45_000 });
    await expect(page.getByText(/portal|admin/i).first()).toBeVisible();
    await page.context().storageState({ path: authFile(role) });
  });
}
