// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';

test.describe('Admin access pages as anonymous', () => {

    [
        { name: 'Lizmap configuration', goto: '/admin.php/admin/config', expected_url_return: /^\/admin\.php\/admin\/config.*/},
        { name: 'Maps management', goto: '/admin.php/admin/maps', expected_url_return: /^\/admin\.php\/admin\/maps.*/},
        { name: 'QGIS projects', goto: '/admin.php/admin/qgis_projects', expected_url_return: /^\/admin\.php\/admin\/qgis_projects.*/},
        { name: 'Landing page content', goto: '/admin.php/admin/landing_page_content', expected_url_return: /^\/admin\.php\/admin\/landing_page_content.*/},
        { name: 'Theme', goto: '/admin.php/admin/theme', expected_url_return: /^\/admin\.php\/admin\/theme.*/},
        { name: 'Lizmap search', goto: '/admin.php/admin/lizmap_search/show', expected_url_return: /^\/admin\.php\/admin\/lizmap_search\/show.*/},
        { name: 'Server information', goto: '/admin.php/admin/server_information', expected_url_return: /^\/admin\.php\/admin\/server_information.*/},
        { name: 'Lizmap logs', goto: '/admin.php/admin/logs', expected_url_return: /^\/admin\.php\/admin\/logs.*/},
        { name: 'Permalinks', goto: '/admin.php/admin/permalink', expected_url_return: /^\/admin\.php\/admin\/permalink.*/},
        { name: 'Users', goto: '/admin.php/users-admin', expected_url_return: /^\/admin\.php\/users-admin.*/},
        { name: 'Rights', goto: '/admin.php/acl-admin/groups', expected_url_return: /^\/admin\.php\/acl-admin\/groups.*/},
    ].forEach(({ name, goto, expected_url_return }) => {
        test(name, async ({ page }) => {
            await page.goto(goto);
            // Automatic redirection to login page
            await page.waitForURL('**/login**');
            let checked_url = new URL(page.url());
            expect(checked_url.pathname).toBe('/admin.php/auth/login');
            // The `auth_url_return` parameter contains `auth_url_return`, it's value is
            // for example `/admin.php/admin/maps?auth_url_return=%2Fadmin.php%2Fadmin%maps`
            expect(checked_url.searchParams.get('auth_url_return')).toMatch(expected_url_return);
        });
    });

    // Test the user account page
    test('User account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(goto);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Not found');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('Page access');
        // Content message
        await expect(page.locator('#content .jcommunity-error')).toHaveText('Page not available');
        // Content link
        await expect(page.locator('#content').getByRole('link')).toHaveText('Back to the login form');
        // Go to the login form
        await page.locator('#content').getByRole('link').click();
        await page.waitForURL('**/login**');
        let login_url = new URL(page.url());
        expect(login_url.pathname).toBe('/admin.php/auth/login');
        expect(login_url.searchParams.get('auth_url_return')).toBeNull();
    });
});

test.describe('Admin access pages as publisher', () => {

    test.use({ storageState: getAuthStorageStatePath('publisher') });

    [
        { name: 'Lizmap configuration', goto: '/admin.php/admin/config'},
        { name: 'Maps management', goto: '/admin.php/admin/maps'},
        //{ name: 'QGIS projects', goto: '/admin.php/admin/qgis_projects'},
        { name: 'Landing page content', goto: '/admin.php/admin/landing_page_content'},
        { name: 'Theme', goto: '/admin.php/admin/theme'},
        { name: 'Lizmap search', goto: '/admin.php/admin/lizmap_search/show'},
        //{ name: 'Server information', goto: '/admin.php/admin/server_information'},
        { name: 'Lizmap logs', goto: '/admin.php/admin/logs'},
        { name: 'Permalinks', goto: '/admin.php/admin/permalink'},
        { name: 'Users', goto: '/admin.php/users-admin'},
        { name: 'Rights', goto: '/admin.php/acl-admin/groups'},
    ].forEach(({ name, goto }) => {
        test(name, async ({ page }) => {
            await page.goto(goto);
            // Automatic redirection to dashboard
            await page.waitForURL('**/admin.php');
            let checked_url = new URL(page.url());
            expect(checked_url.pathname).toBe('/admin.php');
            // Header title
            await expect(page.locator('#title h1')).toHaveText('Administration');
            // Content title
            await expect(page.locator('#content h1')).toHaveText('Dashboard');
        });
    });

    // Test access to QGIS projects
    [
        { name: 'QGIS projects', goto: '/admin.php/admin/qgis_projects'},
    ].forEach(({ name, goto }) => {
        test(name, async ({ page }) => {
            await page.goto(goto);
            // No redirection to login page
            let account_url = new URL(page.url());
            expect(account_url.pathname).toBe(goto);
            // Header title
            await expect(page.locator('#title h1')).toHaveText('Administration');
            // Content title
            await expect(page.locator('#content h2')).toHaveText(name);
        });
    });

    // Test access to Server information
    [
        { name: 'Server information', goto: '/admin.php/admin/server_information'},
    ].forEach(({ name, goto }) => {
        test(name, async ({ page }) => {
            await page.goto(goto);
            // No redirection to login page
            let account_url = new URL(page.url());
            expect(account_url.pathname).toBe(goto);
            // Header title
            await expect(page.locator('#title h1')).toHaveText('Administration');
            // Content title
            await expect(page.locator('#content h1')).toHaveText(name);
        });
    });

    // Test the publisher's user account page
    test('Publisher\'s user account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(`${goto}?user=publisher`);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('publisher');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Administration');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('publisher\'s Profile');
    });

    // Test the user account page
    test('User account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(goto);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBeNull();
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Not found');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('Page access');
        // Content message
        await expect(page.locator('#content .jcommunity-error')).toHaveText('Page not available');
        // Content link
        await expect(page.locator('#content').getByRole('link')).toHaveText('Back to your profile');
        // Go to the login form
        await page.locator('#content').getByRole('link').click();
        await page.waitForURL(`${goto}?user=publisher`);
        account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('publisher');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Administration');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('publisher\'s Profile');
    });

    // Test the user account page
    test('Admin user account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(`${goto}?user=admin`);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('admin');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Not found');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('Page access');
        // Content message
        await expect(page.locator('#content .jcommunity-error')).toHaveText('Page not available');
        // Content link
        await expect(page.locator('#content').getByRole('link')).toHaveText('Back to your profile');
        // Go to the login form
        await page.locator('#content').getByRole('link').click();
        await page.waitForURL(`${goto}?user=publisher`);
        account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('publisher');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Administration');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('publisher\'s Profile');
    });
});

