import { expect, type Locator, type Page } from '@playwright/test';
import { escapeRegex, squash, visit } from './ui';

export const ADMIN_SECTIONS = [
  'Executive Home',
  'Member Directory',
  'Member Approvals',
  'Admin Roles',
  'Initiative Activity',
  'Campaigns CMS',
  'Financial Ledger',
  'Blogs & News',
  'Committee CMS',
  'Member Docs',
  'Job Listings',
  'Pricing Settings',
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export async function openAdmin(page: Page) {
  await visit(page, '/admin/dashboard', 1000);
  await expect(page.getByText(/admin menu/i).first()).toBeVisible({ timeout: 45_000 });
}

/** Admin sidebar labels are rendered upper-case via CSS, so match case-insensitively. */
export const sectionButton = (page: Page, name: string) =>
  page.getByText(new RegExp(`^\\s*${escapeRegex(name)}\\s*$`, 'i')).first();

export async function goToSection(page: Page, name: AdminSection) {
  await sectionButton(page, name).click();
  await page.waitForTimeout(2500);
}

/** Opens /admin/dashboard and the given section in one go. */
export async function adminAt(page: Page, name: AdminSection) {
  await openAdmin(page);
  await goToSection(page, name);
}

/** Only super admins get the "Admin Roles" section (role delegation). */
export async function isSuperAdmin(page: Page): Promise<boolean> {
  await openAdmin(page);
  return sectionButton(page, 'Admin Roles').isVisible().catch(() => false);
}

/** Visible menu entries of the admin sidebar. */
export async function adminMenu(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const name of ADMIN_SECTIONS) if (await sectionButton(page, name).isVisible().catch(() => false)) found.push(name);
  return found;
}

/** The app's modal overlay (create / edit forms, rosters). */
export const modal = (page: Page) => page.locator('div.fixed.inset-0.z-50').last();

export const row = (page: Page, text: string) => page.locator('tr', { hasText: text }).first();

/** ACTIVE / INACTIVE / HIDDEN / ARCHIVED badge in a table row (clicking it toggles the state). */
export const statusBadge = (r: Locator) => r.getByText(/^\s*(active|inactive|hidden|archived)\s*$/i).first();

export const rowText = async (r: Locator) => squash(await r.innerText());
