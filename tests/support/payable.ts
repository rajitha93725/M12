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

/** The sandbox gateway / 3-D Secure emulator failed on its own side ("Internal Error"); not an M12 defect. */
export class GatewayUnavailableError extends Error {
  constructor(public readonly url: string) {
    super(`Payment sandbox returned "Internal Error" (gateway-side problem at ${url})`);
    this.name = 'GatewayUnavailableError';
  }
}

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
  const gatewayDown = page.getByText(/unable to connect to the payment gateway/i).first();
  const toGateway = page.waitForURL(/payable\.lk/, { timeout: 60_000 }).then(() => 'gateway' as const);
  const siteError = gatewayDown.waitFor({ timeout: 60_000 }).then(() => 'down' as const, () => new Promise<never>(() => {}));
  toGateway.catch(() => {}); // the race below reports the error; this only avoids an unhandled rejection
  if ((await Promise.race([toGateway, siteError])) === 'down') {
    throw new GatewayUnavailableError(`${page.url()} ("Unable to connect to the payment gateway")`);
  }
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
    // A hosted field sometimes ignores the first keystrokes; re-type it (up to 3 tries) until it holds the value.
    for (let attempt = 1; attempt <= 3; attempt++) {
      const box = await page.locator(`iframe[src*="/role/${role}/"]`).last().boundingBox();
      if (!box) throw new Error(`Hosted field "${role}" is not on screen`);
      await page.mouse.click(box.x + 20, box.y + box.height / 2);
      await page.waitForTimeout(600);
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      await page.keyboard.type(value, { delay: 100 });
      await page.waitForTimeout(300);
      const typed = await hostedFieldValue(page, role);
      if (typed === null || typed.replace(/\s/g, '') === value.replace(/\s/g, '')) break;
      if (attempt === 3) throw new Error(`Hosted field "${role}" holds "${typed}" instead of the test value`);
    }
  }
  await page.click('#pay-btn');

  let acsDone = false;
  let payRetried = false;
  const deadline = Date.now() + 150_000;
  while (Date.now() < deadline) {
    await page.waitForTimeout(2500);
    const url = page.url();
    if (url.startsWith(BASE_URL)) {
      await page.waitForLoadState('load');
      invoice = new URL(url).searchParams.get('inv') ?? invoice;
      return { outcome: await returnPageOutcome(page), invoice, amount, finalUrl: url };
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
    // The sandbox sometimes answers with "Internal Error" and stops. On the PAYable page, press Pay once more;
    // on the card network's 3-D Secure test page (ACS) there is nothing to retry.
    if (/internal error/i.test(text)) {
      const onPayable = /payable\.lk/.test(url);
      if (!onPayable || payRetried) throw new GatewayUnavailableError(url);
      payRetried = true;
      acsDone = false;
      await page.click('#pay-btn');
    }
  }
  throw new Error(`PAYable checkout did not finish in time (last URL: ${page.url()})`);
}

/** Current value of an MPGS hosted field (null when its frame can't be read). */
async function hostedFieldValue(page: Page, role: string): Promise<string | null> {
  const frame = page.frames().filter((f) => f.url().includes(`/role/${role}/`)).pop();
  if (!frame) return null;
  // Each hosted frame holds several inputs (some hidden); the typed one is the one with the longest value.
  const values = await frame.locator('input').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value)).catch(() => null);
  return values ? values.reduce((a, b) => (b.length > a.length ? b : a), '') : null;
}

/**
 * Reads the result once the gateway has sent the browser back to the site.
 * Older builds returned to `/portal?payment=success&inv=…`; current builds return to
 * `/portal?inv=…&statusIndicator=…` and show a "Payment Successful!" dialog instead.
 */
async function returnPageOutcome(page: Page): Promise<PaymentResult['outcome']> {
  if (/[?&]payment=success\b/.test(page.url())) return 'success';
  const success = page.getByText(/payment successful|payment confirmed/i).first();
  const failure = page.getByText(/payment (failed|unsuccessful|declined)|transaction was unsuccessful/i).first();
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await success.isVisible().catch(() => false)) return 'success';
    if (await failure.isVisible().catch(() => false)) return 'unsuccessful';
    await page.waitForTimeout(1000);
  }
  return 'unsuccessful';
}

export async function expectPaymentSuccess(result: PaymentResult) {
  expect(result.outcome, `payment finished at ${result.finalUrl}`).toBe('success');
  expect(result.invoice).toMatch(/^M12-/);
}
