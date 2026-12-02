import { expect, type Page } from '@playwright/test';
import { adminAt, goToSection, modal, row, statusBadge } from './admin';
import { escapeRegex, fillDates, isoDate, setCheckbox, visit } from './ui';

export type CampaignType = 'TICKET PASS' | 'MERCHANDISE / APPAREL' | 'M12 PATRONAGE / PATRON BADGES';
export type Visibility = 'PUBLIC (All Visitors)' | 'MEMBERS ONLY';

export interface CampaignSpec {
  title: string;
  type: CampaignType;
  description: string;
  visibility: Visibility;
  /** Fixed price for tickets/merch, or the first badge's amount for patronage. */
  price: string;
  /** Checkbox label → wanted state, e.g. { 'Free for Active Premium Members': true }. */
  options?: Record<string, boolean>;
  venue?: string;
}

/** Sale window that always covers today: starts yesterday, ends in 30 days, event the day after. */
export const saleWindow = () => [isoDate(31), isoDate(-1), isoDate(30)];

export async function createCampaign(admin: Page, c: CampaignSpec) {
  await adminAt(admin, 'Campaigns CMS');
  await admin.getByRole('button', { name: /new campaign/i }).first().click();
  const m = modal(admin);
  await expect(m.getByText('Create New Initiative Campaign')).toBeVisible();
  await m.getByPlaceholder('e.g. Annual Big Match Pass 2026').fill(c.title);
  await m.locator('select').first().selectOption({ label: c.type });
  await m.getByPlaceholder('Summary of initiative goals and details...').fill(c.description);
  await m.locator('input[type=number]').first().fill(c.price);
  await m.locator('select', { has: admin.locator('option', { hasText: 'MEMBERS ONLY' }) }).selectOption({ label: c.visibility });
  for (const [label, checked] of Object.entries(c.options ?? {})) await setCheckbox(m, label, checked);
  await fillDates(m, saleWindow());
  if (c.venue) await m.getByPlaceholder('e.g. Main Hall, Galle').fill(c.venue);
  await m.locator('[contenteditable=true]').first().fill(`Detailed content for ${c.title}`);
  await m.getByRole('button', { name: /publish campaign/i }).click();
  await expect(m).toBeHidden();
  await expect(row(admin, c.title)).toBeVisible();
}

/** Click the ACTIVE/INACTIVE badge of a campaign row and wait for the new state. */
export async function setCampaignActive(admin: Page, title: string, active: boolean) {
  await adminAt(admin, 'Campaigns CMS');
  const badge = statusBadge(row(admin, title));
  const want = active ? /^\s*active\s*$/i : /^\s*inactive\s*$/i;
  if (!want.test(await badge.innerText())) await badge.click();
  await expect(statusBadge(row(admin, title))).toHaveText(want);
}

/** Deletes a campaign (native confirm is auto-accepted by the fixtures). */
export async function deleteCampaign(admin: Page, title: string) {
  await adminAt(admin, 'Campaigns CMS');
  const r = row(admin, title);
  if (!(await r.count())) return;
  await r.locator('button[title="Delete Campaign"]').click();
  await admin.waitForTimeout(3000);
  await admin.reload({ waitUntil: 'load' });
  await adminAt(admin, 'Campaigns CMS');
  await expect(admin.locator('tr', { hasText: title })).toHaveCount(0);
}

/** Text of the "View Purchases / Enrollments" roster for a campaign. */
export async function purchaseRoster(admin: Page, title: string): Promise<string> {
  await adminAt(admin, 'Campaigns CMS');
  await row(admin, title).locator('button[title="View Purchases / Enrollments"]').click();
  const m = modal(admin);
  await expect(m.getByText(/Total Orders/)).toBeVisible();
  await expect(m.getByText(/Loading purchases/i)).toHaveCount(0, { timeout: 30_000 });
  const text = (await m.innerText()).replace(/\s+/g, ' ');
  await admin.reload({ waitUntil: 'load' });
  return text;
}

/** /events/<id> link of a campaign as listed on the member portal. */
export async function campaignPath(member: Page, title: string): Promise<string> {
  await visit(member, '/portal/campaigns');
  const link = member.locator('a[href^="/events/"]', { hasText: title }).first();
  await expect(link).toBeVisible();
  return (await link.getAttribute('href'))!.split('?')[0];
}

/** Is the campaign card listed on a page (home page, portal, portal initiatives)? */
export async function isListed(page: Page, path: string, title: string): Promise<boolean> {
  await visit(page, path, 4000);
  return (await page.locator('a[href^="/events/"]', { hasText: new RegExp(escapeRegex(title)) }).count()) > 0;
}

/** Opens a campaign page and starts checkout (optionally picking a merchandise size). */
export async function startCheckout(page: Page, path: string, size?: string) {
  await visit(page, path);
  if (size) await page.getByRole('button', { name: new RegExp(`^${escapeRegex(size)}$`) }).first().click();
  await page.getByRole('button', { name: /proceed to gateway|get (free )?tickets?/i }).first().click();
}

export { goToSection };
