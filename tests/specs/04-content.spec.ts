/** News, job listings and committee members: admin publishes, everyone sees it, admin removes it. */
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { testName } from '../support/env';
import { row, statusBadge, adminAt } from '../support/admin';
import {
  addCommitteeMember, createNews, deleteJob, deleteNews, newsVisibility, pageMentions, postJob,
  removeCommitteeMember, renameNews,
} from '../support/content';
import { expectNotFound, visit } from '../support/ui';

test('M12-T012 News article: create → edit → delete, visible to everyone @visibility', async ({ admin, anon, standard, premium }) => {
  const title = testName('News Article');
  const edited = `${title} (Edited)`;
  const body = `Body of ${title}`;
  const viewers: [string, Page][] = [['anonymous', anon], ['standard', standard], ['premium', premium]];
  try {
    await createNews(admin, title, body);
    for (const [name, page] of viewers) {
      expect(await newsVisibility(page, title, body), `${name} after create`).toEqual({ listed: true, bodyShown: true });
    }

    await renameNews(admin, title, edited);
    for (const [name, page] of viewers) {
      expect((await newsVisibility(page, edited, body)).listed, `${name} after edit`).toBe(true);
    }

    await deleteNews(admin, edited);
    for (const [name, page] of viewers) {
      expect((await newsVisibility(page, edited, body)).listed, `${name} after delete`).toBe(false);
    }
  } finally {
    await deleteNews(admin, edited).catch(() => {});
    await deleteNews(admin, title).catch(() => {});
  }
});

test('M12-T014 Job listing: post → archive → delete @visibility', async ({ admin, anon, standard, premium }) => {
  const title = testName('QA Engineer');
  try {
    await postJob(admin, title);

    for (const member of [standard, premium]) {
      await visit(member, '/portal/jobs', 4000);
      await expect(member.getByText(title)).toBeVisible();
    }
    await visit(standard, '/portal/jobs', 4000);
    const card = standard.locator('div', { hasText: title }).filter({ has: standard.getByText(/details/i) }).last();
    const hrefs = await card.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    const jobId = hrefs.map((h) => h.match(/jobs\/([0-9a-f-]{36})/)?.[1]).find(Boolean);
    expect(jobId, 'shareable job id').toBeTruthy();

    await visit(anon, '/jobs', 4000);
    await expect(anon.getByText(title)).toBeVisible();
    await visit(anon, `/jobs/${jobId}`, 4000);
    await expect(anon.getByRole('heading', { name: title })).toBeVisible();

    await adminAt(admin, 'Job Listings');
    await statusBadge(row(admin, title)).click();
    await expect(statusBadge(row(admin, title))).toHaveText(/archived/i);

    for (const member of [standard, premium]) {
      await visit(member, '/portal/jobs', 4000);
      await expect(member.getByText(title)).toHaveCount(0);
    }
    await visit(anon, `/jobs/${jobId}`, 4000);
    await expectNotFound(anon);

    await deleteJob(admin, title);
  } finally {
    await deleteJob(admin, title).catch(() => {});
  }
});

test('M12-T015 Committee member: add → shown publicly → remove @visibility', async ({ admin, anon, standard, premium }) => {
  const designation = testName('Coordinator');
  const viewers: [string, Page][] = [['anonymous', anon], ['standard', standard], ['premium', premium]];
  try {
    await addCommitteeMember(admin, 'Premium Member User (garliccollective3@gmail.com)', designation);
    for (const [name, page] of viewers) {
      for (const path of ['/', '/committee']) expect(await pageMentions(page, path, designation), `${name} ${path}`).toBe(true);
    }

    await removeCommitteeMember(admin, designation);
    for (const [name, page] of viewers) {
      for (const path of ['/', '/committee']) expect(await pageMentions(page, path, designation), `${name} ${path}`).toBe(false);
    }
  } finally {
    await removeCommitteeMember(admin, designation).catch(() => {});
  }
});
