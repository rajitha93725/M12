import { expect, type Browser, type Page } from '@playwright/test';
import { adminAt, modal, row } from './admin';
import { bodyText, visit } from './ui';

// ---------- News (Blogs & News) ----------

/** Creates a news article. Works for the super admin and for a delegated Editorial admin. */
export async function createNews(page: Page, title: string, body: string) {
  await adminAt(page, 'Blogs & News');
  await page.getByRole('button', { name: /create news article/i }).click();
  const m = modal(page);
  await m.getByPlaceholder('e.g. Official Batch Annual General Meeting 2026').fill(title);
  await m.locator('select').first().selectOption({ label: 'Announcement' });
  await m.getByPlaceholder('Summary text for news card preview...').fill(`${title} snippet`);
  await m.locator('[contenteditable=true]').first().fill(body);
  await m.getByRole('button', { name: /save article/i }).click();
  await expect(m).toBeHidden();
  await expect(row(page, title)).toBeVisible();
}

export async function renameNews(admin: Page, oldTitle: string, newTitle: string) {
  await adminAt(admin, 'Blogs & News');
  await row(admin, oldTitle).locator('button[title="Edit Article"]').click();
  const m = modal(admin);
  await m.getByPlaceholder('e.g. Official Batch Annual General Meeting 2026').fill(newTitle);
  await m.getByRole('button', { name: /save article|update article/i }).last().click();
  await expect(m).toBeHidden();
  await expect(row(admin, newTitle)).toBeVisible();
}

export async function deleteNews(admin: Page, title: string) {
  await adminAt(admin, 'Blogs & News');
  const r = row(admin, title);
  if (!(await r.count())) return;
  await r.locator('button[title="Delete Article"]').click();
  await expect(admin.locator('tr', { hasText: title })).toHaveCount(0);
}

/** Home page "Latest News": card present, and opening it shows the full body? */
export async function newsVisibility(page: Page, title: string, body: string) {
  await visit(page, '/', 4000);
  const card = page.locator(`article[aria-label^="${title}"]`).first();
  if (!(await card.count())) return { listed: false, bodyShown: false };
  await card.click();
  await page.waitForTimeout(2000);
  return { listed: true, bodyShown: (await bodyText(page)).includes(body) };
}

// ---------- Member documents ----------

/** Writes a small dummy constitution PDF (rendered by Chromium). */
export async function makeConstitutionPdf(browser: Browser, path: string, version: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.setContent(
    `<h1>M12 TEST - Dummy Constitution</h1><h2>Version ${version}</h2>` +
      `<p>Dummy document for automated QA only.</p><p>Revision: v${version}</p>`,
  );
  await page.pdf({ path, format: 'A4' });
  await ctx.close();
}

export async function uploadDocument(admin: Page, name: string, pdfPath: string, description: string) {
  await adminAt(admin, 'Member Docs');
  await admin.getByPlaceholder('e.g. M12 Constitution & Bylaws 2025').fill(name);
  await admin.locator('select', { has: admin.locator('option', { hasText: 'Bylaws & Rules' }) }).first().selectOption({ label: 'Bylaws & Rules' });
  await admin.getByPlaceholder('Add brief details about what this document contains...').fill(description);
  await admin.locator('input[type=file]').setInputFiles(pdfPath);
  await admin.getByRole('button', { name: /upload document/i }).click();
  await expect(row(admin, name)).toBeVisible({ timeout: 60_000 });
}

export async function deleteDocument(admin: Page, name: string) {
  await adminAt(admin, 'Member Docs');
  const r = row(admin, name);
  if (!(await r.count())) return;
  await r.locator('button[title="Delete Document"]').click();
  await expect(admin.locator('tr', { hasText: name })).toHaveCount(0);
}

/** Names (from the given list) that a member currently sees in /portal/docs. */
export async function docsSeenByMember(member: Page, names: string[]): Promise<string[]> {
  await visit(member, '/portal/docs', 4000);
  const text = await bodyText(member);
  return names.filter((n) => text.includes(n));
}

/** Clicks "View PDF" on a document card and returns the storage URL the viewer loads. */
export async function documentFileUrl(member: Page, name: string): Promise<string> {
  await visit(member, '/portal/docs', 4000);
  const card = member.locator('div', { hasText: name }).filter({ has: member.getByText(/view pdf/i) }).last();
  await card.getByText(/view pdf/i).first().click();
  const viewer = member.locator('iframe[src*="gview"], iframe[src*=".pdf"], embed, object').first();
  await expect(viewer).toBeAttached();
  const src = (await viewer.getAttribute('src')) ?? (await viewer.getAttribute('data')) ?? '';
  const inner = new URL(src).searchParams.get('url');
  return inner ?? src;
}

