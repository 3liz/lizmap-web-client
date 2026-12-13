// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from "./pages/project";
import { expect as requestExpect } from './fixtures/expect-request.js';
import { expect as responseExpect } from './fixtures/expect-response.js';

test.describe('Startup', () => {

    test('Zoom to features extent', async ({ page }) => {
        const project = new ProjectPage(page, 'startup');
        const getMapPromise = project.waitForGetMapRequest();
        await project.openWithExtraParams({
            'layer': 'sousquartiers',
            'filter': '"quartmno" = \'PA\' OR "quartmno" = \'HO\'',
        });

        // Wait for image stability
        await getMapPromise;

        await expect(page.locator('#message')).toBeHidden();

        // Hide all elements but #map and its children
        await page.$eval("*", el => el.style.visibility = 'hidden');
        await page.$eval("#newOlMap, #newOlMap *", el => el.style.visibility = 'visible');

        expect(await page.locator('#newOlMap').screenshot()).toMatchSnapshot('zoom-features-extent.png', {
            maxDiffPixels: 700
        });
    });

    test('Zoom to features extent and filter them with trigger_filter=yes', async ({ page }) => {
        // The permalink project has sousquartiers in the attribute table tool
        const project = new ProjectPage(page, 'permalink');
        const getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await project.openWithExtraParams({
            'layer': 'sousquartiers',
            'filter': '"quartmno" = \'PA\' OR "quartmno" = \'HO\'',
            'trigger_filter': 'yes',
        });

        // The startup features are filtered
        const getFilterTokenRequest = await getFilterTokenRequestPromise;
        requestExpect(getFilterTokenRequest).toContainParametersInPostData({
            'service': 'WMS',
            'request': 'GETFILTERTOKEN',
            'typename': 'sousquartiers',
            'filter': /^sousquartiers:"id" IN \( [0-9 ,]+ \) $/,
        });

        const getFilterTokenResponse = await getFilterTokenRequest.response();
        responseExpect(getFilterTokenResponse).toBeJson();

        // The layer is displayed as filtered and the filter can be removed
        await expect(page.locator('#layerActionUnfilter')).toBeVisible();
    });

    test('Zoom to features extent - error', async ({ page }) => {
        const project = new ProjectPage(page, 'startup');
        const getMapPromise = project.waitForGetMapRequest();
        await project.openWithExtraParams({
            'layer': 'sousquartiers',
            'filter': 'unknown_column("quartmno")',
        });

        // Wait for image stability
        await getMapPromise;

        await expect(page.locator('#message')).not.toBeHidden();
        await expect(page.locator('#lizmap-startup-features-error-message')).toHaveCount(1);
    });

    test('Zoom to features extent and show popup with popup=true', async ({ page }) => {
        const project = new ProjectPage(page, 'startup');
        const getFeatureInfoPromise = project.waitForGetFeatureInfoRequest();
        await project.openWithExtraParams({
            'layer': 'sousquartiers',
            'filter': '"quartmno" = \'PA\' OR "quartmno" = \'HO\'',
            'popup': 'true',
        });

        // Wait for the GetFeatureInfo request triggered by popup=true
        const getFeatureInfoRequest = await getFeatureInfoPromise;
        requestExpect(getFeatureInfoRequest).toContainParametersInPostData({
            'REQUEST': 'GetFeatureInfo',
            'LAYERS': 'sousquartiers',
        });

        // Wait for the GetFeatureInfo response and check it is HTML
        const getFeatureInfoResponse = await getFeatureInfoRequest.response();
        responseExpect(getFeatureInfoResponse).toBeHtml();

        // The popup dock must be visible with feature content
        await expect(project.map.locator('#liz_layer_popup')).toBeVisible();
        const singleFeatures = await project.getPopupSingleFeatures();
        await expect(singleFeatures).not.toHaveCount(0);
    });

    test('Projects with dot or space can load', async ({ page }) => {
        let project = new ProjectPage(page, 'base_layers with space');
        await project.open();
        await page.$eval("#map, #map *", el => el.style.visibility = 'visible');
        await expect(page.locator('#node-quartiers')).toHaveCount(1);

        project = new ProjectPage(page, 'base_layers.withdot');
        await project.open();
        await page.$eval("#map, #map *", el => el.style.visibility = 'visible');

        await expect(page.locator('#node-quartiers')).toHaveCount(1);
    });

    test('Layer tree is built when the translations are slow to load', async ({ page }) => {
        // Catch the page errors, like "lizDict is not defined"
        /** @type {Error[]} */
        const pageErrors = [];
        page.on('pageerror', error => pageErrors.push(error));

        // Delay the translations script, loaded after lizmap.js in the map page
        await page.route('**/view/translate*', async route => {
            await new Promise(resolve => setTimeout(resolve, 2000));
            await route.continue();
        });

        const project = new ProjectPage(page, 'layer_legends');
        await project.open();

        // The application waited for the translations to build the layer tree
        await expect(page.locator('#switcher lizmap-treeview ul li')).not.toHaveCount(0);
        expect(pageErrors.map(error => error.message)).toEqual([]);

        await page.unroute('**/view/translate*');
    });
});