test.describe('Admin access pages as user in group a', () => {

    test.use({ storageState: getAuthStorageStatePath('user_in_group_a') });

    [
        { name: 'Lizmap configuration', goto: '/admin.php/admin/config'},
        { name: 'Maps management', goto: '/admin.php/admin/maps'},
        { name: 'QGIS projects', goto: '/admin.php/admin/qgis_projects'},
        { name: 'Landing page content', goto: '/admin.php/admin/landing_page_content'},
        { name: 'Theme', goto: '/admin.php/admin/theme'},
        { name: 'Lizmap search', goto: '/admin.php/admin/lizmap_search/show'},
        { name: 'Server information', goto: '/admin.php/admin/server_information'},
        { name: 'Lizmap logs', goto: '/admin.php/admin/logs'},
        { name: 'Permalinks', goto: '/admin.php/admin/permalink'},
        { name: 'Users', goto: '/admin.php/users-admin'},
        { name: 'Rights', goto: '/admin.php/acl-admin/groups'},
    ].forEach(({ name, goto }) => {
        test(name, async ({ page }) => {
            await page.goto(goto);
            // Automatic redirection to dashboard
            await page.waitForURL('**/admin.php');
            let checked_url = new URL(page.url());
            expect(checked_url.pathname).toBe('/admin.php');
            // Header title
            await expect(page.locator('#title h1')).toHaveText('Administration');
            // Content title
            await expect(page.locator('#content h1')).toHaveText('Dashboard');
        });
    });

    // Test the publisher's user account page
    test('Publisher\'s user account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(`${goto}?user=user_in_group_a`);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('user_in_group_a');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Administration');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('user_in_group_a\'s Profile');
    });

    // Test the user account page
    test('User account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(goto);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBeNull();
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Not found');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('Page access');
        // Content message
        await expect(page.locator('#content .jcommunity-error')).toHaveText('Page not available');
        // Content link
        await expect(page.locator('#content').getByRole('link')).toHaveText('Back to your profile');
        // Go to the login form
        await page.locator('#content').getByRole('link').click();
        await page.waitForURL(`${goto}?user=user_in_group_a`);
        account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('user_in_group_a');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Administration');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('user_in_group_a\'s Profile');
    });

    // Test the user account page
    test('Admin user account', async ({ page }) => {
        const goto = '/admin.php/auth/account/show';
        await page.goto(`${goto}?user=admin`);
        // No redirection to login page
        let account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('admin');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Not found');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('Page access');
        // Content message
        await expect(page.locator('#content .jcommunity-error')).toHaveText('Page not available');
        // Content link
        await expect(page.locator('#content').getByRole('link')).toHaveText('Back to your profile');
        // Go to the login form
        await page.locator('#content').getByRole('link').click();
        await page.waitForURL(`${goto}?user=user_in_group_a`);
        account_url = new URL(page.url());
        expect(account_url.pathname).toBe(goto);
        expect(account_url.searchParams.get('user')).toBe('user_in_group_a');
        // Header title
        await expect(page.locator('#title h1')).toHaveText('Administration');
        // Content title
        await expect(page.locator('#content h1')).toHaveText('user_in_group_a\'s Profile');
    });
});
