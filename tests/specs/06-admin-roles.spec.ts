/** Delegating an admin role to the Standard member, using it, and revoking it again. */
import type { Page } from '@playwright/test';
import { test, expect, openAs, knownDefect } from '../support/fixtures';
import { USERS, testName } from '../support/env';
import { adminAt, adminMenu, isSuperAdmin, modal, openAdmin } from '../support/admin';
import { directoryRow, memberRole } from '../support/members';
import { createNews, deleteNews, newsVisibility } from '../support/content';
import { checkboxFor, setCheckbox, visit } from '../support/ui';

test.describe.configure({ mode: 'serial' });

const STD = USERS.standard.email;
const ROLE_LABELS = [
  'Grant Super Administrator Privileges',
  'Membership Administrator',
  'Campaigns & Events Admin',
  'Finance & Treasury Admin',
  'Editorial Administrator',
  'Gate & Check-in Steward',
];

async function selectMemberToPromote(admin: Page, email: string) {
  await adminAt(admin, 'Admin Roles');
  await admin.getByText(email, { exact: true }).first().click();
  await expect(admin.getByRole('button', { name: /grant admin privileges/i })).toBeVisible();
}

async function revokeAdmin(admin: Page, email: string) {
  await adminAt(admin, 'Admin Roles');
  const card = admin.locator('div', { hasText: email }).filter({ has: admin.getByRole('button', { name: /revoke admin/i }) }).last();
  if (!(await card.count())) return;
  await card.getByRole('button', { name: /revoke admin/i }).click();
  const m = modal(admin);
  if (await m.isVisible().catch(() => false)) await m.getByRole('button', { name: /revoke|confirm|yes/i }).last().click();
  await admin.waitForTimeout(3000);
}

/**
 * Role delegation needs a SUPER ADMIN (only they see "Admin Roles") and a Standard account whose role is USER.
 * Otherwise every test here is skipped and afterAll changes nothing, so an account that is a real admin
 * is never revoked by the clean-up.
 */
let skipReason = '';

test.beforeAll(async ({ browser }) => {
  const admin = await openAs(browser, 'admin');
  if (!(await isSuperAdmin(admin))) skipReason = `${USERS.admin.email} is not a super admin (no "Admin Roles" section)`;
  else if ((await memberRole(admin, STD)) !== 'USER') skipReason = `${STD} already holds an admin role; needs a USER-role Standard account`;
  await admin.context().close();
});

test.beforeEach(() => {
  test.skip(!!skipReason, skipReason);
});

test.afterAll(async ({ browser }) => {
  if (skipReason) return;
  const admin = await openAs(browser, 'admin');
  if (!/ USER /.test(await directoryRow(admin, STD))) await revokeAdmin(admin, STD);
  expect(await directoryRow(admin, STD)).toMatch(/ USER STANDARD/);
  await admin.context().close();
});

test('M12-T016 Delegate Editorial admin to a Standard member, publish, then revoke', async ({ admin, standard, anon, premium }) => {
  const title = testName('Delegated News');
  const body = `Body of ${title}`;

  await test.step('Super admin grants only "Editorial Administrator"', async () => {
    await selectMemberToPromote(admin, STD);
    for (const label of ROLE_LABELS) await setCheckbox(admin, label, label === 'Editorial Administrator');
    await admin.getByRole('button', { name: /grant admin privileges/i }).click();
    await admin.waitForTimeout(3000);
    expect(await directoryRow(admin, STD)).toMatch(/ ADMIN /);
  });

  await test.step('Delegated admin gets a limited admin menu', async () => {
    await openAdmin(standard);
    const menu = await adminMenu(standard);
    expect(menu).toContain('Blogs & News');
    for (const restricted of ['Admin Roles', 'Financial Ledger', 'Pricing Settings']) expect(menu).not.toContain(restricted);
  });

  try {
    await test.step('Delegated admin publishes news → Premium and anonymous see it', async () => {
      await createNews(standard, title, body);
      for (const viewer of [premium, anon]) expect((await newsVisibility(viewer, title, body)).listed).toBe(true);
    });
  } finally {
    await deleteNews(admin, title).catch(() => {});
  }

  await test.step('Super admin revokes → member is bounced from /admin again', async () => {
    await revokeAdmin(admin, STD);
    expect(await directoryRow(admin, STD)).toMatch(/ USER STANDARD/);
    await visit(standard, '/admin/dashboard', 6000);
    await expect(standard).toHaveURL(/\/portal$/);
  });
});

test('M12-T016b Promote form starts with no roles pre-selected (DEF-04)', async ({ admin }) => {
  knownDefect('DEF-04', 'Membership Administrator and Campaigns & Events Admin are pre-ticked');
  await selectMemberToPromote(admin, USERS.premium.email);
  const preTicked: string[] = [];
  for (const label of ROLE_LABELS) if (await checkboxFor(admin, label).isChecked()) preTicked.push(label);
  await admin.reload(); // leave without granting anything
  expect(preTicked).toEqual([]);
});
