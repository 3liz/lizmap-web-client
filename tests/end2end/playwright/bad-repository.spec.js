// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';
import { AdminPage } from "./pages/admin";

test.describe('Bad repository in conf', () => {

    test.use({ storageState: getAuthStorageStatePath('admin') });

    test.beforeEach(async ({ page }) => {
        // Go to repos page
        const adminPage = new AdminPage(page);
        await adminPage.open();
        await adminPage.openPage('Maps management', '/admin.php/admin/maps');
        await expect(page.getByRole('heading', { name: 'Repositories' })).toBeVisible();
    });

    test('Badge displayed for bad repository', async ({ page }) => {
        await expect(page.locator('legend').filter({ hasText: 'badrepository' })).toBeVisible();
        await expect(page.locator('legend').filter({ hasText: 'badrepository' }).getByText('Path not found')).toBeVisible();
    });
});
