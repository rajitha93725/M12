import { test, expect } from '../support/fixtures';
import { ADMIN_SECTIONS, adminMenu, isSuperAdmin, openAdmin } from '../support/admin';
import { USERS } from '../support/env';
import { memberRole, membershipStatus } from '../support/members';
import { visit } from '../support/ui';

test.describe('Access control', () => {
  test('M12-T001 Authentication & role-based access control @smoke', async ({ anon, standard, premium, admin }) => {
    await test.step('Anonymous visitor is sent to login for /portal and /admin', async () => {
      for (const path of ['/portal', '/admin/dashboard']) {
        await visit(anon, path);
        await expect(anon).toHaveURL(new RegExp(`/login\\?redirect=${encodeURIComponent(path)}`));
      }
    });

    // The /admin rule depends on the account's ROLE (USER vs ADMIN), not its tier, so read it from the directory.
    // A Standard-tier account that also holds the ADMIN role is expected to reach the admin workspace.
    const standardRole = await memberRole(admin, USERS.standard.email);
    await test.step(`Standard member (${standardRole}): portal shows Standard tier, /admin access matches the role`, async () => {
      expect(await membershipStatus(standard)).toContain('LIFETIME ACTIVE');
      await visit(standard, '/admin/dashboard', 6000);
      if (standardRole === 'USER') {
        await expect(standard).toHaveURL(/\/portal$/);
      } else {
        test.info().annotations.push({
          type: 'note',
          description: `${USERS.standard.email} has the ${standardRole} role, so the "USER is bounced from /admin" check needs an account with role USER.`,
        });
        await expect(standard).toHaveURL(/\/admin\/dashboard/);
      }
    });

    await test.step('Premium member: portal shows Premium tier, /admin bounces to /portal', async () => {
      expect(await membershipStatus(premium)).toContain('PREMIUM ACTIVE');
      await visit(premium, '/admin/dashboard', 6000);
      await expect(premium).toHaveURL(/\/portal$/);
    });

    await test.step('Admin sees the admin menu for its level (only super admins get Admin Roles)', async () => {
      const superAdmin = await isSuperAdmin(admin);
      await openAdmin(admin);
      const expected = ADMIN_SECTIONS.filter((s) => superAdmin || s !== 'Admin Roles');
      expect(await adminMenu(admin)).toEqual(expected);
    });
  });
});
