// @ts-check
import { test, expect } from '@playwright/test';
import { getAuthStorageStatePath } from './globals';

const FIELD_LABEL = 'Minimum number of projects to show the project filter';

/**
 * Set the minimum number of projects from the Lizmap configuration form
 * @param {import('@playwright/test').Page} page Playwright page logged in as admin
 * @param {string} value Minimum number of projects to set
 */
async function setMinProjects(page, value) {
    await page.goto('/admin.php/admin/config', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Modify' }).click();
    await page.waitForURL('admin.php/admin/config/editServices', { waitUntil: 'domcontentloaded' });
    await page.getByLabel(FIELD_LABEL).fill(value);
    await page.getByRole('button', { name: 'Save' }).click();
}

test.describe('Projects page filter', () => {

    test.use({ storageState: getAuthStorageStatePath('admin') });

    test('Filter placeholder and default minimum', async ({ page }) => {
        await page.goto('/index.php', { waitUntil: 'domcontentloaded' });

        const search = page.locator('#search');
        await expect(search).toHaveAttribute('data-min-projects', '1');
        await expect(search).toBeVisible();
        await expect(page.locator('#search-project')).toHaveAttribute('placeholder', 'Filter the maps');
    });

    test('Administration: field, default, min, max and value on the projects page', {
        tag: '@write',
    }, async ({ page }) => {
        // Several saves of the configuration form: more time than the default
        test.slow();

        // Display of the configuration: new field with its default value
        await page.goto('/admin.php/admin/config', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('th').filter({ hasText: FIELD_LABEL })).toBeVisible();
        await expect(page.locator('#_projectFilterMinProjects')).toHaveText('1');

        // Edition form: field with its default value
        await page.getByRole('link', { name: 'Modify' }).click();
        await page.waitForURL('admin.php/admin/config/editServices', { waitUntil: 'domcontentloaded' });
        await expect(page.getByLabel(FIELD_LABEL)).toHaveValue('1');

        // Values out of bounds are refused: the form is not saved
        for (const refused of ['0', '1001']) {
            await setMinProjects(page, refused);
            await expect(page).toHaveURL(/editServices|saveServices/);
            await page.goto('/admin.php/admin/config', { waitUntil: 'domcontentloaded' });
            await expect(page.locator('#_projectFilterMinProjects')).toHaveText('1');
        }

        try {
            // Maximum value: more projects required than available, the filter is hidden
            await setMinProjects(page, '1000');
            await page.waitForURL('admin.php/admin/config', { waitUntil: 'domcontentloaded' });
            await expect(page.locator('#_projectFilterMinProjects')).toHaveText('1000');

            await page.goto('/index.php', { waitUntil: 'domcontentloaded' });
            await expect(page.locator('#search')).toHaveAttribute('data-min-projects', '1000');
            await expect(page.locator('#search')).toBeHidden();

            // Value below the number of projects: the filter is displayed
            await setMinProjects(page, '2');
            await page.waitForURL('admin.php/admin/config', { waitUntil: 'domcontentloaded' });
            await expect(page.locator('#_projectFilterMinProjects')).toHaveText('2');

            await page.goto('/index.php', { waitUntil: 'domcontentloaded' });
            await expect(page.locator('#search')).toHaveAttribute('data-min-projects', '2');
            await expect(page.locator('#search')).toBeVisible();
        } finally {
            // Restore the default value
            await setMinProjects(page, '1');
            await page.waitForURL('admin.php/admin/config', { waitUntil: 'domcontentloaded' });
            await expect(page.locator('#_projectFilterMinProjects')).toHaveText('1');
        }
    });
});
