import { test, expect } from '../support/fixtures';
import { ADMIN_SECTIONS, adminMenu, openAdmin } from '../support/admin';
import { membershipStatus } from '../support/members';
import { visit } from '../support/ui';

test.describe('Access control', () => {
  test('M12-T001 Authentication & role-based access control @smoke', async ({ anon, standard, premium, admin }) => {
    await test.step('Anonymous visitor is sent to login for /portal and /admin', async () => {
      for (const path of ['/portal', '/admin/dashboard']) {
        await visit(anon, path);
        await expect(anon).toHaveURL(new RegExp(`/login\\?redirect=${encodeURIComponent(path)}`));
      }
    });

    await test.step('Standard member: portal shows Standard tier, /admin bounces to /portal', async () => {
      expect(await membershipStatus(standard)).toContain('LIFETIME ACTIVE');
      await visit(standard, '/admin/dashboard', 6000);
      await expect(standard).toHaveURL(/\/portal$/);
    });

    await test.step('Premium member: portal shows Premium tier, /admin bounces to /portal', async () => {
      expect(await membershipStatus(premium)).toContain('PREMIUM ACTIVE');
      await visit(premium, '/admin/dashboard', 6000);
      await expect(premium).toHaveURL(/\/portal$/);
    });

    await test.step('Super admin sees the full admin menu', async () => {
      await openAdmin(admin);
      expect(await adminMenu(admin)).toEqual([...ADMIN_SECTIONS]);
    });
  });
});
