// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';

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
        await page.goto('admin.php');
        const menuItem = page.locator('#menu').getByRole('link', { name: 'Users', exact: true });
        await menuItem.click();
        await expect(menuItem).toContainClass('active');
        await expect(page.getByRole('heading', { name: 'Users List' })).toBeVisible();
    });

    test('Columns', async ({ page }) => {
        const headers = page.locator('table.users-list thead th');
        await expect(headers).toHaveCount(7);
        await expect(headers.nth(0)).toHaveText('Username');
        await expect(headers.nth(1)).toHaveText('First name');
        await expect(headers.nth(2)).toHaveText('Last name');
        await expect(headers.nth(3)).toHaveText('Organization');
        await expect(headers.nth(5)).toHaveText('Phone number');
        await expect(page.locator('.users-list-count')).toHaveText(/^\s*Users: \d+\s*$/);

        // a test user: link to its page with its initials, e-mail, organization and status
        const row = page.locator('table.users-list tbody tr').filter({ hasText: 'user_in_group_a' });
        await expect(row.locator('a.users-list-name .user-initials')).toHaveText('UT');
        await expect(row.locator('td.users-list-email a')).toHaveAttribute('href', 'mailto:user_in_group_a@nomail.nomail');
        await expect(row.locator('td.users-list-organization')).toHaveText('Make it KISS');
        await expect(row.locator('td.users-list-status .badge')).toBeVisible();
    });

    test('Search', async ({ page }) => {
        // in the organization
        await page.locator('#user-list-filter').fill('KISS');
        await page.locator('#user-list-filter').press('Enter');
        await expect(page.locator('table.users-list tbody tr')).toHaveCount(4);
        await expect(page.locator('#user-list-filter')).toHaveValue('KISS');
        await expect(page.locator('.users-list-count')).toHaveText(/Users: 4 out of \d+/);

        // in the last name
        await page.locator('#user-list-filter').fill('Testadiferro');
        await page.locator('#user-list-filter').press('Enter');
        await expect(page.locator('table.users-list tbody tr')).toHaveCount(1);
        await expect(page.locator('table.users-list tbody tr')).toContainText('user_in_group_a');

        // no result
        await page.locator('#user-list-filter').fill('nobody-has-this-name');
        await page.locator('#user-list-filter').press('Enter');
        await expect(page.locator('.users-list-empty')).toHaveText('No user matches this search.');
    });

    test('Sorting on one column', async ({ page }) => {
        /**
         * Last names of the rows of the list
         * @returns {Promise<string[]>} The last names, in display order
         */
        const lastNames = async () => page.locator('table.users-list tbody td.users-list-lastname').allTextContents()
            .then(names => names.map(name => name.trim()));

        await page.locator('#user-list-filter').fill('KISS');
        await page.locator('#user-list-filter').press('Enter');

        const loginHeader = page.locator('table.users-list thead th.users-list-login a');
        const lastNameHeader = page.locator('table.users-list thead th.users-list-lastname a');

        // first click: ascending order on the last name only (listOrderOnOneProperty), with the search
        await lastNameHeader.click();
        await expect(lastNameHeader).toHaveClass(/sorted-asc/);
        await expect(loginHeader).not.toHaveClass(/sorted-/);
        await expect(page.locator('#user-list-filter')).toHaveValue('KISS');
        const ascending = await lastNames();
        expect(ascending).toHaveLength(4);
        expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b)));

        // second click: descending order
        await lastNameHeader.click();
        await expect(lastNameHeader).toHaveClass(/sorted-desc/);
        expect(await lastNames()).toEqual([...ascending].reverse());

        // back to the default sorting (stored in the session)
        await loginHeader.click();
        await expect(loginHeader).toHaveClass(/sorted-asc/);
        await expect(lastNameHeader).not.toHaveClass(/sorted-/);
    });
});
