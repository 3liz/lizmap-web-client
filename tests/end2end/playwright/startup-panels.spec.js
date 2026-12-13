// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project.js';

/**
 * Playwright Page
 * @typedef {import('@playwright/test').Page} Page
 */

/**
 * Override the options of the project config sent to the browser.
 * The server still renders the page with the options of the project file.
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
 * Get the class of the menu item of a panel, in the HTML rendered by the server.
 * @param {Page} page The playwright page
 * @param {string} project The project name
 * @param {string} dockId The panel ID
 * @param {string} params Extra parameters of the map URL
 * @returns {Promise<string>} The class attribute of the menu item
 */
async function renderedMenuItemClass(page, project, dockId, params = '') {
    const response = await page.request.get(
        `/index.php/view/map?repository=testsrepository&project=${project}${params}`
    );
    const html = await response.text();
    const match = html.match(new RegExp(`<li class="(${dockId} nav-dock[^"]*)">`));
    expect(match, `menu item ${dockId}`).not.toBeNull();
    return match ? match[1] : '';
}

test.describe('Panels opened at startup @readonly', () => {

    test('Default behaviour: layers and locate panels', async ({ page }) => {
        // The layers panel is rendered opened by the server
        expect(await renderedMenuItemClass(page, 'events', 'switcher')).toContain('active');

        const project = new ProjectPage(page, 'events');
        await project.open();

        await expect(page.locator('#mapmenu li.switcher')).toContainClass('active');
        await expect(page.locator('#switcher')).toBeVisible();
        await expect(page.locator('#mapmenu li.locate')).toContainClass('active');
        await expect(page.locator('#locate')).toBeVisible();
        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu .nav-bottomdock.active')).toHaveCount(0);
    });

    test('Layers panel hidden with the l parameter', async ({ page }) => {
        // The layers panel is rendered closed by the server
        expect(await renderedMenuItemClass(page, 'events', 'switcher', '&l=0')).not.toContain('active');

        const project = new ProjectPage(page, 'events');
        await project.openWithExtraParams({ l: 0 });

        await expect(page.locator('#mapmenu .nav-dock.active')).toHaveCount(0);
        await expect(page.locator('#switcher')).not.toBeVisible();
        // The other panels are not changed
        await expect(page.locator('#mapmenu li.locate')).toContainClass('active');
    });

    test('Panels configured in the project', async ({ page }) => {
        // The layers panel is rendered closed by the server, because another panel is configured
        expect(await renderedMenuItemClass(page, 'startup_panels', 'switcher')).not.toContain('active');

        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        // Left panel: form filter
        await expect(page.locator('#mapmenu li.switcher')).not.toContainClass('active');
        await expect(page.locator('#switcher')).not.toBeVisible();
        await expect(page.locator('#mapmenu li.filter')).toContainClass('active');
        await expect(page.locator('#filter')).toBeVisible();
        await expect(page.locator('#mapmenu .nav-dock.active')).toHaveCount(1);

        // Mini panel: closed, the locate panel is not opened
        await expect(page.locator('#mapmenu .nav-minidock.active')).toHaveCount(0);
        await expect(page.locator('#locate')).not.toBeVisible();

        // Right panel: dataviz
        await expect(page.locator('#mapmenu li.dataviz')).toContainClass('active');
        await expect(page.locator('#right-dock')).toBeVisible();
        await expect(page.locator('#dataviz')).toBeVisible();

        // Bottom panel: closed
        await expect(page.locator('#mapmenu .nav-bottomdock.active')).toHaveCount(0);
        await expect(page.locator('#bottom-dock')).not.toBeVisible();

        // The menu still opens and closes the panels
        await page.locator('#button-switcher').click();
        await expect(page.locator('#mapmenu li.switcher')).toContainClass('active');
        await expect(page.locator('#switcher')).toBeVisible();
        await expect(page.locator('#filter')).not.toBeVisible();
        await page.locator('#button-dataviz').click();
        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);
        await expect(page.locator('#right-dock')).not.toBeVisible();

        // No warning about the startup panels
        expect(project.logs.filter(log => log.message.includes('at startup'))).toHaveLength(0);
    });

    test('Tools initialized after the map layers are loaded', async ({ page }) => {
        await overrideConfigOptions(page, {
            startupDock: 'metadata',
            startupMiniDock: 'selectiontool',
            startupRightDock: '',
            startupBottomDock: 'attributeLayers',
        });
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        await expect(page.locator('#mapmenu li.metadata')).toContainClass('active');
        await expect(page.locator('#metadata')).toBeVisible();
        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu li.attributeLayers')).toContainClass('active');
        await expect(page.locator('#bottom-dock')).toBeVisible();

        // The selection tool has received the event of its panel: it is activated
        await expect(page.locator('#mapmenu li.selectiontool')).toContainClass('active');
        await expect(page.locator('#selectiontool')).toBeVisible();
        await expect(page.locator('#lizmap-selection-message')).toBeVisible();
    });

    test('Panels added by a script with lizMap.addDock', async ({ page }) => {
        await overrideConfigOptions(page, {
            startupRightDock: 'my-right-panel',
        });
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        // Log the legacy events of the panels, and the events of the panels state
        await page.evaluate(`
            lizMap.events.on({
                minidockopened: (e) => console.log(e.type + ' ' + e.id),
                minidockclosed: (e) => console.log(e.type + ' ' + e.id),
                rightdockopened: (e) => console.log(e.type + ' ' + e.id),
                rightdockclosed: (e) => console.log(e.type + ' ' + e.id),
            });
            lizMap.mainLizmap.state.addListener(
                (e) => console.log('state ' + e.type + ' ' + e.id + ' ' + e.location),
                ['dock.added', 'dock.opened', 'dock.closed']
            );
        `);
        const dockLogs = () => project.logs
            .filter(log => log.type === 'log' && /dock(opened|closed) /.test(log.message))
            .map(log => log.message);
        const stateLogs = () => project.logs
            .filter(log => log.type === 'log' && log.message.startsWith('state dock.'))
            .map(log => log.message);

        // The right panel is not available yet: the dataviz panel configured in the project is not opened
        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);

        // A panel configured at startup is opened when it is added
        await page.evaluate(`lizMap.addDock('my-right-panel', 'My right panel', 'right-dock', '<p>Right content</p>', 'icon-star')`);
        await expect(page.locator('#mapmenu li.my-right-panel')).toContainClass('active');
        await expect(page.locator('#my-right-panel')).toBeVisible();
        await expect(page.locator('#my-right-panel')).toContainText('Right content');
        expect(dockLogs()).toEqual(['rightdockopened my-right-panel']);
        expect(await page.evaluate(`lizMap.mainLizmap.state.docks.getOpened('right-dock')`)).toBe('my-right-panel');

        // The menu item of a panel added by a script opens and closes it
        await page.evaluate(`lizMap.addDock('my-mini-panel', 'My mini panel', 'minidock', '<p>Mini content</p>', 'icon-star')`);
        await expect(page.locator('#mapmenu li.my-mini-panel')).not.toContainClass('active');
        await page.locator('#button-my-mini-panel').click();
        await expect(page.locator('#mapmenu li.my-mini-panel')).toContainClass('active');
        await expect(page.locator('#my-mini-panel')).toBeVisible();

        // Its close button closes it
        await page.locator('#my-mini-panel button.btn-close').click();
        await expect(page.locator('#mapmenu li.my-mini-panel')).not.toContainClass('active');
        await expect(page.locator('#my-mini-panel')).not.toBeVisible();

        // The API opens it, and closes the panel opened at the same location
        await page.evaluate(`lizMap.mainLizmap.docks.open('dataviz')`);
        await expect(page.locator('#mapmenu li.dataviz')).toContainClass('active');
        await expect(page.locator('#mapmenu li.my-right-panel')).not.toContainClass('active');
        await expect(page.locator('#my-right-panel')).not.toBeVisible();

        expect(dockLogs()).toEqual([
            'rightdockopened my-right-panel',
            'minidockopened my-mini-panel',
            'minidockclosed my-mini-panel',
            'rightdockclosed my-right-panel',
            'rightdockopened dataviz',
        ]);

        // The panels state has the same events, and gives the state of the panels
        expect(stateLogs()).toEqual([
            'state dock.added my-right-panel right-dock',
            'state dock.opened my-right-panel right-dock',
            'state dock.added my-mini-panel minidock',
            'state dock.opened my-mini-panel minidock',
            'state dock.closed my-mini-panel minidock',
            'state dock.closed my-right-panel right-dock',
            'state dock.opened dataviz right-dock',
        ]);
        expect(await page.evaluate(`lizMap.mainLizmap.state.docks.getLocation('my-mini-panel')`)).toBe('minidock');
        expect(await page.evaluate(`lizMap.mainLizmap.state.docks.isOpen('my-mini-panel')`)).toBe(false);
        expect(await page.evaluate(`lizMap.mainLizmap.state.docks.getOpened('right-dock')`)).toBe('dataviz');
    });

    test('Panels not available', async ({ page }) => {
        await overrideConfigOptions(page, {
            // At another location
            startupRightDock: 'attributeLayers',
            // Unknown panel
            startupBottomDock: 'unknown',
        });
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu .nav-bottomdock.active')).toHaveCount(0);
        const warnings = project.logs.filter(log => log.type === 'warning' && log.message.includes('at startup'));
        expect(warnings).toHaveLength(1);
        expect(warnings[0].message).toBe(
            'The panel "attributeLayers" cannot be opened at startup in the location "right-dock".'
        );
    });
});

test.describe('Panels opened at startup on a mobile device @readonly', () => {
    test.use({ viewport: { width: 600, height: 800 } });

    test('Default behaviour: only the locate panel', async ({ page }) => {
        const project = new ProjectPage(page, 'events');
        await project.open();

        await expect(page.locator('#mapmenu .nav-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu .nav-bottomdock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu li.locate')).toContainClass('active');
    });

    test('Only the mini panel option', async ({ page }) => {
        const project = new ProjectPage(page, 'startup_panels');
        await project.open();

        // The left and right panels configured in the project are not opened
        await expect(page.locator('#mapmenu .nav-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu .nav-right-dock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu .nav-bottomdock.active')).toHaveCount(0);

        // The mini panel stays closed, as configured in the project
        await expect(page.locator('#mapmenu .nav-minidock.active')).toHaveCount(0);
        await expect(page.locator('#mapmenu li.locate')).not.toContainClass('active');
    });
});
