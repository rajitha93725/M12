import { expect, type Locator, type Page } from '@playwright/test';

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** The site is a client-rendered app; give it time to hydrate after navigation. */
export async function visit(page: Page, path: string, settleMs = 3000) {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForTimeout(settleMs);
}

export const bodyText = async (page: Page) => page.locator('body').innerText();

export async function expectNotFound(page: Page) {
  await expect(page.getByText('This page could not be found')).toBeVisible();
}

/** yyyy-mm-dd, offset from today. */
export function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/** Checkbox that belongs to a visible label (the forms wrap label + checkbox in a common container). */
export function checkboxFor(scope: Page | Locator, label: string): Locator {
  return scope
    .getByText(label, { exact: true })
    .locator('xpath=ancestor::*[.//input[@type="checkbox"]][1]')
    .locator('input[type=checkbox]')
    .first();
}

export async function setCheckbox(scope: Page | Locator, label: string, checked: boolean) {
  const box = checkboxFor(scope, label);
  if ((await box.isChecked()) !== checked) await box.click({ force: true });
  await expect(box).toBeChecked({ checked });
}

/** Native date inputs accept yyyy-mm-dd through fill(). */
export async function fillDates(scope: Locator, values: string[]) {
  const inputs = scope.locator('input[type=date]');
  const n = Math.min(values.length, await inputs.count());
  for (let i = 0; i < n; i++) await inputs.nth(i).fill(values[i]);
}
