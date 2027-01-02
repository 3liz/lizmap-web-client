// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project';

// 1x1 transparent PNG
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64'
);

const CAPABILITIES = `<?xml version="1.0" encoding="UTF-8"?>
<WMS_Capabilities version="1.3.0" xmlns="http://www.opengis.net/wms">
  <Service><Name>WMS</Name><Title>Test</Title></Service>
  <Capability>
    <Layer>
      <Title>Root</Title>
      <Layer><Name>ortho2018</Name><Title>Ortho 2018</Title></Layer>
      <Layer><Name>ortho2025</Name><Title>Ortho 2025</Title></Layer>
    </Layer>
  </Capability>
</WMS_Capabilities>`;

test.describe('Layer compare @readonly', () => {
    test('Compare two external WMS layers with a draggable divider', async ({ page }) => {
        const wmsRequests = [];
        await page.route('https://wms.example.com/**', async route => {
            const params = new URL(route.request().url()).searchParams;
            if (params.get('REQUEST') === 'GetCapabilities') {
                await route.fulfill({ contentType: 'text/xml', body: CAPABILITIES });
                return;
            }
            wmsRequests.push(params.get('LAYERS'));
            await route.fulfill({ contentType: 'image/png', body: PNG });
        });

        const project = new ProjectPage(page, 'base_layers');
        await project.open();

        await page.locator('#mapmenu li.layercompare a').click();
        const tool = page.locator('lizmap-layercompare');
        await expect(tool.locator('select.layercompare-left')).toBeVisible();

        // A line with the layer name is added directly
        await tool.locator('details').evaluate(details => details.open = true);
        await tool.locator('.layercompare-ext-url').fill('Ortho 2018|wms|https://wms.example.com/ows|ortho2018');
        await tool.locator('.layercompare-ext-load').click();

        // A GetCapabilities URL lists the layers to choose from
        await tool.locator('.layercompare-ext-url').fill(
            'https://wms.example.com/ows?service=wms&version=1.3.0&request=GetCapabilities'
        );
        await tool.locator('.layercompare-ext-load').click();
        await expect(tool.locator('select.layercompare-ext-layer option')).toHaveText(['Ortho 2018', 'Ortho 2025']);
        await tool.locator('select.layercompare-ext-layer').selectOption('ortho2025');
        await tool.locator('.layercompare-ext-add').click();
        await expect(tool.locator('select.layercompare-left option:checked')).toHaveText('Ortho 2018');
        await expect(tool.locator('select.layercompare-right option:checked')).toHaveText('Ortho 2025');

        await tool.locator('.layercompare-toggle').click();
        const divider = page.locator('.lizmap-layercompare-divider');
        await expect(divider).toBeVisible();
        await expect.poll(() => wmsRequests.includes('ortho2018') && wmsRequests.includes('ortho2025')).toBe(true);

        // Drag the divider to the left
        const box = await divider.boundingBox();
        await page.mouse.move(box.x + 2, box.y + 200);
        await page.mouse.down();
        await page.mouse.move(box.x - 100, box.y + 200, { steps: 5 });
        await page.mouse.up();
        expect((await divider.boundingBox()).x).toBeLessThan(box.x - 50);

        // Stop comparing removes the divider
        await tool.locator('.layercompare-toggle').click();
        await expect(divider).toHaveCount(0);

        // Closing the panel with the button of its title stops comparing
        await tool.locator('.layercompare-toggle').click();
        await expect(divider).toBeVisible();
        await page.locator('#layercompare-stop').click();
        await expect(divider).toHaveCount(0);
        expect(await page.evaluate(() => lizMap.mainLizmap.docks.isOpen('layercompare'))).toBe(false);

        // The panel can be opened with the panels API
        expect(await page.evaluate(() => lizMap.mainLizmap.docks.open('layercompare'))).toBe(true);
        await expect(page.locator('#mapmenu li.layercompare')).toHaveClass(/active/);
        await expect(tool.locator('select.layercompare-left')).toBeVisible();
    });

    test('Compare a layer with the current map', async ({ page }) => {
        const project = new ProjectPage(page, 'base_layers');
        await project.open();

        await page.locator('#mapmenu li.layercompare a').click();
        const tool = page.locator('lizmap-layercompare');

        // The current map is the first choice, and the default one on the right side
        await expect(tool.locator('select.layercompare-right option:checked')).toHaveText(/Current map/);
        await expect(tool.locator('select.layercompare-left option').first()).toHaveText(/Current map/);
        await expect(tool.locator('select.layercompare-left optgroup[label="Base layers"]')).toHaveCount(1);

        // Only the layer of the left side is added to the map
        await tool.locator('.layercompare-toggle').click();
        await expect(page.locator('.lizmap-layercompare-divider')).toBeVisible();
        const compareLayers = () => page.evaluate(() => lizMap.mainLizmap.map.toolsGroup.getLayers().getArray()
            .map(layer => layer.get('name'))
            .filter(name => name?.startsWith('layercompare-')));
        expect(await compareLayers()).toEqual(['layercompare-left']);

        // The current map on both sides: nothing to compare
        await tool.locator('select.layercompare-left').selectOption({ index: 0 });
        await expect(tool.locator('.layercompare-toggle')).toBeDisabled();
        expect(await compareLayers()).toEqual([]);
    });

    test('The tool is not available without the layerCompare option', async ({ page }) => {
        const project = new ProjectPage(page, 'world-3857');
        await project.open();

        await expect(page.locator('#mapmenu li.layercompare')).toHaveCount(0);
        expect(await page.evaluate(() => lizMap.mainLizmap.docks.isAvailable('layercompare'))).toBe(false);
    });
});
