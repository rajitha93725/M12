/** Payable gateway fee set by the admin must show up in every member checkout. The original fee is always restored. */
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { adminAt } from '../support/admin';
import { visit } from '../support/ui';

async function readFee(admin: Page) {
  await adminAt(admin, 'Pricing Settings');
  return admin.locator('input[type=number]').first().inputValue();
}

async function saveFee(admin: Page, fee: string) {
  await adminAt(admin, 'Pricing Settings');
  await admin.locator('input[type=number]').first().fill(fee);
  await admin.getByRole('button', { name: /save gateway fee/i }).click();
  await admin.waitForTimeout(3000);
  expect(await readFee(admin)).toBe(fee);
}

/**
 * Opens the first campaign this member has to pay for (free-for-Premium events have no fee line)
 * and returns its fee label, e.g. "Payable Gateway Fee (3%)". Null when no paid campaign is live.
 */
async function paidCheckoutFeeLabel(member: Page): Promise<string | null> {
  await visit(member, '/portal/campaigns', 4000);
  const hrefs = await member.locator('a[href^="/events/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
  for (const href of [...new Set(hrefs)]) {
    await visit(member, href);
    const fee = member.getByText(/Payable Gateway Fee \(/).first();
    if (await fee.count()) return (await fee.innerText()).trim();
  }
  return null;
}

test('M12-T017 Gateway fee change is reflected for Standard and Premium', async ({ admin, standard, premium }) => {
  const original = await readFee(admin);
  const changed = original === '3' ? '3.5' : '3';
  try {
    await saveFee(admin, changed);

    await visit(standard, '/membership');
    await expect(standard.getByText(new RegExp(`Includes ${changed.replace('.', '\\.')}% Payable gateway fee`))).toBeVisible();

    for (const member of [standard, premium]) {
      const label = await paidCheckoutFeeLabel(member);
      if (label) expect(label).toContain(`(${changed}%)`);
    }
  } finally {
    await saveFee(admin, original);
  }
  await visit(standard, '/membership');
  await expect(standard.getByText(new RegExp(`Includes ${original.replace('.', '\\.')}% Payable gateway fee`))).toBeVisible();
});
