/**
 * Admin-created initiatives (tickets, merchandise, patronage) and how Standard, Premium and
 * anonymous visitors see and buy them. Runs in order: the campaigns created in beforeAll are
 * used by every test and deleted at the end (M12-T019) or in afterAll if a test fails earlier.
 */
import type { Page } from '@playwright/test';
import { test, expect, openAs, knownDefect } from '../support/fixtures';
import { testName, USERS } from '../support/env';
import {
  campaignPath, createCampaign, deleteCampaign, isListed, purchaseRoster, setCampaignActive, startCheckout,
  type CampaignSpec,
} from '../support/campaigns';
import { CARDS, expectPaymentSuccess, payWithCard } from '../support/payable';
import { portalCounters } from '../support/members';
import { ledgerRows } from '../support/ledger';
import { expectNotFound, visit } from '../support/ui';

test.describe.configure({ mode: 'serial' });

const C = {
  membersTicket: {
    title: testName('Members Ticket'), type: 'TICKET PASS', visibility: 'MEMBERS ONLY', price: '100',
    description: 'Members-only ticket, free for Premium', venue: 'Test Hall',
    options: { 'Free for Active Premium Members': true, 'Generate Digital QR Ticket': true },
  },
  publicTicket: {
    title: testName('Public Ticket'), type: 'TICKET PASS', visibility: 'PUBLIC (All Visitors)', price: '100',
    description: 'Public paid ticket', venue: 'Test Hall', options: { 'Allow Guest Payments': true },
  },
  merch: {
    title: testName('Merch'), type: 'MERCHANDISE / APPAREL', visibility: 'PUBLIC (All Visitors)', price: '100',
    description: 'Public merchandise item',
  },
  patronage: {
    title: testName('Patronage'), type: 'M12 PATRONAGE / PATRON BADGES', visibility: 'MEMBERS ONLY', price: '100',
    description: 'Members-only patronage cause',
  },
} satisfies Record<string, CampaignSpec>;

const paths: Record<keyof typeof C, string> = { membersTicket: '', publicTicket: '', merch: '', patronage: '' };
const invoices: Partial<Record<'freeEnrollment' | 'ticket' | 'merch' | 'patronage', string>> = {};

test.beforeAll(async ({ browser }) => {
  const admin = await openAs(browser, 'admin');
  for (const c of Object.values(C)) await createCampaign(admin, c);
  await admin.context().close();

  const standard = await openAs(browser, 'standard');
  for (const key of Object.keys(C) as (keyof typeof C)[]) paths[key] = await campaignPath(standard, C[key].title);
  await standard.context().close();
});

test.afterAll(async ({ browser }) => {
  const admin = await openAs(browser, 'admin');
  for (const c of Object.values(C)) await deleteCampaign(admin, c.title).catch(() => {});
  await admin.context().close();
});

test('M12-T002 Members-only ticket (free for Premium): visibility per tier @visibility', async ({ anon, standard, premium }) => {
  await test.step('Anonymous: not on home page, direct URL is 404', async () => {
    expect(await isListed(anon, '/', C.membersTicket.title)).toBe(false);
    await visit(anon, paths.membersTicket);
    await expectNotFound(anon);
  });
  await test.step('Standard: listed, pays the price and sees the Premium upsell', async () => {
    expect(await isListed(standard, '/portal/campaigns', C.membersTicket.title)).toBe(true);
    await visit(standard, paths.membersTicket);
    await expect(standard.getByText(/free for Premium members/i)).toBeVisible();
    await expect(standard.getByRole('button', { name: /proceed to gateway/i })).toBeVisible();
  });
  await test.step('Premium: listed and free ("Premium Member Benefit" + Get Free Ticket)', async () => {
    expect(await isListed(premium, '/portal/campaigns', C.membersTicket.title)).toBe(true);
    await visit(premium, paths.membersTicket);
    await expect(premium.getByText(/Premium Member Benefit/i)).toBeVisible();
    await expect(premium.getByRole('button', { name: /get (free )?tickets?/i })).toBeVisible();
  });
});

test('M12-T003 Premium free enrollment → admin roster & ledger @payments', async ({ premium, admin }) => {
  const before = await portalCounters(premium);
  await startCheckout(premium, paths.membersTicket);
  // Older builds return to ?freeEnrollment=success&inv=…; any return to the portal with an M12-FR invoice counts.
  await premium.waitForURL(/freeEnrollment=success|[?&]inv=M12-FR/, { timeout: 60_000 });
  invoices.freeEnrollment = new URL(premium.url()).searchParams.get('inv')!;
  expect(invoices.freeEnrollment).toMatch(/^M12-FR/);

  await expect.poll(async () => (await portalCounters(premium)).passes).toBe(before.passes + 1);

  const roster = await purchaseRoster(admin, C.membersTicket.title);
  expect(roster).toMatch(/FREE\s*•\s*PREMIUM/);
  expect(roster).toContain(USERS.premium.email);

  const ledger = await ledgerRows(admin, [invoices.freeEnrollment]);
  expect(ledger[invoices.freeEnrollment]).toMatch(/TICKET .*LKR 0\.00 .*SUCCESS/);
});

