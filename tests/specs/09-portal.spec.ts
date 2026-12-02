/**
 * Extra scenarios added in Dec 2026: login validation, public vs member-only pages, the member directory,
 * the Premium membership page and sign-out. None of them create data.
 */
import { test, expect, openAs } from '../support/fixtures';
import { USERS, authFile } from '../support/env';
import { login } from '../support/auth';
import { visit } from '../support/ui';

const PREMIUM_NAME = process.env.M12_PREMIUM_NAME ?? 'Premium User';

test('M12-T020 Wrong password is rejected and the visitor stays on login @smoke', async ({ anon }) => {
  await login(anon, USERS.premium.email, `${USERS.premium.password}-wrong`);
  await expect(anon.getByText(/invalid login credentials/i)).toBeVisible();
  await expect(anon).toHaveURL(/\/login/);
  await visit(anon, '/portal');
  await expect(anon).toHaveURL(/\/login\?redirect=/);
});

test('M12-T021 Anonymous visitor: public pages open, member pages ask for login @smoke', async ({ anon }) => {
  for (const path of ['/', '/committee', '/jobs', '/membership']) {
    await visit(anon, path);
    await expect(anon, `${path} stays public`).toHaveURL(new RegExp(`${path === '/' ? '/$' : path}`));
    await expect(anon.getByText('This page could not be found')).toHaveCount(0);
  }
  for (const path of ['/directory', '/portal/docs', '/portal/campaigns', '/portal/jobs']) {
    await visit(anon, path);
    await expect(anon, `${path} needs login`).toHaveURL(new RegExp(`/login\\?redirect=${encodeURIComponent(path)}|/login\\?redirect=${path}`));
  }
});

test('M12-T022 Member directory search finds a batchmate and handles no matches', async ({ standard }) => {
  await visit(standard, '/directory');
  const search = standard.getByPlaceholder(/search batchmate/i);
  const go = standard.getByRole('button', { name: /^search$/i });

  await search.fill(PREMIUM_NAME);
  await go.click();
  await expect(standard.getByText(/Showing [1-9]\d* of \d+ members/i)).toBeVisible();
  await expect(standard.getByText(PREMIUM_NAME, { exact: true }).first()).toBeVisible();

  await search.fill('zzqq-no-such-member');
  await go.click();
  await expect(standard.getByText(/Showing 0 of \d+ members/i)).toBeVisible();
  await expect(standard.getByText(/no members found/i)).toBeVisible();
});

test('M12-T023 Premium member sees their active Premium plan, not the upgrade offer', async ({ premium }) => {
  await visit(premium, '/membership');
  await expect(premium.getByText('Your Premium M12 Membership')).toBeVisible();
  await expect(premium.getByText(/active through/i).first()).toBeVisible();
  await expect(premium.getByRole('button', { name: /upgrade to premium/i })).toHaveCount(0);
});

test('M12-T024 Sign out ends the session @smoke', async ({ browser }) => {
  // Sign-out revokes every session of the account (OBS-07), including the stored one the other tests use,
  // so sign in fresh, sign out, then sign in again and save the new session for later tests.
  const page = await openAs(browser, 'anonymous');
  try {
    await login(page, USERS.premium.email, USERS.premium.password);
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 45_000 });
    await visit(page, '/portal');
    await page.getByRole('button', { name: /user profile menu/i }).click();
    await page.getByRole('button', { name: /sign out/i }).or(page.getByRole('link', { name: /sign out/i })).first().click();
    await page.waitForTimeout(3000);
    await visit(page, '/portal');
    await expect(page).toHaveURL(/\/login\?redirect=/);
  } finally {
    await page.context().close();
    const fresh = await openAs(browser, 'anonymous');
    await login(fresh, USERS.premium.email, USERS.premium.password);
    await fresh.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 45_000 });
    await fresh.context().storageState({ path: authFile('premium') });
    await fresh.context().close();
  }
});
