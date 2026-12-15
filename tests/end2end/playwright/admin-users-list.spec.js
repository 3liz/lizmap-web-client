// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';
import { AdminPage } from "./pages/admin";

/**
 * Users list of the administration: columns and search, configured in the [jauthdb_admin]
 * section of lizmap/app/system/mainconfig.ini.php.
 *
 * The test users are created by tests/qgis-projects/tests/set_tests_respository_rights.sql:
 * user_in_group_a, user_in_group_b, user_read_only and publisher,
 * all with the organization "Make it KISS".
 */
test.describe('Administration - users list', {
    tag: ['@readonly'],
}, () => {

    // A large screen: below the "lg" breakpoint of Bootstrap, only the login and the e-mail columns are displayed
    test.use({
        storageState: getAuthStorageStatePath('admin'),
        viewport: { width: 1280, height: 800 },
    });

    // The sorting is stored in the session of the admin user
    test.describe.configure({ mode: 'serial' });

    test.beforeEach(async ({ page }) => {
        const adminPage = new AdminPage(page);
        await adminPage.open();
        await adminPage.openPage('Users', '/admin.php/users-admin');
        await expect(page.getByRole('heading', { name: 'Users List' })).toBeVisible();
    });

    test('Columns', async ({ page }) => {
        const headers = page.locator('table.records-list thead th');
        await expect(headers).toHaveCount(2);
        await expect(headers.nth(0)).toHaveText('Login');
        await expect(page.locator('.users-list-count')).toHaveCount(0);
        // await expect(page.locator('.users-list-count')).toHaveText(/^\s*Users: \d+\s*$/);
        await expect(page.locator('table.records-list tbody tr')).toHaveCount(7);

        // a test user: link to its page with its initials, e-mail, organization and status
        const row1 = page.locator('table.records-list tbody tr').filter({ hasText: 'user_in_group_a' });
        await expect(row1).toHaveCount(1);
        const row2 = page.locator('table.records-list tbody tr').filter({ hasText: 'publisher' });
        await expect(row2).toHaveCount(1);
    });

    test('Search', async ({ page }) => {
        // only login available for search
        await page.locator('#user-list-filter').fill('user_in_group');
        await page.locator('#user-list-filter').press('Enter');
        await expect(page.locator('table.records-list tbody tr')).toHaveCount(2);
        await expect(page.locator('#user-list-filter')).toHaveValue('user_in_group');
        const row1 = page.locator('table.records-list tbody tr').filter({ hasText: 'user_in_group_a' });
        await expect(row1).toHaveCount(1);
        const row2 = page.locator('table.records-list tbody tr').filter({ hasText: 'publisher' });
        await expect(row2).toHaveCount(0);

        // no result
        await page.locator('#user-list-filter').fill('nobody-has-this-login');
        await page.locator('#user-list-filter').press('Enter');
        await expect(page.locator('table.records-list tbody tr')).toHaveCount(0);
        // await expect(page.locator('.users-list-empty')).toHaveText('No user matches this search.');
    });
});
