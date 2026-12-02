/**
 * New registration → pending approval → admin approves → Standard tier assigned.
 * The temporary account is always deleted at the end. A confirmation email is sent to the
 * plus-alias inbox; the first login stays blocked until that link is clicked.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { registrationEmail, testName } from '../support/env';
import { adminAt, modal, row } from '../support/admin';
import { directoryRow } from '../support/members';
import { login } from '../support/auth';

const EMAIL = registrationEmail();
const NAME = testName('Registrant');
const PASSWORD = 'Test@12345';

async function deleteProfile(admin: Page, email: string) {
  await adminAt(admin, 'Member Directory');
  const r = row(admin, email);
  if (!(await r.count())) return;
  await r.locator('button[title="Delete Profile"]').click();
  await modal(admin).getByRole('button', { name: /delete permanently/i }).click();
  await admin.waitForTimeout(3000);
  await adminAt(admin, 'Member Directory');
  await expect(admin.locator('tr', { hasText: email })).toHaveCount(0);
}

test('M12-T018 Registration → admin approval → Standard tier; account removed afterwards', async ({ anon, admin }) => {
  try {
    await test.step('Visitor registers', async () => {
      await anon.goto('/login', { waitUntil: 'load' });
      await anon.waitForTimeout(2000);
      await anon.getByRole('button', { name: /^register$/i }).click();
      await anon.locator('#fullName').pressSequentially(NAME);
      await anon.locator('#phoneNumber').pressSequentially('0771234567');
      await anon.locator('#email').pressSequentially(EMAIL);
      await anon.locator('#password').pressSequentially(PASSWORD);
      await anon.getByRole('button', { name: /register account/i }).click();
      // Older builds: "Registration initiated! …pending verification". Dec 2026: "Account created! We've sent a verification link…".
      await expect(anon.getByText(/Registration initiated|Account created/i).first()).toBeVisible({ timeout: 90_000 });
    });

    await test.step('Admin sees the pending application and approves it', async () => {
      await adminAt(admin, 'Member Approvals');
      const card = admin.locator('div', { hasText: EMAIL }).filter({ has: admin.getByRole('button', { name: /1-click approve/i }) }).last();
      await expect(card).toBeVisible();
      await card.getByRole('button', { name: /1-click approve/i }).click();
      await admin.waitForTimeout(3000);
      expect(await directoryRow(admin, EMAIL)).toMatch(/ USER STANDARD/);
    });

    await test.step('Login is held until the email is confirmed', async () => {
      // Clicking the confirmation link needs inbox access, which the suite does not have.
      const page = await anon.context().newPage();
      await login(page, EMAIL, PASSWORD);
      await expect(page.getByText(/Email not confirmed/i)).toBeVisible({ timeout: 30_000 });
      await page.close();
    });
  } finally {
    await deleteProfile(admin, EMAIL);
  }

  await test.step('Deleted account can no longer sign in', async () => {
    const page = await anon.context().newPage();
    await login(page, EMAIL, PASSWORD);
    await expect(page.getByText(/Invalid login credentials/i)).toBeVisible({ timeout: 30_000 });
  });
});
