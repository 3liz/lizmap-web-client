// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';
import { AdminPage } from "./pages/admin";

/**
 * User page and edit form of the administration: fields grouped by section.
 *
 * The test user user_in_group_a (User A Testadiferro, group group_a) is created by
 * tests/qgis-projects/tests/set_tests_respository_rights.sql.
 */
test.describe('Administration - user page', {
    tag: ['@readonly'],
}, () => {

    test.use({
        storageState: getAuthStorageStatePath('admin'),
        viewport: { width: 1280, height: 800 },
    });

    /**
     * Section of the page, from its title
     * @param {import('@playwright/test').Page} page The page
     * @param {string} title The title of the section
     * @returns {import('@playwright/test').Locator} The section
     */
    const section = (page, title) => page.locator('section.admin-section')
        .filter({ has: page.getByRole('heading', { name: title, exact: true }) });

    test.beforeEach(async ({ page }) => {
        const adminPage = new AdminPage(page);
        await adminPage.open();
        await adminPage.openPage('Users', '/admin.php/users-admin');
        await expect(page.getByRole('heading', { name: 'Users List' })).toBeVisible();
    });

    test('User page', async ({ page }) => {
        await page.locator('table.records-list tbody tr').filter({ hasText: 'user_in_group_a' })
            .locator('a.users-list-name').click();
        await page.waitForURL('/admin.php/users-admin/default/view?**', { waitUntil: 'domcontentloaded' })
        await expect(page).toHaveURL(/j_user_login=user_in_group_a/);

        await expect(page.locator('.user-view-header .user-initials')).toHaveText('UT');
        await expect(section(page, 'Account')).toContainText('user_in_group_a@nomail.nomail');
        await expect(section(page, 'Personal information')).toContainText('Testadiferro');
        await expect(section(page, 'Address')).toBeVisible();
        await expect(section(page, 'Comments and other information')).toBeVisible();

        // the block of the groups (jauthdbAdminGetViewInfo event) has its own title, and only one
        await expect(section(page, 'Groups')).toHaveCount(1);
        await expect(section(page, 'Groups')).toContainText('group_a');
    });

    test('Creation form', async ({ page }) => {
        await page.getByRole('link', { name: 'Create a new user' }).click();
        await page.waitForURL('/admin.php/users-admin/default/create', { waitUntil: 'domcontentloaded' });

        const account = section(page, 'Account');
        await expect(account.locator('input[name="login"]')).toBeVisible();
        await expect(account.locator('input[name="email"]')).toBeVisible();
        await expect(section(page, 'Personal information').locator('input[name="lastname"]')).toBeVisible();

        // the password fields, when jcommunity displays them (resetAdminPasswordEnabled=off),
        // are in the account section, with the login
        const passwordFields = 'input[name="password"], input[name="password_confirm"]';
        await expect(page.locator(passwordFields)).toHaveCount(await account.locator(passwordFields).count());
    });
});
