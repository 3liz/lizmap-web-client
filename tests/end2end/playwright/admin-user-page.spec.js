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
    const section = (page, title) => page.getByText(title).locator('//following-sibling::*[1]');

    test.beforeEach(async ({ page }) => {
        const adminPage = new AdminPage(page);
        await adminPage.open();
        await adminPage.openPage('Users', '/admin.php/users-admin');
        await expect(page.getByRole('heading', { name: 'Users List' })).toBeVisible();
    });

    test('User page', async ({ page }) => {
        await page.locator('table.records-list tbody tr').filter({ hasText: 'user_in_group_a' })
            .locator('a').click();
        await page.waitForURL('/admin.php/users-admin/default/view?**', { waitUntil: 'domcontentloaded' })
        await expect(page).toHaveURL(/j_user_login=user_in_group_a/);

        const userInfo = section(page, 'Information on the user');
        await expect(userInfo).toBeVisible();
        await expect(userInfo).toContainClass('jforms-table');
        await expect(userInfo).toContainText('user_in_group_a');
        await expect(userInfo).toContainText('user_in_group_a@nomail.nomail');
        await expect(userInfo).toContainText('Testadiferro');

        const groupsList = section(page, 'Groups the user belongs to');
        await expect(groupsList).toBeVisible();
        await expect(groupsList).toContainClass('records-list');
        await expect(groupsList).toContainText('group_a');
    });

    test('Creation form', async ({ page }) => {
        await page.getByRole('link', { name: 'Create a new user' }).click();
        await page.waitForURL('/admin.php/users-admin/default/create', { waitUntil: 'domcontentloaded' });

        const form = section(page, 'Create a new user');
        await expect(form).toBeVisible();
        await expect(form).toHaveId('jforms_lizmap_account_admin');
        await expect(form.locator('input[name="login"]')).toBeVisible();
        await expect(form.locator('input[name="email"]')).toBeVisible();
        await expect(form.locator('input[name="lastname"]')).toBeVisible();

        // the password fields, when jcommunity displays them (resetAdminPasswordEnabled=off),
        // are in the account section, with the login
        const passwordFields = 'input[name="password"], input[name="password_confirm"]';
        await expect(page.locator(passwordFields)).toHaveCount(await form.locator(passwordFields).count());
    });
});
