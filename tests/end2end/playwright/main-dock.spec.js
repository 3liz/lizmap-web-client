// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project.js';

/**
 * Playwright Page
 * @typedef {import('@playwright/test').Page} Page
 */

/**
 * Playwright Locator
 * @typedef {import('@playwright/test').Locator} Locator
 */

/**
 * Override the options of the project config sent to the browser.
 * @param {Page} page The playwright page
 * @param {object} options The options to set in the project config
 * @returns {Promise<void>} Promise
 */
async function overrideConfigOptions(page, options) {
    await page.route('**/service/getProjectConfig*', async route => {
        const response = await route.fetch();
        const json = await response.json();
        json.options = { ...json.options, ...options };
        await route.fulfill({ response, json });
    });
}

/**
 * Get the bounding box of an element, which must be displayed.
 * @param {Locator} locator The element
 * @returns {Promise<{x: number, y: number, width: number, height: number}>} The bounding box
 */
async function box(locator) {
    const boundingBox = await locator.boundingBox();
    expect(boundingBox).not.toBeNull();
    return boundingBox ?? { x: 0, y: 0, width: 0, height: 0 };
}

/**
 * Add a panel displayed in place of the map, like a project script would do.
 * @param {Page} page The playwright page
 * @returns {Promise<void>} Promise
 */
async function addReportPanel(page) {
    await page.evaluate(
        `lizMap.addDock('my-report', 'My report', 'main', '<p>Report content</p>', 'icon-star')`
    );
}

test.describe('Panels displayed in place of the map @readonly', () => {

    test('A panel added by a script, opened at startup', async ({ page }) => {
        // The startup_panels project opens the filter on the left and the dataviz on the right
        await overrideConfigOptions(page, { startupMainDock: 'my-report' });
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        // Log the legacy events of the panels, and the events of the panels state
        await page.evaluate(`
            for (const type of ['dockopened', 'rightdockopened', 'bottomdockopened', 'minidockopened']) {
                lizMap.events.on({ [type]: (e) => console.log(e.type + ' ' + e.id) });
            }
            lizMap.mainLizmap.state.addListener(
                (e) => console.log('state ' + e.type + ' ' + e.id + ' ' + e.location),
                ['dock.added', 'dock.opened', 'dock.closed']
            );
        `);

        // The panel is opened when it is added, the map is hidden
        await expect(page.locator('#map-content')).toBeVisible();
        await addReportPanel(page);
        await expect(page.locator('#mapmenu li.my-report')).toContainClass('nav-main');
        await expect(page.locator('#mapmenu li.my-report')).toContainClass('active');
        await expect(page.locator('#my-report')).toBeVisible();
        await expect(page.locator('#my-report')).toContainText('Report content');
        await expect(page.locator('#map-content')).not.toBeVisible();
        expect(await page.evaluate(`lizMap.mainLizmap.state.docks.getOpened('main')`)).toBe('my-report');

        // Only the events of the panels state: no legacy event
        const logs = project.logs.filter(log => log.type === 'log').map(log => log.message);
        expect(logs).toEqual([
            'state dock.added my-report main',
            'state dock.opened my-report main',
        ]);

        // It takes the place of the map, between the left and the right panels
        const dock = await box(page.locator('#dock'));
        const mainDock = await box(page.locator('#main-dock'));
        const rightDock = await box(page.locator('#right-dock'));
        expect(mainDock.x).toBeGreaterThanOrEqual(dock.x + dock.width - 1);
        expect(mainDock.x + mainDock.width).toBeLessThanOrEqual(rightDock.x + 1);
        expect(mainDock.height).toBeGreaterThan(dock.height - 2);

        // The bottom panel is displayed over its lower half, like over the map: its size does not change
        await page.locator('#button-attributeLayers').click();
        await expect(page.locator('#mapmenu li.attributeLayers')).toContainClass('active');
        await expect(page.locator('#mapmenu li.my-report')).toContainClass('active');
        const bottomDock = await box(page.locator('#bottom-dock'));
        const mainDockUnder = await box(page.locator('#main-dock'));
        expect(mainDockUnder).toEqual(mainDock);
        expect(bottomDock.y + bottomDock.height).toBeCloseTo(mainDock.y + mainDock.height, 0);
        expect(bottomDock.height).toBeCloseTo(mainDock.height * 0.48, 0);
        expect(bottomDock.x).toBeCloseTo(mainDock.x, 0);
        expect(bottomDock.width).toBeCloseTo(mainDock.width, 0);

        // The bottom panel is on top of the panel in place of the map
        const centerOfBottomDock = await page.evaluate(() => {
            const bottom = document.getElementById('bottom-dock');
            const rect = bottom?.getBoundingClientRect();
            if (!bottom || !rect) {
                return false;
            }
            const element = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
            return bottom.contains(element);
        });
        expect(centerOfBottomDock).toBe(true);

        // It is opaque, even without the mouse over it, to be readable over the panel
        await page.mouse.move(mainDock.x + 10, mainDock.y + 10);
        await expect(page.locator('#bottom-dock')).toHaveCSS('opacity', '1');
    });

    test('Back to the map', async ({ page }) => {
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();
        await addReportPanel(page);

        // Opened with its menu item
        await expect(page.locator('#mapmenu li.my-report')).not.toContainClass('active');
        await page.locator('#button-my-report').click();
        await expect(page.locator('#my-report')).toBeVisible();
        await expect(page.locator('#map-content')).not.toBeVisible();

        // Closed with its close button
        await page.locator('#main-dock-close').click();
        await expect(page.locator('#mapmenu li.my-report')).not.toContainClass('active');
        await expect(page.locator('#main-dock')).not.toBeVisible();
        await expect(page.locator('#map-content')).toBeVisible();

        // Opened and closed with its menu item
        await page.locator('#button-my-report').click();
        await expect(page.locator('#map-content')).not.toBeVisible();
        await page.locator('#button-my-report').click();
        await expect(page.locator('#main-dock')).not.toBeVisible();
        await expect(page.locator('#map-content')).toBeVisible();
    });

    test('Bottom panel without a panel in place of the map', async ({ page }) => {
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        // The bottom panel is at the bottom, on the lower half of the map
        await page.locator('#button-attributeLayers').click();
        await expect(page.locator('#bottom-dock')).toBeVisible();
        await expect(page.locator('#main-dock')).not.toBeVisible();
        await expect(page.locator('#map-content')).toBeVisible();
        const wrapper = await box(page.locator('#docks-wrapper'));
        const bottomDock = await box(page.locator('#bottom-dock'));
        expect(bottomDock.y + bottomDock.height).toBeCloseTo(wrapper.y + wrapper.height, 0);
        expect(bottomDock.height).toBeCloseTo(wrapper.height * 0.48, 0);
    });
});

test.describe('Panels displayed in place of the map on a mobile device @readonly', () => {
    test.use({ viewport: { width: 600, height: 800 } });

    test('The panel is opened at startup', async ({ page }) => {
        await overrideConfigOptions(page, { startupMainDock: 'my-report' });
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();
        await addReportPanel(page);

        // The main view of the project is opened, unlike the left panel
        await expect(page.locator('#mapmenu li.my-report')).toContainClass('active');
        await expect(page.locator('#my-report')).toBeVisible();
        await expect(page.locator('#map-content')).not.toBeVisible();
        await expect(page.locator('#mapmenu .nav-dock.active')).toHaveCount(0);
    });
});
