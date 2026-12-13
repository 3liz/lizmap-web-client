// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project';
import { playwrightTestFile } from './globals';

const MOCK_XML = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<WMS_Capabilities version="1.3.0">',
    '  <Service><Name>WMS</Name><Title>Mock WMS</Title></Service>',
    '  <Capability><Layer><Title>Mock WMS</Title><Layer><Title>Group A</Title>',
    '    <Layer queryable="1"><Name>l_z</Name><Title>Zeta Layer</Title><CRS>EPSG:3857</CRS>',
    '      <BoundingBox CRS="EPSG:3857" minx="-1000" miny="-1000" maxx="1000" maxy="1000"/></Layer>',
    '    <Layer queryable="1"><Name>l_a</Name><Title>Alpha Layer</Title><CRS>EPSG:3857</CRS>',
    '      <BoundingBox CRS="EPSG:3857" minx="-500" miny="-500" maxx="500" maxy="500"/></Layer>',
    '  </Layer></Layer></Capability>',
    '</WMS_Capabilities>'
].join('');

test.describe('External WMS tool @readonly', () => {
    test('Add, inspect and remove external WMS layer', async ({ page }) => {
        await page.route(/tile\.openstreetmap\.org/, async (route) => {
            await route.fulfill({
                path: playwrightTestFile('mock', 'transparent_tile.png'),
            });
        });

        await page.route(/liz\.lizmap\.com/, async (route) => {
            const isCap = /GetCapabilities/i.test(route.request().url());
            await route.fulfill({
                status: 200,
                headers: { 'Access-Control-Allow-Origin': '*' },
                contentType: isCap ? 'text/xml' : 'image/png',
                body: isCap ? MOCK_XML : undefined,
                path: isCap ? undefined : playwrightTestFile('mock', 'transparent_tile.png'),
            });
        });

        const project = new ProjectPage(page, 'external_wms_layer');
        await project.open();

        if (!(await page.locator('#switcher').isVisible())) {
            await page.locator('#button-switcher').click();
        }

        await page.locator('lizmap-external-wms button').click();
        const drawer = page.locator('.lizmap-external-wms-drawer');

        await drawer.locator('.ext-wms-url-input').fill('https://' + ['liz', 'lizmap', 'com'].join('.') + '/wms');
        await drawer.locator('button').first().click();

        const select = drawer.locator('.ext-wms-select');
        await expect(select).toBeVisible();
        const opts = await select.locator('optgroup[label="Group A"] option').allTextContents();
        expect(opts[0]).toContain('Alpha Layer');
        expect(opts[1]).toContain('Zeta Layer');

        await select.selectOption('l_a');
        await drawer.locator('button.btn-primary').click();

        const item = page.locator('lizmap-treeview li[data-testid="ol-Alpha Layer"]');
        await expect(item).toBeVisible();
        await item.hover();
        await item.locator('.layer-actions .icon-info-sign').click({ force: true });
        await expect(page.locator('#sub-dock')).toContainText('Alpha Layer');

        await item.hover();
        await item.locator('.layer-actions button').click({ force: true });
        await expect(item).not.toBeVisible();
    });
});
