// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project.js';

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
const MOCK_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test.describe('External WMS tool', () => {
    test('Add, inspect and remove external WMS layer', { tag: '@readonly' }, async ({ page }) => {
        await page.route('**/*mock-wms*', async (route) => {
            const isCap = /GetCapabilities/i.test(route.request().url());
            await route.fulfill({
                status: 200,
                headers: { 'Access-Control-Allow-Origin': '*' },
                contentType: isCap ? 'text/xml' : 'image/png',
                body: isCap ? MOCK_XML : MOCK_PNG,
            });
        });

        await test.step('Open project', async () => {
            const project = new ProjectPage(page, 'montpellier');
            await project.open();
        });

        const drawer = page.locator('.lizmap-external-wms-drawer');
        await test.step('Open drawer and fetch capabilities', async () => {
            await page.locator('lizmap-external-wms button').click();
            await drawer.locator('.ext-wms-url-input').fill('http://localhost:8130/mock-wms');
            await drawer.locator('button').first().click();
        });

        const select = drawer.locator('.ext-wms-select');
        await test.step('Verify sorted options and add layer', async () => {
            await expect(select).toBeVisible();
            const opts = await select.locator('optgroup[label="Group A"] option').allTextContents();
            expect(opts[0]).toContain('Alpha Layer');
            expect(opts[1]).toContain('Zeta Layer');
            await select.selectOption('l_a');
            await drawer.locator('button.btn-primary').click();
        });

        await test.step('Inspect and remove layer in treeview', async () => {
            const item = page.locator('lizmap-treeview li[data-testid="ol-Alpha Layer"]');
            await expect(item).toBeVisible();
            await item.locator('.layer-actions .icon-info-sign').click();
            await expect(page.locator('#sub-dock')).toContainText('Alpha Layer');
            await item.locator('.layer-actions button').click();
            await expect(item).not.toBeVisible();
        });
    });
});
