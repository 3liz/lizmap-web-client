// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project.js';

const MOCK_CAPABILITIES_XML = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<WMS_Capabilities version="1.3.0">',
    '  <Service>',
    '    <Name>WMS</Name>',
    '    <Title>Mock External WMS</Title>',
    '  </Service>',
    '  <Capability>',
    '    <Layer>',
    '      <Title>Mock External WMS</Title>',
    '      <Layer>',
    '        <Title>Group Alpha</Title>',
    '        <Layer queryable="1">',
    '          <Name>layer_zeta</Name>',
    '          <Title>Zeta Layer</Title>',
    '          <CRS>EPSG:3857</CRS>',
    '          <BoundingBox CRS="EPSG:3857" minx="-100000" miny="-100000" maxx="100000" maxy="100000"/>',
    '        </Layer>',
    '        <Layer queryable="1">',
    '          <Name>layer_alpha</Name>',
    '          <Title>Alpha Layer</Title>',
    '          <CRS>EPSG:3857</CRS>',
    '          <BoundingBox CRS="EPSG:3857" minx="-50000" miny="-50000" maxx="50000" maxy="50000"/>',
    '        </Layer>',
    '      </Layer>',
    '    </Layer>',
    '  </Capability>',
    '</WMS_Capabilities>'
].join('\n');

const MOCK_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('External WMS layer tree tool', () => {
    test('Add, inspect, and remove external WMS layer from layer tree', {
        tag: '@readonly',
    }, async ({ page }) => {
        await page.route('**/*mock-wms*', async (route) => {
            const url = route.request().url();
            if (/GetCapabilities/i.test(url)) {
                await route.fulfill({
                    status: 200,
                    headers: { 'Access-Control-Allow-Origin': '*' },
                    contentType: 'text/xml',
                    body: MOCK_CAPABILITIES_XML,
                });
            } else {
                await route.fulfill({
                    status: 200,
                    headers: { 'Access-Control-Allow-Origin': '*' },
                    contentType: 'image/png',
                    body: Buffer.from(MOCK_PNG_BASE64, 'base64'),
                });
            }
        });

        const project = new ProjectPage(page, 'world-3857');
        await project.open();

        const toggleBtn = page.locator('lizmap-external-wms button');
        await expect(toggleBtn).toBeVisible();
        await toggleBtn.click();

        const drawer = page.locator('.lizmap-external-wms-drawer');
        const urlInput = drawer.locator('.ext-wms-url-input');
        await expect(urlInput).toBeVisible();

        const mockUrl = new URL('/mock-wms', page.url()).toString();
        await urlInput.fill(mockUrl);
        await expect(urlInput).toHaveValue(mockUrl);
        await drawer.locator('button').first().click();

        const select = drawer.locator('.ext-wms-select');
        await expect(select, async () => {
            const txt = await drawer.innerText();
            expect(txt, `Drawer content: ${txt}`).toContain('Mock External WMS');
        }).toBeVisible();

        // Verify alphabetical sorting inside Group Alpha (Alpha Layer before Zeta Layer)
        const optionTexts = await select.locator('optgroup[label="Group Alpha"] option').allTextContents();
        expect(optionTexts[0]).toContain('Alpha Layer');
        expect(optionTexts[1]).toContain('Zeta Layer');

        // Select Alpha Layer and add it to the layer tree
        await select.selectOption('layer_alpha');
        await drawer.locator('button.btn-primary').click();

        // Verify external group and layer appear in lizmap-treeview
        const treeLayer = page.locator('lizmap-treeview li[data-testid="ol-Alpha Layer"]');
        await expect(treeLayer).toBeVisible();
        await expect(page.locator('lizmap-treeview li[data-testid="ext-Mock External WMS"]')).toBeVisible();

        // Open native Information panel (#sub-dock) via info icon
        await treeLayer.locator('.layer-actions .icon-info-sign').click();
        const subDock = page.locator('#sub-dock');
        await expect(subDock).toBeVisible();
        await expect(subDock).toContainText('Alpha Layer');

        // Remove the external layer via trash button and verify empty group cleanup
        await treeLayer.locator('.layer-actions button').click();
        await expect(treeLayer).not.toBeVisible();
        await expect(page.locator('lizmap-treeview li[data-testid="ext-Mock External WMS"]')).not.toBeVisible();
    });
});
