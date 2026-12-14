// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';

/**
 * Users list of the administration: columns, count, filters and sorting.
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

    /**
     * Last names of the rows of the list
     * @param {import('@playwright/test').Page} page The page
     * @returns {Promise<string[]>} The last names, in display order
     */
    const lastNames = async (page) => page.locator('table.users-list tbody td.users-list-lastname').allTextContents()
        .then(names => names.map(name => name.trim()));

    test.beforeEach(async ({ page }) => {
        await page.goto('admin.php');
        const menuItem = page.locator('#menu').getByRole('link', { name: 'Users', exact: true });
        await menuItem.click();
        await expect(menuItem).toContainClass('active');
    });

    test('Columns and count', async ({ page }) => {
        await expect(page).toHaveURL(/admin\.php\/users-admin/);
        await expect(page.getByRole('heading', { name: 'Users List' })).toBeVisible();

        const headers = page.locator('table.users-list thead th');
        await expect(headers).toHaveCount(7);
        await expect(headers.nth(0)).toHaveText('Username');
        await expect(headers.nth(1)).toHaveText('First name');
        await expect(headers.nth(2)).toHaveText('Last name');
        await expect(headers.nth(3)).toHaveText('Organization');
        await expect(headers.nth(5)).toHaveText('Phone number');

        // count without filters: "Users: N"
        await expect(page.locator('.users-list-count')).toHaveText(/^\s*Users: \d+\s*$/);

        // a test user, with its initials, its e-mail and its status
        const row = page.locator('table.users-list tbody tr').filter({ hasText: 'user_in_group_a' });
        await expect(row.locator('.user-initials')).toHaveText('UT');
        await expect(row.locator('td.users-list-email a')).toHaveAttribute('href', 'mailto:user_in_group_a@nomail.nomail');
        await expect(row.locator('td.users-list-organization')).toHaveText('Make it KISS');
        await expect(row.locator('td.users-list-status .badge')).toBeVisible();
    });

    test('Filters', async ({ page }) => {
        // keyword: in the organization
        await page.locator('#users-filter-keyword').fill('KISS');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();
        await expect(page.locator('table.users-list tbody tr')).toHaveCount(4);
        await expect(page.locator('.users-list-count')).toHaveText(/Users: 4 out of \d+/);
        await expect(page.getByRole('link', { name: 'Reset the filters' })).toBeVisible();

        // keyword and first or last name
        await page.locator('#users-filter-name').fill('Testadiferro');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();
        await expect(page.locator('table.users-list tbody tr')).toHaveCount(1);
        await expect(page.locator('table.users-list tbody tr')).toContainText('user_in_group_a');

        // group, without the other filters
        await page.getByRole('link', { name: 'Reset the filters' }).click();
        await expect(page.locator('#users-filter-keyword')).toHaveValue('');
        await page.locator('#users-filter-group').selectOption('group_b');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();
        await expect(page.locator('table.users-list tbody tr')).toHaveCount(1);
        await expect(page.locator('table.users-list tbody tr')).toContainText('user_in_group_b');
        await expect(page.locator('#users-filter-group')).toHaveValue('group_b');

        // no result
        await page.getByRole('link', { name: 'Reset the filters' }).click();
        await page.locator('#users-filter-keyword').fill('nobody-has-this-name');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();
        await expect(page.locator('.users-list-empty')).toHaveText('No user matches these filters.');
        await expect(page.locator('.users-list-count')).toHaveText(/Users: 0 out of \d+/);
    });

    test('Sorting on one column, keeping the filters', async ({ page }) => {
        await page.locator('#users-filter-keyword').fill('KISS');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();

        const lastNameHeader = page.locator('table.users-list thead th.users-list-lastname a');

        // first click: ascending order
        await lastNameHeader.click();
        await expect(lastNameHeader).toHaveClass(/sorted-asc/);
        await expect(page.locator('#users-filter-keyword')).toHaveValue('KISS');
        const ascending = await lastNames(page);
        expect(ascending).toHaveLength(4);
        expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b)));

        // second click: descending order
        await lastNameHeader.click();
        await expect(lastNameHeader).toHaveClass(/sorted-desc/);
        expect(await lastNames(page)).toEqual([...ascending].reverse());
        // the sorting is in the URL, with the filters
        await expect(page).toHaveURL(/sort=lastname/);
        await expect(page).toHaveURL(/dir=desc/);
        await expect(page).toHaveURL(/filter=KISS/);

        // the sorting is kept when the filters change
        await page.locator('#users-filter-name').fill('User');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();
        await expect(lastNameHeader).toHaveClass(/sorted-desc/);
        await page.getByRole('link', { name: 'Reset the filters' }).click();
        await page.locator('#users-filter-keyword').fill('KISS');
        await page.locator('.users-filters-form').getByRole('button', { name: 'Filter' }).click();

        // another column: only this column is sorted (the sorting is not cumulative),
        // which is also the default sorting of the list
        const loginHeader = page.locator('table.users-list thead th.users-list-login a');
        await loginHeader.click();
        await expect(loginHeader).toHaveClass(/sorted-asc/);
        await expect(page.locator('table.users-list thead .sort-link[class*="sorted-"]')).toHaveCount(1);
        await expect(lastNameHeader).not.toHaveClass(/sorted-/);
    });

    test('User page', async ({ page }) => {
        await page.locator('table.users-list tbody tr').filter({ hasText: 'user_in_group_a' })
            .locator('a.users-list-name').click();
        await expect(page).toHaveURL(/admin\.php\/users-admin.*j_user_login=user_in_group_a/);
        await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Personal information', exact: true })).toBeVisible();
        // block of the groups, with its own title
        const groups = page.locator('section.admin-section').filter({ has: page.getByRole('heading', { name: 'Groups', exact: true }) });
        await expect(groups).toHaveCount(1);
        await expect(groups).toContainText('group_a');
    });

    test('Creation form', async ({ page }) => {
        await page.locator('.admin-page-header').getByRole('link', { name: 'Create a new user' }).click();
        // the password and its confirmation are in the account section
        const account = page.locator('section.admin-section').filter({ has: page.getByRole('heading', { name: 'Account', exact: true }) });
        await expect(account.locator('input[name="password"]')).toBeAttached();
        await expect(account.locator('input[name="password_confirm"]')).toBeAttached();
    });
});
