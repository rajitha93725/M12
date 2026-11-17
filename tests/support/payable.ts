import { expect, type Page } from '@playwright/test';
import { BASE_URL } from './env';

/** Test cards from "PAYable IPG - Sandbox Testing Document v1.3" (doc/). */
export const CARDS = {
  visaApproved: { brand: 'visa', number: '4508750015741019', mm: '01', yy: '39', cvv: '100' },
  visaDeclined: { brand: 'visa', number: '4508750015741019', mm: '05', yy: '39', cvv: '100' },
  visaExpired: { brand: 'visa', number: '4508750015741019', mm: '04', yy: '27', cvv: '100' },
  mastercard5123: { brand: 'mastercard', number: '5123450000000008', mm: '01', yy: '39', cvv: '100' },
  mastercard2223: { brand: 'mastercard', number: '2223000000000007', mm: '01', yy: '39', cvv: '100' },
  amex: { brand: 'amex', number: '371881245560002', mm: '01', yy: '39', cvv: '1000' },
} as const;
export type Card = (typeof CARDS)[keyof typeof CARDS];

/** ACS emulator "Authentication Result": Y = success, R = rejected, N = not authenticated. */
export type AcsResult = 'Y' | 'R' | 'N';

export interface PaymentResult {
  outcome: 'success' | 'unsuccessful';
  invoice: string | null;
  amount: string | null;
  finalUrl: string;
}

/**
 * Completes the PAYable sandbox checkout the page has just been sent to.
 * Card fields are MPGS hosted-session iframes: they only accept real keystrokes after a real
 * mouse click, so each field is clicked at its on-screen position and typed into.
 */
export async function payWithCard(page: Page, card: Card, acs: AcsResult = 'Y'): Promise<PaymentResult> {
  await page.waitForURL(/payable\.lk/, { timeout: 60_000 });
  await page.locator('button.brand-chip').first().waitFor({ timeout: 60_000 });
  const header = await page.locator('body').innerText();
  const amount = header.match(/LKR [\d,.]+/)?.[0] ?? null;
  let invoice = header.match(/#?(M12-[A-Z]+\d+-\d+)/)?.[1] ?? null;

  await page.click(`button.brand-chip[data-brand="${card.brand}"]`);
  await page.locator('iframe[src*="/role/number/"]').last().waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(2000);

  const fields: [string, string][] = [
    ['number', card.number],
    ['nameOnCard', 'M12 Test'],
    ['expiryMonth', card.mm],
    ['expiryYear', card.yy],
    ['securityCode', card.cvv],
  ];
  for (const [role, value] of fields) {
    const box = await page.locator(`iframe[src*="/role/${role}/"]`).last().boundingBox();
    if (!box) throw new Error(`Hosted field "${role}" is not on screen`);
    await page.mouse.click(box.x + 20, box.y + box.height / 2);
    await page.waitForTimeout(600);
    await page.keyboard.type(value, { delay: 100 });
    await page.waitForTimeout(300);
  }
  await page.click('#pay-btn');

  let acsDone = false;
  const deadline = Date.now() + 150_000;
  while (Date.now() < deadline) {
    await page.waitForTimeout(2500);
    const url = page.url();
    if (url.startsWith(BASE_URL)) {
      await page.waitForLoadState('load');
      invoice = new URL(url).searchParams.get('inv') ?? invoice;
      return { outcome: /payment=success/.test(url) ? 'success' : 'unsuccessful', invoice, amount, finalUrl: url };
    }
    if (!acsDone) {
      for (const frame of page.frames()) {
        const select = frame.locator('select').filter({ has: frame.locator('option', { hasText: '(Y)' }) }).first();
        if (!(await select.count().catch(() => 0))) continue;
        const options = await select.locator('option').allTextContents();
        const label = options.find((o) => o.trim().startsWith(`(${acs})`));
        if (!label) throw new Error(`ACS option (${acs}) not found in: ${options.join(' | ')}`);
        await select.selectOption({ label });
        await frame.locator('input[type=submit], button[type=submit], button:has-text("Submit")').first().click();
        acsDone = true;
        break;
      }
    }
    const text = await page.locator('body').innerText().catch(() => '');
    if (/transaction was unsuccessful/i.test(text)) return { outcome: 'unsuccessful', invoice, amount, finalUrl: url };
  }
  throw new Error(`PAYable checkout did not finish in time (last URL: ${page.url()})`);
}

export async function expectPaymentSuccess(result: PaymentResult) {
  expect(result.outcome, `payment finished at ${result.finalUrl}`).toBe('success');
  expect(result.invoice).toMatch(/^M12-/);
}
