import type { Page } from '@playwright/test';

/** Email/password login. The form only works once the page has hydrated, hence the short wait. */
export async function login(page: Page, email: string, password: string) {
  await page.goto('/login', { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await page.locator('#email').pressSequentially(email);
  await page.locator('#password').pressSequentially(password);
  await page.getByRole('button', { name: /access portal/i }).click();
}