// ---------- Job listings ----------

export async function postJob(admin: Page, title: string) {
  await adminAt(admin, 'Job Listings');
  await admin.getByRole('button', { name: /post new job/i }).click();
  const m = modal(admin);
  await m.getByPlaceholder('e.g. Senior Software Engineer').fill(title);
  await m.getByPlaceholder('e.g. TechCorp Solutions').fill('M12 TEST Company');
  await m.getByPlaceholder('Select or type industry...').fill('Information Technology');
  await m.getByPlaceholder('Select or type industry...').press('Tab');
  await m.getByPlaceholder('e.g. Colombo, Sri Lanka / Remote').fill('Colombo, Sri Lanka');
  await m.locator('select').first().selectOption({ label: 'Full-time' });
  await m.locator('[contenteditable=true]').first().fill('M12 TEST job description.');
  await m.locator('textarea').first().fill('M12 TEST - apply via test@example.com');
  const active = m.locator('input[type=checkbox]').first();
  if (!(await active.isChecked())) await active.click({ force: true });
  await m.getByRole('button', { name: /publish job/i }).click();
  await expect(m).toBeHidden();
  await expect(row(admin, title)).toBeVisible();
}

export async function deleteJob(admin: Page, title: string) {
  await adminAt(admin, 'Job Listings');
  const r = row(admin, title);
  if (!(await r.count())) return;
  await r.getByRole('button', { name: /^delete$/i }).click();
  await expect(admin.locator('tr', { hasText: title })).toHaveCount(0);
}

// ---------- Committee ----------

/** Picks the directory member whose dropdown entry contains `memberEmail` (labels are "<Full name> (<email>)"). */
export async function addCommitteeMember(admin: Page, memberEmail: string, designation: string) {
  await adminAt(admin, 'Committee CMS');
  await admin.getByRole('button', { name: /add committee member/i }).click();
  const m = modal(admin);
  await m.locator('select').nth(0).selectOption({ index: 1 }); // current term
  const memberSelect = m.locator('select').nth(1);
  const labels = await memberSelect.locator('option').allTextContents();
  const label = labels.find((l) => l.includes(`(${memberEmail})`));
  if (!label) throw new Error(`${memberEmail} is not in the committee member dropdown: ${labels.join(' | ')}`);
  await memberSelect.selectOption({ label });
  await m.getByPlaceholder('e.g. President, Secretary').fill(designation);
  await m.getByPlaceholder('0, 1, 2...').fill('99');
  await m.getByRole('button', { name: /^add member$/i }).click();
  await expect(m).toBeHidden();
  // The members table is not refreshed after an add and is paginated, so reopen the section and page through it.
  await expect.poll(async () => (await findCommitteeRow(admin, designation)) !== null, { timeout: 60_000 }).toBe(true);
}

/** Reopens Committee CMS and pages through the members table (Previous / Next) looking for the designation. */
async function findCommitteeRow(admin: Page, designation: string) {
  await adminAt(admin, 'Committee CMS');
  for (let pageNo = 0; pageNo < 10; pageNo++) {
    const r = admin.locator('tr', { hasText: designation }).first();
    if (await r.count()) return r;
    const next = admin.getByRole('button', { name: /^next$/i }).last();
    if (!(await next.count()) || (await next.isDisabled())) return null;
    await next.click();
    await admin.waitForTimeout(1000);
  }
  return null;
}

export async function removeCommitteeMember(admin: Page, designation: string) {
  const r = await findCommitteeRow(admin, designation);
  if (!r) return;
  await r.locator('button[title="Remove Member"]').click();
  await admin.waitForTimeout(2000);
  await expect.poll(async () => (await findCommitteeRow(admin, designation)) === null, { timeout: 60_000 }).toBe(true);
}

/** Designations are rendered upper-case on the public pages, so compare case-insensitively. */
export async function pageMentions(page: Page, path: string, text: string): Promise<boolean> {
  await visit(page, path, 4000);
  return (await bodyText(page)).toLowerCase().includes(text.toLowerCase());
}