test('M12-T004 Public ticket: anonymous sees it, Standard buys with Mastercard @payments', async ({ anon, standard, admin }) => {
  await test.step('Anonymous sees the public ticket on the home page', async () => {
    expect(await isListed(anon, '/', C.publicTicket.title)).toBe(true);
  });
  const before = await portalCounters(standard);
  await startCheckout(standard, paths.publicTicket);
  const pay = await payWithCard(standard, CARDS.mastercard2223, 'Y');
  await expectPaymentSuccess(pay);
  invoices.ticket = pay.invoice!;

  await expect.poll(async () => (await portalCounters(standard)).passes).toBe(before.passes + 1);
  expect(await purchaseRoster(admin, C.publicTicket.title)).toContain(USERS.standard.email);
  const ledger = await ledgerRows(admin, [invoices.ticket]);
  expect(ledger[invoices.ticket]).toMatch(/TICKET .*SUCCESS/);
});

test('M12-T005 Merchandise: Premium buys size M with Mastercard @payments', async ({ premium, admin }) => {
  const before = await portalCounters(premium);
  await startCheckout(premium, paths.merch, 'M');
  const pay = await payWithCard(premium, CARDS.mastercard5123, 'Y');
  await expectPaymentSuccess(pay);
  invoices.merch = pay.invoice!;

  await expect.poll(async () => (await portalCounters(premium)).merch).toBe(before.merch + 1);
  const roster = await purchaseRoster(admin, C.merch.title);
  expect(roster).toContain(USERS.premium.email);
  expect(roster).toContain('Size: M');
});

test('M12-T006 Members-only patronage: hidden from public, Standard donates with AMEX @payments', async ({ anon, standard, admin }) => {
  await visit(anon, paths.patronage);
  await expectNotFound(anon);

  const before = await portalCounters(standard);
  await startCheckout(standard, paths.patronage);
  const pay = await payWithCard(standard, CARDS.amex, 'Y');
  await expectPaymentSuccess(pay);
  invoices.patronage = pay.invoice!;

  await expect.poll(async () => (await portalCounters(standard)).patron).toBe(before.patron + 1);
  expect(await purchaseRoster(admin, C.patronage.title)).toContain(USERS.standard.email);
});

test('M12-T007 Deactivated campaigns disappear for every viewer @visibility', async ({ admin, anon, standard, premium }) => {
  await setCampaignActive(admin, C.publicTicket.title, false);
  await setCampaignActive(admin, C.membersTicket.title, false);

  expect(await isListed(anon, '/', C.publicTicket.title)).toBe(false);
  for (const viewer of [standard, premium]) {
    expect(await isListed(viewer, '/portal/campaigns', C.publicTicket.title)).toBe(false);
    expect(await isListed(viewer, '/portal/campaigns', C.membersTicket.title)).toBe(false);
  }
  for (const viewer of [anon, standard, premium] as Page[]) {
    for (const path of [paths.publicTicket, paths.membersTicket]) {
      await visit(viewer, path);
      await expectNotFound(viewer);
    }
  }
});

test('M12-T008 Portal initiative category filter', async ({ standard }) => {
  await visit(standard, '/portal/campaigns', 4000);
  const filter = standard.locator('select', { has: standard.locator('option[value="ALL"]') }).first();
  const shown = (title: string) => standard.locator('a[href^="/events/"]:visible', { hasText: title });

  await filter.selectOption({ label: 'M12 Patronage (Badges)' });
  await expect(shown(C.patronage.title)).toHaveCount(1);
  await expect(shown(C.merch.title)).toHaveCount(0);

  await filter.selectOption({ label: 'Merchandise Pre-orders' });
  await expect(shown(C.merch.title)).toHaveCount(1);
  await expect(shown(C.patronage.title)).toHaveCount(0);

  await filter.selectOption({ label: 'All Initiatives' });
  await expect(shown(C.merch.title)).toHaveCount(1);
  await expect(shown(C.patronage.title)).toHaveCount(1);
});

test('M12-T019a Admin deletes campaigns that have purchases', async ({ admin }) => {
  for (const c of Object.values(C)) await deleteCampaign(admin, c.title);
});

test('M12-T019b Ledger keeps purchase categories after campaign deletion (DEF-01)', async ({ admin }) => {
  knownDefect('DEF-01', 'deleting a campaign relabels its purchases as MEMBERSHIP / Membership Fee');
  const expected: [string | undefined, string][] = [
    [invoices.ticket, 'TICKET'],
    [invoices.merch, 'MERCHANDISE'],
    [invoices.patronage, 'PATRONAGE'],
  ];
  const rows = await ledgerRows(admin, expected.map(([inv]) => inv!).filter(Boolean));
  for (const [inv, category] of expected) expect(rows[inv!], `${inv} category`).toContain(` ${category} `);
});
