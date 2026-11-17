/** Dummy constitution, updated version by version: members must always see the current version. */
import { test, expect, openAs, knownDefect } from '../support/fixtures';
import { testName } from '../support/env';
import { adminAt, row, statusBadge } from '../support/admin';
import { deleteDocument, docsSeenByMember, documentFileUrl, makeConstitutionPdf, uploadDocument } from '../support/content';

test.describe.configure({ mode: 'serial' });

const V1 = testName('Constitution v1.0');
const V2 = testName('Constitution v2.0');
const SECURITY_DOC = testName('Storage Check');

test.afterAll(async ({ browser }) => {
  const admin = await openAs(browser, 'admin');
  for (const name of [V1, V2, SECURITY_DOC]) await deleteDocument(admin, name).catch(() => {});
  await admin.context().close();
});

test('M12-T013 Constitution versioning: v1.0 → v2.0, members see only the current version @visibility', async ({ browser, admin, standard, premium }, testInfo) => {
  const v1Pdf = testInfo.outputPath('constitution-v1.0.pdf');
  const v2Pdf = testInfo.outputPath('constitution-v2.0.pdf');
  await makeConstitutionPdf(browser, v1Pdf, '1.0');
  await makeConstitutionPdf(browser, v2Pdf, '2.0');

  await test.step('Admin publishes v1.0 → both tiers see it', async () => {
    await uploadDocument(admin, V1, v1Pdf, 'Dummy constitution - version 1.0');
    for (const member of [standard, premium]) expect(await docsSeenByMember(member, [V1, V2])).toEqual([V1]);
    expect(await documentFileUrl(standard, V1), 'View PDF opens the file').toMatch(/^https?:\/\//);
  });

  await test.step('Admin publishes v2.0 → both versions listed', async () => {
    await uploadDocument(admin, V2, v2Pdf, 'Dummy constitution - version 2.0');
    for (const member of [standard, premium]) expect(await docsSeenByMember(member, [V1, V2])).toEqual([V1, V2]);
  });

  await test.step('Admin hides v1.0 → members see only v2.0', async () => {
    await adminAt(admin, 'Member Docs');
    await statusBadge(row(admin, V1)).click();
    await expect(statusBadge(row(admin, V1))).toHaveText(/hidden|inactive/i);
    for (const member of [standard, premium]) expect(await docsSeenByMember(member, [V1, V2])).toEqual([V2]);
  });

  await test.step('Admin deletes both versions → members see none', async () => {
    await deleteDocument(admin, V1);
    await deleteDocument(admin, V2);
    for (const member of [standard, premium]) expect(await docsSeenByMember(member, [V1, V2])).toEqual([]);
  });
});

test('M12-T013b Deleted members-only document is not downloadable anonymously (DEF-02) @security', async ({ browser, admin, standard, playwright }, testInfo) => {
  knownDefect('DEF-02', 'member documents live in a public storage bucket and are never removed');
  const pdf = testInfo.outputPath('constitution-security.pdf');
  await makeConstitutionPdf(browser, pdf, 'security-check');
  await uploadDocument(admin, SECURITY_DOC, pdf, 'Dummy document for the storage access check');
  const fileUrl = await documentFileUrl(standard, SECURITY_DOC);
  await deleteDocument(admin, SECURITY_DOC);

  const anonymous = await playwright.request.newContext();
  const response = await anonymous.get(fileUrl);
  await anonymous.dispose();
  expect(response.status(), `anonymous GET of a deleted member document: ${fileUrl}`).not.toBe(200);
});
