import { expect, type Page } from '@playwright/test';
import { adminAt, modal, row, rowText } from './admin';
import { bodyText, visit } from './ui';

export type Tier = 'STANDARD' | 'PREMIUM' | 'NONE';

/** Member Directory row, e.g. "ST Standard Member User garliccollective2@... USER STANDARD". */
export async function directoryRow(admin: Page, email: string): Promise<string> {
  await adminAt(admin, 'Member Directory');
  const r = row(admin, email);
  await expect(r).toBeVisible();
  return rowText(r);
}

export type Role = 'SUPER ADMIN' | 'ADMIN' | 'USER';

/** Account role shown in the Member Directory row (USER, ADMIN or SUPER ADMIN). */
export async function memberRole(admin: Page, email: string): Promise<Role> {
  const role = (await directoryRow(admin, email)).match(/\b(SUPER ADMIN|ADMIN|USER)\s+(?:STANDARD|PREMIUM|NONE)\b/)?.[1];
  if (!role) throw new Error(`No role found in the directory row of ${email}`);
  return role as Role;
}

/** Admin → Member Directory → Change Membership Tier. */
export async function setTier(admin: Page, email: string, tier: Tier, premiumExpiry?: string) {
  await adminAt(admin, 'Member Directory');
  await row(admin, email).locator('button[title="Change Membership Tier"]').click();
  const m = modal(admin);
  await expect(m.getByText('Update Membership Tier')).toBeVisible();
  await m.locator('select').selectOption(tier);
  if (tier === 'PREMIUM' && premiumExpiry) await m.locator('input[type=date]').fill(premiumExpiry);
  await m.getByRole('button', { name: /update tier/i }).click();
  await expect(m).toBeHidden();
}

/** "LIFETIME ACTIVE" for Standard, "PREMIUM ACTIVE" for Premium, read from the portal dashboard. */
export async function membershipStatus(page: Page): Promise<string> {
  await visit(page, '/portal', 1000);
  await expect(page.getByText(/membership status/i).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/(lifetime|premium) active|no active/i).first()).toBeVisible();
  return (await bodyText(page)).match(/MEMBERSHIP STATUS\s*\n+([^\n]+)/i)?.[1]?.trim().toUpperCase() ?? '';
}

export interface PortalCounters { enrolled: number; merch: number; passes: number; patron: number }

/** "<n> enrolled <n> MERCH <n> PASSES <n> PATRON" on the portal dashboard (absent while all are 0). */
export async function portalCounters(page: Page): Promise<PortalCounters> {
  await visit(page, '/portal', 1000);
  for (let i = 0; i < 8; i++) {
    const m = (await bodyText(page)).match(/(\d+)\s*enrolled\s*(\d+)\s*MERCH\s*(\d+)\s*PASSES\s*(\d+)\s*PATRON/i);
    if (m) return { enrolled: +m[1], merch: +m[2], passes: +m[3], patron: +m[4] };
    await page.waitForTimeout(1500);
  }
  return { enrolled: 0, merch: 0, passes: 0, patron: 0 };
}
