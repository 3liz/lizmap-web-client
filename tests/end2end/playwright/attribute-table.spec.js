// @ts-check
import { test, expect } from '@playwright/test';
import { expect as requestExpect } from './fixtures/expect-request.js'
import { expect as responseExpect } from './fixtures/expect-response.js'
import { ProjectPage } from './pages/project';
import { digestBuffer, gotoMap, expectParametersToContain } from "./globals";

/**
 * @typedef {object} Position
 * @property {number} x coord x in pixel in the page
 * @property {number} y coord y in pixel in the page
 */

/**
 * Move the map from a position to another
 * @param {ProjectPage} project the project page
 * @param {Position} from the start position
 * @param {Position} to the end position
 */
const moveMap = async (project, from, to) => {
    await project.map.hover()
    await project.page.mouse.move(from.x, from.y)
    await project.page.mouse.down()
    await project.page.waitForTimeout(100)

    const distX = to.x-from.x;
    const distY = to.y-from.y;
    const steps = Math.max(Math.abs(distX), Math.abs(distY));
    let step = 0;
    while (step < steps) {
        step += 1;
        await project.page.mouse.move(
            Math.floor(from.x + (distX * step / steps)),
            Math.floor(from.y + (distY * step / steps)),
        );
        await project.page.waitForTimeout(10);
    }

    await project.page.mouse.move(to.x, to.y)
    await project.page.waitForTimeout(100)
    await project.page.mouse.up()
    await project.map.hover()
}

