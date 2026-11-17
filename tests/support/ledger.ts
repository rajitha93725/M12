import { expect, type Page } from '@playwright/test';
import { adminAt, row, rowText } from './admin';

/**
 * Financial Ledger rows for the given invoices, e.g.
 * "M12-M758780940-393 Standard Member User ... TICKET M12 TEST Public Ticket LKR 102.60 LKR 2.60 LKR 100.00 SUCCESS ..."
 */
export async function ledgerRows(admin: Page, invoices: string[]): Promise<Record<string, string>> {
  await adminAt(admin, 'Financial Ledger');
  const search = admin.getByPlaceholder('Search invoice, payer, title...');
  const out: Record<string, string> = {};
  for (const invoice of invoices) {
    await search.fill(invoice);
    const r = row(admin, invoice);
    await expect(r).toBeVisible();
    out[invoice] = await rowText(r);
  }
  return out;
}

export async function ledgerRow(admin: Page, invoice: string): Promise<string> {
  return (await ledgerRows(admin, [invoice]))[invoice];
}
