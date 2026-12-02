/**
 * Standard → Premium upgrade through PAYable, failure paths, and the admin tier revert.
 * The Standard test account is always put back to STANDARD in afterAll.
 */
import { test, expect, openAs, knownDefect } from '../support/fixtures';
import { USERS } from '../support/env';
import { CARDS, expectPaymentSuccess, GatewayUnavailableError, payWithCard, type AcsResult, type Card } from '../support/payable';
import { directoryRow, membershipStatus, setTier } from '../support/members';
import { ledgerRow } from '../support/ledger';
import { visit } from '../support/ui';
import type { Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const STD = USERS.standard.email;
const failedInvoices: Record<string, string> = {};

async function startUpgrade(standard: Page) {
  await visit(standard, '/membership');
  const upgrade = standard.getByRole('button', { name: /upgrade to premium/i });
  test.skip(!(await upgrade.isVisible()), 'No Premium price period covers today (Admin → Pricing Settings)');
  await expect(standard.getByText(/Includes .*% Payable gateway fee/)).toBeVisible();
  await upgrade.click();
}

async function failedUpgrade(standard: Page, card: Card, acs: AcsResult) {
  await startUpgrade(standard);
  const pay = await payWithCard(standard, card, acs);
  expect(pay.outcome).toBe('unsuccessful');
  await expect(standard.getByText(/transaction was unsuccessful/i)).toBeVisible();
  expect(await membershipStatus(standard)).toContain('LIFETIME ACTIVE');
  return pay.invoice!;
}

test.beforeAll(async ({ browser }) => {
  const admin = await openAs(browser, 'admin');
  expect(await directoryRow(admin, STD), 'Standard account must start as STANDARD').toMatch(/ STANDARD\b/);
  await admin.context().close();
});

test.afterAll(async ({ browser }) => {
  const admin = await openAs(browser, 'admin');
  if (!/ STANDARD\b/.test(await directoryRow(admin, STD))) await setTier(admin, STD, 'STANDARD');
  await admin.context().close();
});

test('M12-T010 Upgrade failure paths keep the member on Standard @payments', async ({ standard, admin }) => {
  await test.step('Declined card (Visa 05/39)', async () => {
    failedInvoices.declined = await failedUpgrade(standard, CARDS.visaDeclined, 'Y');
  });
  await test.step('Expired card (Visa 04/27)', async () => {
    failedInvoices.expired = await failedUpgrade(standard, CARDS.visaExpired, 'Y');
  });
  await test.step('3-D Secure rejected (Mastercard, ACS "R")', async () => {
    try {
      failedInvoices.threeDsRejected = await failedUpgrade(standard, CARDS.mastercard5123, 'R');
    } catch (error) {
      // An outage of the card network's 3-D Secure emulator is not an M12 result: record it and go on, so the
      // remaining failure paths and the upgrade tests still run. M12-T010b is skipped without this invoice.
      if (!(error instanceof GatewayUnavailableError)) throw error;
      test.info().annotations.push({ type: 'blocked', description: `3-D Secure rejected path not exercised: ${error.message}` });
    }
  });
  await test.step('Ledger marks declined and expired payments FAILED', async () => {
    // The gateway callback can take a minute or two, so a row may sit at INITIATED first.
    for (const invoice of [failedInvoices.declined, failedInvoices.expired]) {
      await expect
        .poll(() => ledgerRow(admin, invoice), { message: `ledger status of ${invoice}`, timeout: 180_000, intervals: [15_000] })
        .toMatch(/MEMBERSHIP .* FAILED/);
    }
  });
});

test('M12-T010b 3-D Secure rejected payment is marked FAILED (DEF-03)', async ({ admin }) => {
  test.skip(!failedInvoices.threeDsRejected, 'No 3-D Secure rejected payment: the ACS emulator was unavailable in M12-T010');
  knownDefect('DEF-03', 'a 3DS-rejected payment stays INITIATED');
  expect(await ledgerRow(admin, failedInvoices.threeDsRejected)).toContain('FAILED');
});

test('M12-T009 Standard → Premium upgrade (Visa + 3DS) unlocks Premium @payments', async ({ standard, admin }) => {
  await startUpgrade(standard);
  const pay = await payWithCard(standard, CARDS.visaApproved, 'Y');
  await expectPaymentSuccess(pay);
  expect(pay.finalUrl).toMatch(/\/portal\?/);

  expect(await membershipStatus(standard)).toContain('PREMIUM ACTIVE');
  await visit(standard, '/membership');
  await expect(standard.getByText('Your Premium M12 Membership')).toBeVisible();

  expect(await directoryRow(admin, STD)).toMatch(/ PREMIUM Exp: /);
  expect(await ledgerRow(admin, pay.invoice!)).toMatch(/MEMBERSHIP .*SUCCESS/);
});

test('M12-T011 Admin tier change (Premium → Standard) is reflected for the member', async ({ standard, admin }) => {
  await setTier(admin, STD, 'STANDARD');
  expect(await directoryRow(admin, STD)).toMatch(/ STANDARD\b/);

  expect(await membershipStatus(standard)).toContain('LIFETIME ACTIVE');
  await visit(standard, '/membership');
  await expect(standard.getByRole('button', { name: /upgrade to premium/i })).toBeVisible();
});