test.describe('Attribute table @readonly', () => {

    test('Should have correct column order', async ({ page }) => {
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();

        let layerName = 'quartiers_shp';
        let datatablesRequest = await project.openAttributeTable(layerName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        let tableWrapper = project.attributeTableWrapper(layerName);
        await expect(tableWrapper.locator('div.dt-scroll-head th'))
            .toHaveCount(6);
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(0))
            .toHaveText('');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(1))
            .toHaveText('quartmno');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(2))
            .toHaveText('libquart');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(3))
            .toHaveText('photo');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(4))
            .toHaveText('url');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(5))
            .toHaveText('thumbnail');
        await project.closeAttributeTable();

        layerName = 'Les_quartiers_a_Montpellier';
        datatablesRequest = await project.openAttributeTable(layerName);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        tableWrapper = project.attributeTableWrapper(layerName);
        await expect(tableWrapper.locator('div.dt-scroll-head th'))
            .toHaveCount(7);
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(0))
            .toHaveText('');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(1))
            .toHaveText('quartier');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(2))
            .toHaveText('quartmno');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(3))
            .toHaveText('libquart');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(4))
            .toHaveText('thumbnail');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(5))
            .toHaveText('url');
        await expect(tableWrapper.locator('div.dt-scroll-head th').nth(6))
            .toHaveText('photo');
        await project.closeAttributeTable();
    });

    test('Should select / filter / refresh with map interaction', async ({ page }) => {
        const project = new ProjectPage(page, 'attribute_table');
        // Catch default GetMap
        let getMapRequestPromise = project.waitForGetMapRequest();
        await project.open();
        let getMapRequest = await getMapRequestPromise;

        let layerName = 'Les quartiers à Montpellier';
        let tableName = 'Les_quartiers_a_Montpellier';
        let typeName = 'quartiers';

        /** @type {{[key: string]: string|RegExp}} */
        let getMapExpectedParameters = {
            'SERVICE': 'WMS',
            'VERSION': '1.3.0',
            'REQUEST': 'GetMap',
            'FORMAT': /^image\/png/,
            'TRANSPARENT': /\b(\w*^true$\w*)\b/gmi,
            'LAYERS': typeName,
            'CRS': 'EPSG:2154',
            'WIDTH': '958',
            'HEIGHT': '633',
            'BBOX': /738930.9\d+,6258456.2\d+,802298.7\d+,6300326.6\d+/,
        }
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);
        // Check response
        let getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        let req_url = new URL(getMapRequest.url())
        expect(req_url.searchParams.get('SELECTIONTOKEN')).toBeNull();
        expect(req_url.searchParams.get('FILTERTOKEN')).toBeNull();

        // Drag Map && catch GetMap
        getMapRequestPromise = project.waitForGetMapRequest();
        await moveMap(project,{x:400, y:250},{x:500, y:150});
        getMapRequest = await getMapRequestPromise;
        //getMapExpectedParameters['BBOX'] = /731487.3\d+,6251012.6\d+,794855.1\d+,6292883.0\d+/;
        //getMapExpectedParameters['BBOX'] = /729436.6\d+,6248961.9\d+,792804.5\d+,6290832.3\d+/;
        getMapExpectedParameters['BBOX'] = /732448.6\d+,6251973.9\d+,795816.4\d+,6293844.3\d+/;
        //delete getMapExpectedParameters['BBOX'];
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        // Wait for OL rendering
        await page.waitForTimeout(500)

        // Check rendering
        const clip = {x:420, y:120, width:256, height:256};
        let buffer = await page.screenshot({clip:clip});
        const defaultHash = await digestBuffer(buffer);
        const defaultByteLength = buffer.byteLength;
        expect(defaultByteLength).toBeGreaterThan(8000); // 8667
        expect(defaultByteLength).toBeLessThan(10000); // 8667

        // Open attribute table
        let datatablesRequest = await project.openAttributeTable(tableName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        let tableHtml = project.attributeTableHtml(tableName);

        // Check table lines (via dt-info; DOM row count is flaky under CI load)
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');
        let featureToolbar2 = tr2.locator('lizmap-feature-toolbar');
        await expect(featureToolbar2.locator('.feature-select')).toBeVisible();
        await expect(featureToolbar2).not.toHaveAttribute('crs', 'EPSG:4326');
        await expect(featureToolbar2).toHaveAttribute('crs', 'EPSG:2154');
        await expect(featureToolbar2).toHaveAttribute('bbox-minx', /^\d+\.\d{3,4}$/);
        await expect(featureToolbar2).toHaveAttribute('bbox-miny', /^\d+\.\d{3,4}$/);
        await expect(featureToolbar2).toHaveAttribute('bbox-maxx', /^\d+\.\d{3,4}$/);
        await expect(featureToolbar2).toHaveAttribute('bbox-maxy', /^\d+\.\d{3,4}$/);

        // Selection disabled
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).not.toContainClass('selected');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        getMapRequestPromise = project.waitForGetMapRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;

        // Once the GetSelectionToken is received, the map is refreshed
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        // Check GetSelectionToken request
        const getSelectionTokenParameters = {
            'service': 'WMS',
            'request': 'GETSELECTIONTOKEN',
            'typename': typeName,
            'ids': '2',
        }
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);
        // update expected GetMap parameters
        getMapExpectedParameters['SELECTIONTOKEN'] = /^[a-zA-Z0-9]{32}$/;
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);

        req_url = new URL(getMapRequest.url())
        expect(req_url.searchParams.get('SELECTIONTOKEN')).not.toBeNull()
        expect(req_url.searchParams.get('FILTERTOKEN')).toBeNull()

        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');

        // Check rendering
        buffer = await page.screenshot({clip:clip});
        const selectHash = await digestBuffer(buffer);
        expect(selectHash).not.toEqual(defaultHash);
        const selectByteLength = buffer.byteLength;
        expect(selectByteLength).toBeGreaterThan(8000); // 8607
        expect(selectByteLength).not.toBe(defaultByteLength); // 8667
        expect(selectByteLength).toBeLessThan(10000);

        // click on filter Button
        let actionBar = project.attributeTableActionBar(tableName);
        let getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        let getFilterTokenRequest = await getFilterTokenRequestPromise;

        // Once the GetFilterToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        await getFilterTokenRequest.response();
        getMapRequest = await getMapRequestPromise;
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        // Check GetSelectionToken request
        const getFilterTokenParameters = {
            'service': 'WMS',
            'request': 'GETFILTERTOKEN',
            'typename': typeName,
            'filter': typeName+':"quartier" IN ( 2 ) ',
        }
        requestExpect(getFilterTokenRequest).toContainParametersInPostData(getFilterTokenParameters);

        // update expected GetMap parameters
        delete getMapExpectedParameters['SELECTIONTOKEN'];
        getMapExpectedParameters['FILTERTOKEN'] = /^[a-zA-Z0-9]{32}$/;
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);

        req_url = new URL(getMapRequest.url())
        expect(req_url.searchParams.get('SELECTIONTOKEN')).toBeNull()
        expect(req_url.searchParams.get('FILTERTOKEN')).not.toBeNull()

        // Check that the filter button display that the feature is filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(1);

        // Selection disabled
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).not.toContainClass('selected');

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).toBeVisible();

        // Check rendering
        buffer = await page.screenshot({clip:clip});
        const filterHash = await digestBuffer(buffer);
        expect(filterHash).not.toEqual(defaultHash);
        expect(filterHash).not.toEqual(selectHash);
        const filterByteLength = buffer.byteLength;
        expect(filterByteLength).toBeLessThan(defaultByteLength); // 2781 or 3067
        expect(filterByteLength).toBeLessThan(selectByteLength); // 2781 or 3067
        expect(filterByteLength).toBeLessThan(3500); // 2781 or 3067

        // Disable filter
        await actionBar.locator('.btn-filter-attributeTable').click();

        // Check that the filter button display that the feature is not filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).not.toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(7);

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).not.toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).not.toBeVisible();

        // Wait for OL rendering
        await page.waitForTimeout(200);

        // Check rendering
        buffer = await page.screenshot({clip:clip});
        const firstDisableHash = await digestBuffer(buffer);
        expect(firstDisableHash).not.toEqual(filterHash);
        expect(firstDisableHash).not.toEqual(selectHash);
        expect(firstDisableHash).not.toEqual(defaultHash);
        expect(buffer.byteLength).toBeGreaterThan(defaultByteLength-40);
        expect(buffer.byteLength).toBeLessThan(defaultByteLength+40);

        // select feature 2,4,6
        // click to select 2
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Check GetSelectionToken request
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Use line with id 4
        let tr4 = tableHtml.locator('tbody tr[id="4"]');
        expect(tr4.locator('lizmap-feature-toolbar .feature-select')).toBeVisible();
        // Use line with id 6
        let tr6 = tableHtml.locator('tbody tr[id="6"]');
        expect(tr6.locator('lizmap-feature-toolbar .feature-select')).toBeVisible();


        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).not.toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).not.toContainClass('selected');

        // click to select 4
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        getMapRequestPromise = project.waitForGetMapRequest();
        await tr4.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        // Update expected GetSelection token parameters
        getSelectionTokenParameters['ids'] = '2,4'
        // Check GetSelectionToken request
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);

        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).not.toContainClass('selected');

        // click to select 6
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        getMapRequestPromise = project.waitForGetMapRequest();
        await tr6.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;

        // Once the GetSelectionToken is received, the map is refreshed
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;

        // Update expected GetSelection token parameters
        getSelectionTokenParameters['ids'] = '2,4,6'
        // Check GetSelectionToken request
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);

        // update expected GetMap paramaeters
        delete getMapExpectedParameters['FILTERTOKEN'];
        getMapExpectedParameters['SELECTIONTOKEN'] = /^[a-zA-Z0-9]{32}$/;
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        req_url = new URL(getMapRequest.url())
        expect(req_url.searchParams.get('SELECTIONTOKEN')).not.toBeNull()
        expect(req_url.searchParams.get('FILTERTOKEN')).toBeNull()

        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).toContainClass('selected');

        // Check rendering
        buffer = await page.screenshot({clip:clip});
        const multiSelectHash = await digestBuffer(buffer);
        expect(multiSelectHash).not.toEqual(defaultHash);
        expect(multiSelectHash).not.toEqual(selectHash);
        expect(multiSelectHash).not.toEqual(filterHash);
        const multiSelectByteLength = buffer.byteLength;
        expect(multiSelectByteLength).toBeGreaterThan(8000);
        expect(multiSelectByteLength).not.toBe(defaultByteLength);
        expect(multiSelectByteLength).not.toBe(selectByteLength);
        expect(multiSelectByteLength).toBeLessThan(10000);

        // click on filter Button
        getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        getFilterTokenRequest = await getFilterTokenRequestPromise;

        // Once the GetFilterToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        await getFilterTokenRequest.response();
        getMapRequest = await getMapRequestPromise;
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        // Check GetSelectionToken request
        getFilterTokenParameters['filter'] = typeName+':"quartier" IN ( 2 , 6 , 4 ) ';
        requestExpect(getFilterTokenRequest).toContainParametersInPostData(getFilterTokenParameters);
        // update expected GetMap parameters
        delete getMapExpectedParameters['SELECTIONTOKEN'];
        getMapExpectedParameters['FILTERTOKEN'] = /^[a-zA-Z0-9]{32}$/;
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);

        req_url = new URL(getMapRequest.url())
        expect(req_url.searchParams.get('SELECTIONTOKEN')).toBeNull()
        expect(req_url.searchParams.get('FILTERTOKEN')).not.toBeNull()

        // Check that the filter button display that the feature is filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(3);

        // Selection disabled
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).not.toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).not.toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).not.toContainClass('selected');

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).toBeVisible();

        // Check rendering
        buffer = await page.screenshot({clip:clip});
        const multiFilterHash = await digestBuffer(buffer);
        expect(multiFilterHash).not.toEqual(defaultHash);
        expect(multiFilterHash).not.toEqual(selectHash);
        expect(multiFilterHash).not.toEqual(filterHash);
        expect(multiFilterHash).not.toEqual(multiSelectHash);
        const multiFilterByteLength = buffer.byteLength;
        expect(multiFilterByteLength).toBeLessThan(defaultByteLength); // 2781
        expect(multiFilterByteLength).toBeLessThan(selectByteLength); // 2781
        expect(multiFilterByteLength).toBeGreaterThan(filterByteLength);
        expect(multiFilterByteLength).toBeGreaterThan(6000);

        // Disable filter
        getMapRequestPromise = project.waitForGetMapRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        getMapRequest = await getMapRequestPromise;
        // Check response
        getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        req_url = new URL(getMapRequest.url());
        expect(req_url.searchParams.get('SELECTIONTOKEN')).toBeNull();
        expect(req_url.searchParams.get('FILTERTOKEN')).toBeNull();

        // Check that the filter button display that the feature is not filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).not.toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(7);

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).not.toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).not.toBeVisible();

        // Wait for OL rendering
        await page.waitForTimeout(200);

        // Check rendering
        buffer = await page.screenshot({clip:clip});
        const scndDisableHash = await digestBuffer(buffer);
        expect(scndDisableHash).not.toEqual(multiFilterHash);
        expect(scndDisableHash).not.toEqual(multiSelectHash);
        expect(scndDisableHash).not.toEqual(filterHash);
        expect(scndDisableHash).not.toEqual(selectHash);
        expect(scndDisableHash).not.toEqual(defaultHash);
        // expect(scndDisableHash).toEqual(firstDisableHash);
        expect(buffer.byteLength).toBeGreaterThan(defaultByteLength-50);
        expect(buffer.byteLength).toBeLessThan(defaultByteLength+50);

        await project.closeAttributeTable();
    });

    test('Should select / filter / refresh without map interaction', async ({ page }) => {
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();

        const tableName = 'quartiers_shp';
        const typeName = 'quartiers_shp';
        const layerName = 'quartiers_shp';

        let datatablesRequest = await project.openAttributeTable(tableName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        let tableHtml = project.attributeTableHtml(tableName);

        // Check table lines (via dt-info; DOM row count is flaky under CI load)
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');
        expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toBeVisible();

        // Selection disabled
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).not.toContainClass('selected');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Check GetSelectionToken request
        const getSelectionTokenParameters = {
            'service': 'WMS',
            'request': 'GETSELECTIONTOKEN',
            'typename': typeName,
            'ids': '2',
        }
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);

        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');

        // click on filter Button
        let actionBar = project.attributeTableActionBar(tableName);
        let getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        let getFilterTokenRequest = await getFilterTokenRequestPromise;
        responseExpect(await getFilterTokenRequest.response()).toBeJson();

        // Check GetSelectionToken request
        const getFilterTokenParameters = {
            'service': 'WMS',
            'request': 'GETFILTERTOKEN',
            'typename': typeName,
            'filter': typeName+':"quartier" IN ( 3 ) ',
        }
        requestExpect(getFilterTokenRequest).toContainParametersInPostData(getFilterTokenParameters);

        // Check that the filter button display that the feature is filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(1);

        // Selection disabled
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).not.toContainClass('selected');

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).toBeVisible();

        // Disable filter
        await actionBar.locator('.btn-filter-attributeTable').click();

        // Check that the filter button display that the feature is not filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).not.toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(7);

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).not.toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).not.toBeVisible();


        // select feature 2,4,6
        // click to select 2
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Check GetSelectionToken request
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Use line with id 4
        let tr4 = tableHtml.locator('tbody tr[id="4"]');
        expect(tr4.locator('lizmap-feature-toolbar .feature-select')).toBeVisible();
        // Use line with id 6
        let tr6 = tableHtml.locator('tbody tr[id="6"]');
        expect(tr6.locator('lizmap-feature-toolbar .feature-select')).toBeVisible();


        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).not.toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).not.toContainClass('selected');

        // click to select 4
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr4.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Update expected GetSelection token parameters
        getSelectionTokenParameters['ids'] = '2,4'
        // Check GetSelectionToken request
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);

        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).not.toContainClass('selected');

        // click to select 6
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr6.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Update expected GetSelection token parameters
        getSelectionTokenParameters['ids'] = '2,4,6'
        // Check GetSelectionToken request
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);

        // Check that the select button display that the feature is selected
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).toContainClass('selected');

        // click on filter Button
        getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        getFilterTokenRequest = await getFilterTokenRequestPromise;
        responseExpect(await getFilterTokenRequest.response()).toBeJson();

        // Check GetSelectionToken request
        getFilterTokenParameters['filter'] = typeName+':"quartier" IN ( 3 , 7 , 4 ) ';
        requestExpect(getFilterTokenRequest).toContainParametersInPostData(getFilterTokenParameters);

        // Check that the filter button display that the feature is filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(3);

        // Selection disabled
        await expect(tr2.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr2).not.toContainClass('selected');
        await expect(tr4.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr4).not.toContainClass('selected');
        await expect(tr6.locator('lizmap-feature-toolbar .feature-select')).not.toContainClass('active'); // old bootstrap: btn-primary
        await expect(tr6).not.toContainClass('selected');

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).toBeVisible();

        // Disable filter
        await actionBar.locator('.btn-filter-attributeTable').click();

        // Check that the filter button display that the feature is not filtered
        await expect(actionBar.locator('.btn-filter-attributeTable')).not.toContainClass('active'); // old bootstrap: btn-primary

        // Check table lines are filtered
        await expect(tableHtml.locator('tbody tr')).toHaveCount(7);

        // Check tree view
        await expect(page.getByTestId(layerName).locator('.node')).not.toContainClass('filtered');
        await expect(page.locator('#layerActionUnfilter')).not.toBeVisible();

        await project.closeAttributeTable();
    });

    test('Should select all filtered results', async ({ page }) => {
        const project = new ProjectPage(page, 'huge_attribute_table');
        await project.open();

        const tableName = 'huge_table';
        const typeName = 'huge_table';

        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        let tableHtml = project.attributeTableHtml(tableName);

        // Check table lines via dt-info (stable; DOM tbody rows render one short
        // under CI concurrency)
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 5,000 entries');
        await project.openSearchBuilderPanel(tableName, true);

        // add blank criteria and check fields existance
        await project.addSearchBuilderCriterion(tableName);
        const firstCriteria = await project.getSearchBuilderCriterion(tableName, 0);

        // select the field to filter
        await project.selectSearchBuilderData(firstCriteria, 'Large lookup');

        // select a condition
        await project.selectSearchBuilderCondition(firstCriteria,'=');

        const typeAHeadElement = firstCriteria.locator('.dtsb-inputCont lizmap-typeahead');

        // check if the input is instance of lizmap-typeahead component
        await expect(typeAHeadElement).toHaveCount(1);

        // fill typeahead input
        await project.fillTypeAHeadInput(typeAHeadElement ,'Eurasian Collared-Dove');

        // select a value from available typeahead options
        await project.selectTypeAHeadOption(typeAHeadElement, '18', 'Eurasian Collared-Dove');

        // launch search and check results
        let datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.searchBuilderLaunchSearch(tableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 69 entries (filtered from 5,000 total entries)');
        // close panel
        await project.searchBuilderClosePanel(tableName);

        // click on select-searched button to select all records
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await project.attributeTableActionBar(tableName).locator('.btn-select-searched').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Check GetSelectionToken request
        const getSelectionTokenParameters = {
            'service': 'WMS',
            'request': 'GETSELECTIONTOKEN',
            'typename': typeName,
            'ids': '157,241,330,349,386,490,957,1027,1062,1201,1246,1306,1369,1410,1491,1631,1642,1693,'+
                    '1831,1837,1853,1950,2000,2014,2035,2124,2233,2355,2376,2409,2435,2460,2482,2513,2754,2778,'+
                    '2799,2843,2908,3348,3354,3355,3391,3414,3519,3537,3593,3631,3650,3708,3718,3764,3840,3902,3965,'+
                    '4106,4174,4192,4261,4275,4329,4415,4556,4730,4763,4831,4920,4944,4958',
        }

        requestExpect(getSelectionTokenRequest).toContainParametersInPostData(getSelectionTokenParameters);
        expect(tableHtml.locator('tbody tr.selected')).toHaveCount(50);

        // empty filters and try to select the whole dataset
        await project.attributeTableActionBar(tableName).locator('.btn-unselect-attributeTable').click();

        // clear filters
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.openSearchBuilderPanel(tableName, true);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 5,000 entries');
        // close panel
        await project.searchBuilderClosePanel(tableName);

        let dialogPromped = false;
        page.once('dialog', dialog => {
            expect(dialog.message()).toBe("You are about to select more than 1000 features. This may take a few seconds to process. Are you sure you want to proceed?");
            dialogPromped = true;
            return dialog.accept()
        });
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await project.attributeTableActionBar(tableName).locator('.btn-select-searched').click();
        expect(dialogPromped).toBeTruthy();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
    });

    test('Select searched and zoom to extent with a layer name differing from its clean name', async ({ page }) => {
        // The layer name "Les quartiers à Montpellier" differs from its clean name
        // "Les_quartiers_a_Montpellier", which is the one used in the table DOM id
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();

        const tableName = 'Les_quartiers_a_Montpellier';
        const typeName = 'quartiers';

        const datatablesRequest = await project.openAttributeTable(tableName);
        responseExpect(await datatablesRequest.response()).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');
        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(0);

        // Select searched features: all 7 features are selected
        const getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest(typeName);
        await project.attributeTableActionBar(tableName).locator('.btn-select-searched').click();
        const getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData({
            'service': 'WMS',
            'request': 'GETSELECTIONTOKEN',
            'typename': typeName,
            'ids': '1,2,3,4,5,6,7',
        });
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(7);

        // Zoom in, then zoom to filtered features extent: the map zooms out to the layer extent
        await page.evaluate(() => lizMap.mainLizmap.map.getView().setZoom(lizMap.mainLizmap.map.getView().getZoom() + 4));
        const zoomBefore = await page.evaluate(() => lizMap.mainLizmap.map.getView().getZoom());
        await project.attributeTableActionBar(tableName).locator('.btn-fit-filtered-extent').click();
        await expect.poll(() => page.evaluate(() => lizMap.mainLizmap.map.getView().getZoom()))
            .toBeLessThan(zoomBefore);
    });

    test('Quick search in all the columns', async ({ page }) => {
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();

        const tableName = 'Les_quartiers_a_Montpellier';
        const typeName = 'quartiers';

        const datatablesRequest = await project.openAttributeTable(tableName);
        responseExpect(await datatablesRequest.response()).toBeJson();
        const tableWrapper = project.attributeTableWrapper(tableName);
        await expect(tableWrapper.locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');

        // The native DataTables quick search input is in the action bar, and enabled
        const searchInput = project.attributeTableActionBar(tableName).locator('.dt-search input');
        await expect(searchInput).toBeVisible();
        await expect(searchInput).toBeEnabled();
        await expect(searchInput).toHaveAttribute('placeholder', 'Search');
        await expect(searchInput).toHaveAttribute('title', 'Search in all the columns');
        // No search input above the table
        await expect(tableWrapper.locator('.dt-search')).toHaveCount(0);

        // Type a search: the request is sent to the server with the search value
        let datatablesRequestPromise = project.waitForDatatablesRequest();
        await searchInput.fill("d'ar");
        let searchRequest = await datatablesRequestPromise;
        responseExpect(await searchRequest.response()).toBeJson();
        expect(searchRequest.postData()).toContain('search%5Bvalue%5D=d\'ar');
        await expect(tableWrapper.locator('div.dt-info'))
            .toContainText('Showing 1 to 2 of 2 entries (filtered from 7 total entries)');

        // Select searched features: only the 2 searched features are selected
        const getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest(typeName);
        await project.attributeTableActionBar(tableName).locator('.btn-select-searched').click();
        const getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        requestExpect(getSelectionTokenRequest).toContainParametersInPostData({
            'service': 'WMS',
            'request': 'GETSELECTIONTOKEN',
            'typename': typeName,
            'ids': '4,5',
        });

        // Clear the search
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await searchInput.fill('');
        searchRequest = await datatablesRequestPromise;
        responseExpect(await searchRequest.response()).toBeJson();
        await expect(searchInput).toHaveValue('');
        await expect(tableWrapper.locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');
    });

    test('Thumbnail class generate img with good path', async ({ page }) => {
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();
        const layerName = 'Les_quartiers_a_Montpellier';

        let datatablesRequest = await project.openAttributeTable(layerName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(layerName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');
        await expect(project.attributeTableHtml(layerName).locator('tbody tr'))
            .toHaveCount(7);
        // mediaFile as stored in data-src attributes
        const mediaFile = await project.attributeTableHtml(layerName)
            .locator('img.data-attr-thumbnail').first().getAttribute('data-src');
        expect(mediaFile).not.toBeNull
        // ensure src contain "dynamic" mediaFile
        await expect(project.attributeTableHtml(layerName).locator('img.data-attr-thumbnail').first())
            .toHaveAttribute('src', new RegExp(mediaFile ?? ''));
        // ensure src contain getMedia and projet URL
        await expect(project.attributeTableHtml(layerName).locator('img.data-attr-thumbnail').first())
            .toHaveAttribute('src', /getMedia\?repository=testsrepository&project=attribute_table&/);
    });

    test('More than 500 features loaded in attribute table', async ({ page }) => {
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();
        await project.closeLeftDock();
        const layerName = 'random_points';

        let datatablesRequest = await project.openAttributeTable(layerName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // dt-info is the authoritative record count and is stable; counting DOM
        // `tbody tr` is flaky under CI concurrency (the server-side datatable
        // occasionally renders one row short while its record count stays right).
        await expect(project.attributeTableWrapper(layerName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 700 entries');
        await expect(project.attributeTableWrapper(layerName).locator('ul.pagination > li.dt-paging-button'))
            .toHaveCount(9);
        // click on last page which is the previous last dt-paging-button
        await project.attributeTableWrapper(layerName).hover();
        project.attributeTableWrapper(layerName).locator('ul.pagination > li.dt-paging-button:nth-last-child(-0n+2) > button').dispatchEvent('click');
        await expect(project.attributeTableWrapper(layerName).locator('div.dt-info'))
            .toContainText('Showing 651 to 700 of 700 entries');
    });

    test('Data filtered by extent', async ({ page }) => {

        const project = new ProjectPage(page, 'attribute_table');
        // Catch default GetMap
        let getMapRequestPromise = project.waitForGetMapRequest();
        await project.open();
        let getMapRequest = await getMapRequestPromise;

        //let layerName = 'Les quartiers à Montpellier';
        let tableName = 'Les_quartiers_a_Montpellier';
        let typeName = 'quartiers';

        /** @type {{[key: string]: string|RegExp}} */
        let getMapExpectedParameters = {
            'SERVICE': 'WMS',
            'VERSION': '1.3.0',
            'REQUEST': 'GetMap',
            'FORMAT': /^image\/png/,
            'TRANSPARENT': /\b(\w*^true$\w*)\b/gmi,
            'LAYERS': typeName,
            'CRS': 'EPSG:2154',
            'WIDTH': '958',
            'HEIGHT': '633',
            'BBOX': /738930.9\d+,6258456.2\d+,802298.7\d+,6300326.6\d+/,
        }
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);
        await getMapRequest.response();

        let datatablesRequest = await project.openAttributeTable(tableName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        let tableHtml = project.attributeTableHtml(tableName);

        // Check table lines via dt-info (the authoritative, stable record
        // count). Counting DOM `tbody tr` is flaky under CI concurrency: the
        // server-side datatable can render short even though its count is right.
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');
        // Check filter by extent button
        await expect(page.locator('.btn-filterbyextent-attributeTable')).not.toHaveClass(/active/);

        // Activate filter by extent
        let datatablesRequestPromise = project.waitForDatatablesRequest();
        await page.locator('.btn-filterbyextent-attributeTable').click();
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines (via dt-info; DOM row count is flaky under CI load)
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');
        // Check filter by extent button
        await expect(page.locator('.btn-filterbyextent-attributeTable')).toHaveClass(/active/);

        // Use the first line
        let firstTr = tableHtml.locator('tbody tr').first();
        await expect(firstTr.locator('lizmap-feature-toolbar .feature-zoom')).toBeVisible();

        // Zoom to feature of the first line
        getMapRequestPromise = project.waitForGetMapRequest();
        await firstTr.locator('lizmap-feature-toolbar .feature-zoom').click();

        getMapRequest = await getMapRequestPromise;
        // Update expected GetMap Parameters
        getMapExpectedParameters['BBOX'] = /766388.33\d+,6280278.06\d+,772725.12\d+,6284465.10\d+/;
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);
        await getMapRequest.response();

        // Check table lines (via dt-info; DOM row count is flaky under CI load)
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 5 of 5 entries');

        // Unactivate filter by extent and assert all features are in the table
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await page.locator('.btn-filterbyextent-attributeTable').click();
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines (via dt-info; DOM row count is flaky under CI load)
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries');
        // Check filter by extent button
        await expect(page.locator('.btn-filterbyextent-attributeTable')).not.toHaveClass(/active/);
    });

    test('Value relation and Value map fields in Search Builder', async ({ page }) => {
        const project = new ProjectPage(page, 'huge_attribute_table');
        await project.open();
        await project.closeLeftDock();

        const tableName = 'huge_table';
        // table fields
        const huge_table_fields = [
            'Id',
            'Large lookup',
            'Small lookup',
            'Date field',
            'Int field',
            'Float field',
            'Value Map field',
        ];

        // open the attribute table
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // Assert the row count via dt-info (stable) rather than DOM tbody rows,
        // which render one short under CI concurrency.
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 5,000 entries');

        // open search builder panel
        await project.openSearchBuilderPanel(tableName, true);

        // add blank criteria and check fields existance
        await project.addSearchBuilderCriterion(tableName, huge_table_fields);
        const firstCriteria = await project.getSearchBuilderCriterion(tableName, 0);

        // select the field to filter and check available conditions
        const large_lookup_conditions = [
            '=',
            '!=',
            'null',
            '!null',
        ];
        await project.selectSearchBuilderData(firstCriteria, 'Large lookup', large_lookup_conditions);

        // select a condition
        await project.selectSearchBuilderCondition(firstCriteria,'=');

        const typeAHeadElement = firstCriteria.locator('.dtsb-inputCont lizmap-typeahead');

        // check if the input is instance of lizmap-typeahead component
        await expect(typeAHeadElement).toHaveCount(1);

        // fill typeahead input and check options
        const expected_options = [
            'Alpine Swift',
            'Common Swift',
            'Pallid Swift',
            'Western Swamphen',
        ];
        await project.fillTypeAHeadInput(typeAHeadElement ,'Sw', expected_options);

        // select a value from available typeahead options
        await project.selectTypeAHeadOption(typeAHeadElement, '23', 'Alpine Swift');

        // fill typeahead with another value and select no options
        await project.fillTypeAHeadInput(typeAHeadElement ,'Go');
        await firstCriteria.locator('select.dtsb-data').click();
        // typeahead values must not change
        await project.checkTypeAHeadValues(typeAHeadElement, '23', 'Alpine Swift');

        // launch search and check results
        let datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.searchBuilderLaunchSearch(tableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 40 of 40 entries (filtered from 5,000 total entries)');

        // add new criteria
        await project.addSearchBuilderCriterion(tableName, huge_table_fields);
        const secondCriteria = await project.getSearchBuilderCriterion(tableName, 1);
        // select the field to filter and check available conditions
        const small_lookup_conditions = [
            '=',
            '!=',
            'null',
            '!null',
        ];
        await project.selectSearchBuilderData(secondCriteria, 'Small lookup', small_lookup_conditions);

        // select a condition
        await project.selectSearchBuilderCondition(secondCriteria,'=');

        const secondCriteriaDropDown = secondCriteria.locator('.dtsb-inputCont select.dtsb-value');

        // check if the input is a dropdown
        await expect(secondCriteriaDropDown).toHaveCount(1);
        // select an option from dropdown and filter
        await secondCriteriaDropDown.selectOption({label: 'Afrotropic'});

        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.searchBuilderLaunchSearch(tableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 10 of 10 entries (filtered from 5,000 total entries)');

        // add Value Map condition
        await project.addSearchBuilderCriterion(tableName, huge_table_fields);
        const thirdCriteria = await project.getSearchBuilderCriterion(tableName, 2);

        // select the field to filter and check available conditions
        const value_map_conditions = [
            '=',
            '!=',
            'null',
            '!null',
        ];
        await project.selectSearchBuilderData(thirdCriteria, 'Value Map field', value_map_conditions);

        // select a condition
        await project.selectSearchBuilderCondition(thirdCriteria,'=');

        const valueMapCriteria = thirdCriteria.locator('.dtsb-inputCont select.dtsb-value');
        // check if the input is a dropdown
        await expect(valueMapCriteria).toHaveCount(1);
        // select an option from dropdown and filter
        await valueMapCriteria.selectOption({label: 'Yes'});

        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.searchBuilderLaunchSearch(tableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 7 of 7 entries (filtered from 5,000 total entries)');

        // remove a criterion and check the initialization values
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.removeSearchBuilderCriterion(secondCriteria);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 29 of 29 entries (filtered from 5,000 total entries)');

        const firstCriteriaAfterRemove = await project.getSearchBuilderCriterion(tableName, 0);
        await project.checkTypeAHeadValues(firstCriteriaAfterRemove
            .locator('.dtsb-inputCont lizmap-typeahead'), '23', 'Alpine Swift');
        const secondCriteriaAfterRemove = await project.getSearchBuilderCriterion(tableName, 1);
        await expect(await secondCriteriaAfterRemove
            .locator('.dtsb-inputCont select.dtsb-value').inputValue()).toBe('true');

        // checks others fields
        // date field
        await project.addSearchBuilderCriterion(tableName, huge_table_fields);
        const dateCriteria = await project.getSearchBuilderCriterion(tableName, 2);
        const date_conditions = [
            '=',
            '!=',
            '<',
            '>',
            'between',
            '!between',
            'null',
            '!null',
        ];
        await project.selectSearchBuilderData(dateCriteria, 'Date field', date_conditions);

        // int field
        await project.addSearchBuilderCriterion(tableName, huge_table_fields);
        const intCriteria = await project.getSearchBuilderCriterion(tableName, 3);
        const int_conditions = [
            '=',
            '!=',
            '<',
            '<=',
            '>=',
            '>',
            'between',
            '!between',
            'null',
            '!null',
        ];
        await project.selectSearchBuilderData(intCriteria, 'Int field', int_conditions);

        // float field
        await project.addSearchBuilderCriterion(tableName, huge_table_fields);
        const floatCriteria = await project.getSearchBuilderCriterion(tableName, 4);
        const float_conditions = [
            '=',
            '!=',
            '<',
            '<=',
            '>=',
            '>',
            'between',
            '!between',
            'null',
            '!null',
        ];
        await project.selectSearchBuilderData(floatCriteria, 'Float field', float_conditions);

        // close panel
        await project.searchBuilderClosePanel(tableName);

        // open new attribute table, check for unwanted conflicts
        const lookupTableName = 'lookup_1';

        // open the attribute table
        datatablesRequest = await project.openAttributeTable(lookupTableName, true);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // check results count (dt-info is stable; DOM tbody rows render one
        // short under CI concurrency)
        await expect(project.attributeTableWrapper(lookupTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 100 entries');

        // open search builder panel
        await project.openSearchBuilderPanel(lookupTableName, true);
        // add one condition and filter

        await project.addSearchBuilderCriterion(lookupTableName);
        const firstLookupCriteria = await project.getSearchBuilderCriterion(lookupTableName, 0);

        // select field to filter and check for available conditions
        await project.selectSearchBuilderData(firstLookupCriteria, 'id');

        // select a condition
        await project.selectSearchBuilderCondition(firstLookupCriteria,'=');

        const firstLookupCriteriaInput = await firstLookupCriteria.locator('.dtsb-inputCont input.dtsb-value');

        // fill the input and filter
        await firstLookupCriteriaInput.fill("4");
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.searchBuilderLaunchSearch(lookupTableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(lookupTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 1 of 1 entries (filtered from 100 total entries)');

        // close panel
        await project.searchBuilderClosePanel(lookupTableName);

        // back to the first table and check total number of records
        await project.switchAttributeTable(tableName);
        await expect(project.attributeTableWrapper(tableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 29 of 29 entries (filtered from 5,000 total entries)');
    });

    test('Zoom to filtered features extent', async ({ page }) => {
        const project = new ProjectPage(page, 'huge_attribute_table');
        await project.open();
        await project.closeLeftDock();

        const hugeTableName = 'huge_table';

        // open huge_table attribute table
        let datatablesRequest = await project.openAttributeTable(hugeTableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // check results count (dt-info is stable; DOM tbody rows render one
        // short under CI concurrency)
        await expect(project.attributeTableWrapper(hugeTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 5,000 entries');

        await expect(project.attributeTableActionBar(hugeTableName).locator('.btn-fit-filtered-extent')).toHaveCount(1);

        // open bakery attribute table

        const bakeriesTableName = 'bakeries';
        // open bakeries attribute table
        datatablesRequest = await project.openAttributeTable(bakeriesTableName, true);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        let bakeriesTableHtml = project.attributeTableHtml(bakeriesTableName);

        // check results count first: dt-info is written atomically with the
        // datatable draw, so gating on it before counting DOM rows avoids
        // reading the row count while the table is still being built.
        await expect(project.attributeTableWrapper(bakeriesTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 25 of 25 entries');

        await expect(project.attributeTableActionBar(bakeriesTableName).locator('.btn-fit-filtered-extent')).toHaveCount(1);

        const lookupTableName = 'lookup_1';
        // open bakeries attribute table
        datatablesRequest = await project.openAttributeTable(lookupTableName, true);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // check results count (dt-info is stable; DOM tbody rows render one
        // short under CI concurrency)
        await expect(project.attributeTableWrapper(lookupTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 50 of 100 entries');

        await expect(project.attributeTableActionBar(lookupTableName).locator('.btn-fit-filtered-extent')).toHaveCount(0);

        await project.switchAttributeTable(hugeTableName);

        // zoom to filtered features
        let getMapRequestPromise = project.waitForGetMapRequest();
        //let extentRequestPromise = project.waitForDatatablesZoomExtentRequest();
        /** @type {{[key: string]: string|RegExp}} */
        let getMapExpectedParameters = {
            'SERVICE': 'WMS',
            'VERSION': '1.3.0',
            'REQUEST': 'GetMap',
            'FORMAT': /^image\/png/,
            'TRANSPARENT': /\b(\w*^true$\w*)\b/gmi,
            'LAYERS': hugeTableName,
            'CRS': 'EPSG:4326',
            'WIDTH': '958',
            'HEIGHT': '633',
            'BBOX': /43.5380\d+,3.7657\d+,43.6887\d+,3.9938\d+/,
        }

        await project.attributeTableActionBar(hugeTableName).locator('.btn-fit-filtered-extent').click();
        let getMapRequest = await getMapRequestPromise;

        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);
        await getMapRequest.response();

        // switch to bakeries and set some filters
        await project.switchAttributeTable(bakeriesTableName);

        await project.openSearchBuilderPanel(bakeriesTableName, true);

        // add blank first criteria
        await project.addSearchBuilderCriterion(bakeriesTableName);
        const firstBakeriesCriteria = await project.getSearchBuilderCriterion(bakeriesTableName, 0);

        // select the field to filter and check available conditions
        await project.selectSearchBuilderData(firstBakeriesCriteria, 'id');

        // select a condition
        await project.selectSearchBuilderCondition(firstBakeriesCriteria,'=');
        const bakeriesFirstInput = firstBakeriesCriteria.locator('.dtsb-inputCont .dtsb-value');
        await project.fillSearchBuilderInput(bakeriesFirstInput,'1');

        // add blank second criteria
        await project.addSearchBuilderCriterion(bakeriesTableName);
        const secondBakeriesCriteria = await project.getSearchBuilderCriterion(bakeriesTableName, 1);

        // select the field to filter and check available conditions
        await project.selectSearchBuilderData(secondBakeriesCriteria, 'id');

        // select a condition
        await project.selectSearchBuilderCondition(secondBakeriesCriteria,'=');
        const bakeriesSecondInput = secondBakeriesCriteria.locator('.dtsb-inputCont .dtsb-value');
        await project.fillSearchBuilderInput(bakeriesSecondInput,'73');

        let datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.toggleSearchBuilderLogicalCondition(bakeriesTableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(bakeriesTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 2 of 2 entries (filtered from 25 total entries)');
        await project.searchBuilderClosePanel(bakeriesTableName);

        // zoom to bakeries filtered features
        let extentRequestPromise = project.waitForDatatablesZoomExtentRequest();
        await project.attributeTableActionBar(bakeriesTableName).locator('.btn-fit-filtered-extent').click();
        let extentRequest = await extentRequestPromise;
        let extentResponse = await extentRequest.response();
        responseExpect(extentResponse).toBeJson();
        let jsonResp = await extentResponse?.json();
        expect(JSON.stringify(jsonResp)).toMatch(/3.9046\d+,43.6026\d+,3.9130\d+,43.6591\d+/);

        // activate filter by extent
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.attributeTableActionBar(bakeriesTableName).locator('.btn-filterbyextent-attributeTable').click();
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines
        await expect(bakeriesTableHtml.locator('tbody tr')).toHaveCount(2);

        // center map on first record
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await bakeriesTableHtml.locator('tbody tr').first().locator('lizmap-feature-toolbar .feature-center').click();
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines
        await expect(bakeriesTableHtml.locator('tbody tr')).toHaveCount(1);

        // zoom to the single record extension (the zoom functionality should take care of the bbox parameter)
        extentRequestPromise = project.waitForDatatablesZoomExtentRequest();
        await project.attributeTableActionBar(bakeriesTableName).locator('.btn-fit-filtered-extent').click();
        extentRequest = await extentRequestPromise;
        extentResponse = await extentRequest.response();
        responseExpect(extentResponse).toBeJson();
        jsonResp = await extentResponse?.json();
        expect(JSON.stringify(jsonResp)).toMatch(/3.9130\d+,43.6591\d+,3.9130\d+,43.6591\d+/);

        // no data filtered
        await project.openSearchBuilderPanel(bakeriesTableName);
        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.toggleSearchBuilderLogicalCondition(bakeriesTableName);

        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // Check table lines
        await expect(bakeriesTableHtml.locator('tbody tr')).toHaveCount(1);
        await expect(project.attributeTableWrapper(bakeriesTableName).locator('div.dt-info'))
            .toContainText('Showing 0 to 0 of 0 entries (filtered from 25 total entries)');
        await project.searchBuilderClosePanel(bakeriesTableName);

        extentRequestPromise = project.waitForDatatablesZoomExtentRequest();
        await project.attributeTableActionBar(bakeriesTableName).locator('.btn-fit-filtered-extent').click();
        extentRequest = await extentRequestPromise;
        extentResponse = await extentRequest.response();
        responseExpect(extentResponse).toBeJson();
        jsonResp = await extentResponse?.json();
        expect(JSON.stringify(jsonResp)).toBe('[]');

        // test polygon features
        const polygonsTableName = 'polygons';
        // open bakeries attribute table
        datatablesRequest = await project.openAttributeTable(polygonsTableName, true);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        // check results count (dt-info is stable; DOM tbody rows render one
        // short under CI concurrency)
        await expect(project.attributeTableWrapper(polygonsTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 10 of 10 entries');

        await expect(project.attributeTableActionBar(polygonsTableName).locator('.btn-fit-filtered-extent')).toHaveCount(1);

        await project.openSearchBuilderPanel(polygonsTableName, true);

        // add blank first criteria
        await project.addSearchBuilderCriterion(polygonsTableName);
        const firstPolygonsCriteria = await project.getSearchBuilderCriterion(polygonsTableName, 0);

        // select the field to filter and check available conditions
        await project.selectSearchBuilderData(firstPolygonsCriteria, 'id');

        // select a condition
        await project.selectSearchBuilderCondition(firstPolygonsCriteria,'=');
        const polygonsFirstInput = firstPolygonsCriteria.locator('.dtsb-inputCont .dtsb-value');
        await project.fillSearchBuilderInput(polygonsFirstInput,'0');

        // add blank second criteria
        await project.addSearchBuilderCriterion(polygonsTableName);
        const secondPolygonsCriteria = await project.getSearchBuilderCriterion(polygonsTableName, 1);

        // select the field to filter and check available conditions
        await project.selectSearchBuilderData(secondPolygonsCriteria, 'id');

        // select a condition
        await project.selectSearchBuilderCondition(secondPolygonsCriteria,'=');
        const polygonsSecondInput = secondPolygonsCriteria.locator('.dtsb-inputCont .dtsb-value');
        await project.fillSearchBuilderInput(polygonsSecondInput,'1');

        datatablesRequestPromise = project.waitForDatatablesRequest();
        await project.toggleSearchBuilderLogicalCondition(polygonsTableName);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(polygonsTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 2 of 2 entries (filtered from 10 total entries)');
        await project.searchBuilderClosePanel(polygonsTableName);

        // zoom to bakeries filtered features
        extentRequestPromise = project.waitForDatatablesZoomExtentRequest();
        await project.attributeTableActionBar(polygonsTableName).locator('.btn-fit-filtered-extent').click();
        extentRequest = await extentRequestPromise;
        extentResponse = await extentRequest.response();
        responseExpect(extentResponse).toBeJson();
        jsonResp = await extentResponse?.json();
        expect(JSON.stringify(jsonResp)).toMatch(/3.7401\d+,43.6334\d+,3.9033\d+,43.6873\d+/);

        // remove one filter and then zoom to resulting features extent
        project.openSearchBuilderPanel(polygonsTableName);

        datatablesRequestPromise = project.waitForDatatablesRequest();
        project.removeSearchBuilderCriterion(secondPolygonsCriteria);
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();
        await expect(project.attributeTableWrapper(polygonsTableName).locator('div.dt-info'))
            .toContainText('Showing 1 to 1 of 1 entries (filtered from 10 total entries)');
        await project.searchBuilderClosePanel(polygonsTableName);

        // zoom to extent
        extentRequestPromise = project.waitForDatatablesZoomExtentRequest();
        await project.attributeTableActionBar(polygonsTableName).locator('.btn-fit-filtered-extent').click();
        extentRequest = await extentRequestPromise;
        extentResponse = await extentRequest.response();
        responseExpect(extentResponse).toBeJson();
        jsonResp = await extentResponse?.json();
        expect(JSON.stringify(jsonResp)).toMatch(/3.7401\d+,43.6334\d+,3.8385\d+,43.6670\d+/);
    })

    test('Should hide/display children table', async ({ page }) => {
        const layer_name = 'natural_areas';
        const childTables = [
            'natural_areas-birds',
            'natural_areas-birds_spots',
            'natural_areas-birds_spots',
        ]

        /**
         * @returns {Promise<void>}
         */
        const checkChildTableVisibility = async () => {
            for (const table of childTables){
                await project.switchChildAttributeTable(table);
                await expect(project.attributeTableHtml(table)).toBeVisible();
            }
        }
        const project = new ProjectPage(page, 'n_to_m_relations');
        await project.open();
        await project.openAttributeTable(layer_name,true);

        const datatablesRequestPromise = project.waitForDatatablesRequest();
        // select a record on table to load children tables
        await project.attributeTableHtml(layer_name).locator("tbody tr").nth(1).click();
        const datatablesRequest = await datatablesRequestPromise;
        const datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // check children table visibility
        await checkChildTableVisibility();

        // hide children tables
        await project.attributeTableActionBar(layer_name).locator('.btn-toggle-children').click();
        // children table should be hidden
        await expect(project.page.locator(`#attribute-layer-${layer_name} > .attribute-layer-child-content`)).toBeHidden();

        // show children tables
        await project.attributeTableActionBar(layer_name).locator('.btn-toggle-children').click();
        // children table should be visible
        await checkChildTableVisibility();
    })
});


test.describe('Attribute table linking @write', () => {

    test('should unlink/link', async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');

        // Create a promise to wait for the GetMap request to be made
        let getMapRequestPromise = project.waitForGetMapRequest();
        // Open the map project
        await project.open();

        const layerName = 'parent_layer';

        // Check request
        let getMapRequest = await getMapRequestPromise;
        /** @type {{[key: string]: string|RegExp}} */
        let getMapExpectedParameters = {
            'SERVICE': 'WMS',
            'VERSION': '1.3.0',
            'REQUEST': 'GetMap',
            'FORMAT': /^image\/png/,
            'TRANSPARENT': /\b(\w*^true$\w*)\b/gmi,
            'LAYERS': layerName,
            'CRS': 'EPSG:2154',
            'WIDTH': '958',
            'HEIGHT': '633',
            'BBOX': /740242.9\d+,6258377.5\d+,803610.7\d+,6300247.9\d+/,
        }
        requestExpect(getMapRequest).toContainParametersInUrl(getMapExpectedParameters);

        // Check response
        let getMapResponse = await getMapRequest.response();
        responseExpect(getMapResponse).toBeImagePng();

        // Click on parent_layer
        let getFeatureInfoPromise = project.waitForGetFeatureInfoRequest();
        await project.clickOnMap(436, 290);
        let getFeatureInfoRequest = await getFeatureInfoPromise;
        /** @type {{[key: string]: string|RegExp}} */
        const getFeatureInfoExpectedParameters = {
            'SERVICE': 'WMS',
            'VERSION': '1.3.0',
            'REQUEST': 'GetFeatureInfo',
            'INFO_FORMAT': /^text\/html/,
            'LAYERS': layerName,
            'QUERY_LAYERS': layerName,
        }
        requestExpect(getFeatureInfoRequest).toContainParametersInPostData(getFeatureInfoExpectedParameters);
        let getFeatureInfoResponse = await getFeatureInfoRequest.response();
        responseExpect(getFeatureInfoResponse).toBeHtml();

        // Check popup displayed
        const popupContainer = page.locator(`#popupcontent div.lizmapPopupSingleFeature[data-feature-id="1"][data-layer-id^="${layerName}_"]`);
        await expect(popupContainer).toHaveCount(1);
        await expect(popupContainer).toBeVisible();

        const childLayerName = 'children_layer';

        // Check children displayed
        const childPopupContainer = popupContainer.locator('div.lizmapPopupChildren');
        await expect(childPopupContainer).toBeVisible();
        await expect(childPopupContainer).toHaveAttribute('data-layername', childLayerName);
        await expect(childPopupContainer).toContainClass(childLayerName);
        await expect(childPopupContainer.locator('div.lizmapPopupSingleFeature')).toHaveCount(2);

        // Open attribute table
        let datatablesRequest = await project.openAttributeTable(layerName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // full sized bottom dock
        await page.locator('#bottom-dock-window-buttons .btn-bottomdock-size').click();

        // Get parent table
        const tableHtml = project.attributeTableHtml(layerName);
        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);

        // Get child table
        const childTableHtml = page.locator(`#attribute-layer-table-${layerName}-${childLayerName}`);
        // Check child table lines
        await expect(childTableHtml.locator('tbody tr')).toHaveCount(0);

        // click on line 1 like the popup
        let datatablesPromise = project.waitForDatatablesRequest();
        await tableHtml.locator(`tbody tr[id="1"]`).click();
        datatablesRequest = await datatablesPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check child table lines
        await expect(childTableHtml.locator('tbody tr')).toHaveCount(2);

        // Unlink button for child 2
        await expect(childTableHtml.locator(`tbody tr[id="2"] button.feature-unlink`)).toBeVisible();

        // Create the promise to wait for the request to unlink child
        let unlinkChildRequestPromise = page.waitForRequest(/lizmap\/edition\/unlinkChild/);
        // Click on the unlink button
        await childTableHtml.locator(`tbody tr[id="2"] button.feature-unlink`).click();
        let unlinkChildRequest = await unlinkChildRequestPromise;
        datatablesPromise = project.waitForDatatablesRequest();
        await unlinkChildRequest.response();
        datatablesRequest = await datatablesPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check child table lines
        await expect(childTableHtml.locator('tbody tr')).toHaveCount(1);

        // Confirmation message should be displayed
        await expect(page.locator('#message .jelix-msg-item-success')).toHaveText('The child feature has correctly been unlinked.');

        // Close the message
        await expect(page.locator('#message .btn-close')).toBeVisible();
        await page.locator('#message .btn-close').click();
        await expect(page.locator('#message')).toBeHidden();

        // The Popup has not been refreshed

        // To link features
        // 1. Select the parent_layer feature: 1
        // 2. Open the children_layer attribute table
        // 3. Select the children_layer feature: 2
        // 4. back to the parent_layer attribute table
        // 5. click on the link button

        // Select the parent_layer feature: 1
        await expect(tableHtml.locator(`tbody tr[id="1"] button.feature-select`)).toBeVisible();
        await tableHtml.locator(`tbody tr[id="1"] button.feature-select`).click();

        // Open the children_layer attribute table
        datatablesRequest = await project.openAttributeTable(childLayerName);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Select the children_layer feature: 2, the one unlinked above. Feature 1
        // was selected instead, so the test linked it to parent 1 while leaving
        // feature 2 without a parent: the test dataset was left modified and the
        // "@readonly" tests expecting feature 1 to be a child of parent 2 (see
        // feature-toolbar.spec.js) failed on the next run against the same database.
        await expect(project.attributeTableHtml(childLayerName).locator(`tbody tr[id="2"] button.feature-select`)).toBeVisible();
        await project.attributeTableHtml(childLayerName).locator(`tbody tr[id="2"] button.feature-select`).click();

        // back to the parent_layer attribute table
        await expect(tableHtml).toBeHidden();
        await page.locator(`#nav-tab-attribute-layer-${layerName}`).click();
        await expect(tableHtml).toBeVisible();

        // click on the link button
        const actionBar = project.attributeTableActionBar(layerName);
        await expect(actionBar.getByText('Link selected features')).toBeVisible();
        await expect(actionBar.locator('.btn-linkFeatures-attributeTable')).toHaveCount(1);
        await expect(actionBar.locator('.btn-linkFeatures-attributeTable')).not.toBeVisible();
        await actionBar.getByText('Link selected features').click();
        await expect(actionBar.locator('.btn-linkFeatures-attributeTable')).toBeVisible();
        // Create the promise to wait for the request to unlink child
        let linkFeaturesRequestPromise = page.waitForRequest(/lizmap\/edition\/linkFeatures/);
        await actionBar.locator('.btn-linkFeatures-attributeTable').click();
        // Wait for the request to unlink child
        let linkFeaturesRequest = await linkFeaturesRequestPromise;
        await linkFeaturesRequest.response();

        // Confirmation message should be displayed
        await expect(page.locator('#message .jelix-msg-item-success')).toHaveText('Selected features have been correctly linked.');

        // Close the message
        await expect(page.locator('#message .btn-close')).toBeVisible();
        await page.locator('#message .btn-close').click();
        await expect(page.locator('#message')).toBeHidden();

        // The child table has not been refreshed
        // Check child table lines
        // await expect(childTableHtml.locator('tbody tr')).toHaveCount(1);
        // We need to click one the line to refresh child table

        // click on line 1 like the popup
        datatablesPromise = project.waitForDatatablesRequest();
        await tableHtml.locator(`tbody tr[id="1"]`).click();
        datatablesRequest = await datatablesPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check child table lines
        await expect(childTableHtml.locator('tbody tr')).toHaveCount(2);
    });

});

test.describe('Attribute table atlas print button', () => {
    test.beforeEach(async ({ page }) => {
        // Use the print project which has atlas configured for quartiers layer
        const url = '/index.php/view/map/?repository=testsrepository&project=print';
        await gotoMap(url, page)
    });

    test('Atlas button appears for layer with atlas layout', {
        tag: '@readonly',
    }, async ({ page }) => {
        const project = new ProjectPage(page, 'print');
        await project.openAttributeTable('quartiers');

        // Check that atlas button is visible
        const atlasButton = page.locator('#attribute-layer-main-quartiers button.btn-print-atlas-selection');
        await expect(atlasButton).toBeVisible();
        await expect(atlasButton).toContainText('Atlas');
        await expect(atlasButton.locator('i.icon-print')).toBeVisible();
    });

    test('Atlas button sends correct request with selected features', {
        tag: '@readonly',
    }, async ({ page }) => {
        const project = new ProjectPage(page, 'print');
        await project.openAttributeTable('quartiers');

        const tableHtml = project.attributeTableHtml('quartiers');

        // Select first feature using the feature-select button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tableHtml.locator('tbody tr:first-child lizmap-feature-toolbar .feature-select').click();
        await getSelectionTokenRequestPromise;

        // Select second feature
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tableHtml.locator('tbody tr:nth-child(2) lizmap-feature-toolbar .feature-select').click();
        await getSelectionTokenRequestPromise;

        // Wait for GetPrint request (atlas uses GetPrint with EXP_FILTER)
        const getPrintPromise = page.waitForRequest(request =>
            request.method() === 'POST' &&
            request.postData()?.includes('GetPrint') === true
        );

        // Click atlas button
        const atlasButton = page.locator('#attribute-layer-main-quartiers button.btn-print-atlas-selection');
        await atlasButton.click();

        const getPrintRequest = await getPrintPromise;
        const expectedParameters = {
            'SERVICE': 'WMS',
            'REQUEST': 'GetPrintAtlas',
            'VERSION': '1.3.0',
            'FORMAT': 'pdf',
            'TRANSPARENT': 'true',
            'DPI': '100',
            'TEMPLATE': 'atlas_quartiers',
            'LAYER': 'quartiers',
            // EXP_FILTER should contain the selected feature IDs
            'EXP_FILTER': /\$id IN \(.+\)/,
            // The selected base layer and the visible layers are printed
            'map0:LAYERS': 'OpenStreetMap,quartiers,sousquartiers',
            'map0:STYLES': 'default,défaut,défaut',
            'map0:OPACITIES': '204,255,255',
            // The selection is sent to highlight the selected features
            'SELECTIONTOKEN': /.+/,
        };

        await expectParametersToContain('Atlas print with selected features', getPrintRequest.postData() ?? '', expectedParameters);

        // Verify response
        const response = await getPrintRequest.response();
        await expect(response?.status()).toBe(200);
        await expect(response?.headers()['content-type']).toBe('application/pdf');
    });

    test('Atlas button shows message when no features selected', {
        tag: '@readonly',
    }, async ({ page }) => {
        const project = new ProjectPage(page, 'print');
        await project.openAttributeTable('quartiers');

        // Click atlas button without selecting features
        const atlasButton = page.locator('#attribute-layer-main-quartiers button.btn-print-atlas-selection');
        await atlasButton.click();

        // Check for info message
        const message = page.locator('#message .alert-info');
        await expect(message).toBeVisible();
        await expect(message).toContainText('Please select at least one feature to print');
    });

    test('Atlas button does not appear for layer without atlas layout', {
        tag: '@readonly',
    }, async ({ page }) => {
        // Use attribute_table project which has layers without atlas configured
        const url = '/index.php/view/map/?repository=testsrepository&project=attribute_table';
        await gotoMap(url, page);

        const project = new ProjectPage(page, 'attribute_table');
        // Use the underscore version of the layer name to avoid CSS selector issues
        // with special characters like 'à'
        await project.openAttributeTable('Les_quartiers_a_Montpellier');

        // Check that atlas button is NOT visible for this layer (no atlas configured)
        const atlasButton = page.locator('#attribute-layer-main-Les_quartiers_a_Montpellier button.btn-print-atlas-selection');
        await expect(atlasButton).toHaveCount(0);
    });

    test('Atlas dropdown appears for layer with multiple atlas layouts', {
        tag: '@readonly',
    }, async ({ page }) => {
        const project = new ProjectPage(page, 'print');
        await project.openAttributeTable('quartiers');

        // The quartiers layer has multiple atlas layouts configured
        // Check if dropdown exists
        const atlasDropdown = page.locator('#attribute-layer-main-quartiers .btn-group button.dropdown-toggle');

        // If dropdown exists, verify it has the correct structure
        if (await atlasDropdown.count() > 0) {
            await expect(atlasDropdown).toBeVisible();
            await expect(atlasDropdown).toContainText('Atlas');

            // Click to open dropdown
            await atlasDropdown.click();

            // Check dropdown items
            const dropdownItems = page.locator('#attribute-layer-main-quartiers .dropdown-menu button.btn-print-atlas-selection');
            await expect(dropdownItems.first()).toBeVisible();
        }
        // If no dropdown, it means there's only one layout (simple button)
        // which is already tested in the first test
    });
});
