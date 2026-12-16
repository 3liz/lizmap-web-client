// @ts-check
import { test, expect } from '@playwright/test';
import { expect as requestExpect } from './fixtures/expect-request.js'
import { expect as responseExpect } from './fixtures/expect-response.js'
import { ProjectPage } from './pages/project';
import { AdminPage } from "./pages/admin";
import { getAuthStorageStatePath } from './globals';

test.describe('Export data @readonly', () => {

    test.beforeEach(async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();
    });

    test('Check the export data button and available formats', async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');
        const tableName = 'parent_layer';

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);
    });

    test('should export the features of a spatial layer depending on the selection or filter', async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');
        const tableName = 'parent_layer';

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines
        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);

        // Check export available
        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(
            exportGroup.locator('button.btn-export-attributeTable').filter({ hasText: 'GeoJSON' })
        ).toHaveCount(1);

        // launch export
        let getFeatureRequest = await project.launchExport(tableName,'GeoJSON');

        /** @type {{[key: string]: string|RegExp}} */
        let expectedParameters = {
            'SERVICE': 'WFS',
            'REQUEST': 'GetFeature',
            'VERSION': '1.0.0',
            'OUTPUTFORMAT': 'GeoJSON',
            'TYPENAME': tableName,
            'dl': '1',
        }
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        let getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 2 features
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(2);

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        let getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        let getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check table
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        expectedParameters['SELECTIONTOKEN'] = /^[a-zA-Z0-9]{32}$/;
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 1 feature
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(1);

        // Check feature properties
        let body = await getFeatureResponse?.json();
        let feature = body.features[0];
        expect(feature).toHaveProperty('type', 'Feature');
        expect(feature).toHaveProperty('id', `${tableName}.2`);
        expect(feature).toHaveProperty('properties');
        expect(feature).toHaveProperty('geometry');
        expect(feature).not.toHaveProperty('geometry', null);

        // click on filter Button
        let actionBar = project.attributeTableActionBar(tableName);
        let getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        let getFilterTokenRequest = await getFilterTokenRequestPromise;

        // Once the GetFilterToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        await getFilterTokenRequest.response();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check table
        await expect(tableHtml.locator('tbody tr')).toHaveCount(1);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        delete expectedParameters['SELECTIONTOKEN'];
        expectedParameters['EXP_FILTER'] = '"id" IN ( 2 ) ';
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 1 feature
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(1);

        // Check body
        body = await getFeatureResponse?.json();
        feature = body.features[0];
        expect(feature).toHaveProperty('type', 'Feature');
        expect(feature).toHaveProperty('id', tableName+'.2');
        expect(feature).toHaveProperty('properties');
        expect(feature).toHaveProperty('geometry');
        expect(feature).not.toHaveProperty('geometry', null);

        // Disable filter
        await actionBar.locator('.btn-filter-attributeTable').click();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        delete expectedParameters['EXP_FILTER'];
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 2 features
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(2);
    });

    test('should export the features of a non spatial layer depending on the selection or filter', async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');
        const tableName = 'data_uids';

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines
        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr')).toHaveCount(5);

        // Check export buttons
        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);
        await expect(
            exportGroup.locator('button.btn-export-attributeTable').filter({ hasText: 'GeoJSON' })
        ).toHaveCount(1);

        // launch export
        let getFeatureRequest = await project.launchExport(tableName,'GeoJSON');

        /** @type {{[key: string]: string|RegExp}} */
        let expectedParameters = {
            'SERVICE': 'WFS',
            'REQUEST': 'GetFeature',
            'VERSION': '1.0.0',
            'OUTPUTFORMAT': 'GeoJSON',
            'TYPENAME': tableName,
            'dl': '1',
        }
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        let getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 5 features
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(5);

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(5);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        expectedParameters['FEATUREID'] = `${tableName}.2`;
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 1 feature
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(1);

        // Check body
        let body = await getFeatureResponse?.json();
        let feature = body.features[0];
        expect(feature).toHaveProperty('type', 'Feature');
        expect(feature).toHaveProperty('id', `${tableName}.2`);
        expect(feature).toHaveProperty('properties');
        expect(feature).toHaveProperty('geometry', null);

        // click on filter Button
        let actionBar = project.attributeTableActionBar(tableName);
        let getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        let getFilterTokenRequest = await getFilterTokenRequestPromise;
        await getFilterTokenRequest.response();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(1);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        delete expectedParameters['FEATUREID'];
        expectedParameters['EXP_FILTER'] = '"id" IN ( 2 ) ';
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 1 feature
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(1);

        // Check body
        body = await getFeatureResponse?.json();
        feature = body.features[0];
        expect(feature).toHaveProperty('type', 'Feature');
        expect(feature).toHaveProperty('id', tableName+'.2');
        expect(feature).toHaveProperty('properties');
        expect(feature).toHaveProperty('geometry', null);

        // Disable filter
        await actionBar.locator('.btn-filter-attributeTable').click();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(5);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        delete expectedParameters['EXP_FILTER'];
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 5 features
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(5);

        // select feature 2 and 4
        // click to select 2
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Use line with id 4
        let tr4 = tableHtml.locator('tbody tr[id="4"]');
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr4.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(5);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(2);

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');
        expectedParameters['FEATUREID'] = `${tableName}.2,${tableName}.4`;
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        // Check Body is well formed with 2 features
        responseExpect(getFeatureResponse).toHaveGeoJsonFeaturesLength(2);

        // Check body
        body = await getFeatureResponse?.json();
        feature = body.features[0];
        expect(feature).toHaveProperty('type', 'Feature');
        expect(feature).toHaveProperty('id', tableName+'.2');
        expect(feature).toHaveProperty('properties');
        expect(feature).toHaveProperty('geometry', null);
        feature = body.features[1];
        expect(feature).toHaveProperty('type', 'Feature');
        expect(feature).toHaveProperty('id', tableName+'.4');
        expect(feature).toHaveProperty('properties');
        expect(feature).toHaveProperty('geometry', null);
    });

    test('should export a filtered spatial layer whose shortname differs from its QGIS name @readonly', async ({ page }) => {
        // Regression: a filter applied to a layer whose WFS typename (shortname)
        // differs from its QGIS layer name was sent to QGIS Server as
        // EXP_FILTER='shortname:expression', which it rejects with HTTP 500.
        // The export code must strip the typename prefix as well as the QGIS
        // layer name prefix.
        // The filter + export round-trips can exceed the default 30s budget
        // under CI contention (it passed on retry); give it extra headroom.
        test.slow();
        const project = new ProjectPage(page, 'attribute_table');
        await project.open();

        const tableName = 'Les_quartiers_a_Montpellier';
        const typeName = 'quartiers';

        // Open attribute table
        const datatablesRequest = await project.openAttributeTable(tableName);
        const datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr')).toHaveCount(7);

        // Select feature 2, then filter the table on the selection. The
        // resulting request_params.filter is 'quartiers:"quartier" IN ( 2 ) '.
        const tr2 = tableHtml.locator('tbody tr[id="2"]');
        const getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        await (await getSelectionTokenRequestPromise).response();

        const actionBar = project.attributeTableActionBar(tableName);
        const getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        await (await getFilterTokenRequestPromise).response();

        await expect(tableHtml.locator('tbody tr')).toHaveCount(1);

        // Check export buttons
        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);

        // Launch export. EXP_FILTER must NOT carry the 'quartiers:' prefix.
        const getFeatureRequest = await project.launchExport(tableName, 'GeoJSON');
        /** @type {{[key: string]: string|RegExp}} */
        const expectedParameters = {
            'SERVICE': 'WFS',
            'REQUEST': 'GetFeature',
            'VERSION': '1.0.0',
            'OUTPUTFORMAT': 'GeoJSON',
            'TYPENAME': typeName,
            'dl': '1',
            'EXP_FILTER': '"quartier" IN ( 2 ) ',
        };
        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);

        const postData = getFeatureRequest.postData() ?? '';
        expect(postData).not.toMatch(/EXP_FILTER=quartiers(%3A|:)/);

        const getFeatureResponse = await getFeatureRequest.response();
        responseExpect(getFeatureResponse).toBeGeoJson();
        const body = await getFeatureResponse?.json();
        expect(body).toHaveProperty('type', 'FeatureCollection');
        expect(body.features).toHaveLength(1);
        expect(body.features[0]).toHaveProperty('id', typeName + '.2');
    });

    test('Limit available formats', async ({ page }) => {
        const tableName = 'parent_layer';

        // Catch GetProjectConfig to override export_formats for selection layer
        await page.route('**/service/getProjectConfig*', async route => {
            const response = await route.fetch();
            const json = await response.json();
            json.attributeLayers[tableName]['export_formats']  = ['xlsx', 'csv', 'ods'];
            await route.fulfill({ response, json });
        });
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();

        // Remove catching GetProjectConfig
        await page.unroute('**/service/getProjectConfig*');

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(3);
    });

    test('Export layer with max export features / selection', async ({ page }) => {
        const tableName = 'parent_layer';

        // Catch GetProjectConfig to override export_max_features for layer
        await page.route('**/service/getProjectConfig*', async route => {
            const response = await route.fetch();
            const json = await response.json();
            json.attributeLayers[tableName]['export_max_features'] = 1;
            await route.fulfill({ response, json });
        });
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();

        // Remove catching GetProjectConfig
        await page.unroute('**/service/getProjectConfig*');

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);

        // Check table lines
        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(0);

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        let getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        let getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // Check that export button is enabled
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();

        // Use line with id 1
        let tr1 = tableHtml.locator('tbody tr[id="1"]');

        // Select feature
        // click on select Button
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr1.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(2);

        // Check that export button is disabled
        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();

        // UnSelect feature 2
        // click on select Button
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // Check that export button is enabled
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();

        // Unselect feature 1
        // click on select Button
        getMapRequestPromise = project.waitForGetMapRequest();
        await tr1.locator('lizmap-feature-toolbar .feature-select').click();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(0);

        // Check that export button is disabled
        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();
    });

    test('Export layer with max export features / filter', async ({ page }) => {
        const tableName = 'parent_layer';

        // Catch GetProjectConfig to override export_max_features for layer
        await page.route('**/service/getProjectConfig*', async route => {
            const response = await route.fetch();
            const json = await response.json();
            json.attributeLayers[tableName]['export_max_features'] = 1;
            await route.fulfill({ response, json });
        });
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();

        // Remove catching GetProjectConfig
        await page.unroute('**/service/getProjectConfig*');

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);

        // Check table lines
        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(0);

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        let getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        let getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // Check that export button is enabled
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();

        // click on filter Button
        let actionBar = project.attributeTableActionBar(tableName);
        let getFilterTokenRequestPromise = project.waitForGetFilterTokenRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        let getFilterTokenRequest = await getFilterTokenRequestPromise;

        // Once the GetFilterToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        await getFilterTokenRequest.response();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check table
        await expect(tableHtml.locator('tbody tr')).toHaveCount(1);

        // Check that export button is enabled
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();

        // Disable filter
        getMapRequestPromise = project.waitForGetMapRequest();
        await actionBar.locator('.btn-filter-attributeTable').click();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);

        // Check that export button is disabled
        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();
    });

    test('Export layer with max export features / close and reopen', async ({ page }) => {
        const tableName = 'parent_layer';

        // Catch GetProjectConfig to override export_max_features for layer
        await page.route('**/service/getProjectConfig*', async route => {
            const response = await route.fetch();
            const json = await response.json();
            json.attributeLayers[tableName]['export_max_features'] = 1;
            await route.fulfill({ response, json });
        });
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();

        // Remove catching GetProjectConfig
        await page.unroute('**/service/getProjectConfig*');

        // Open attribute table and maximize it
        let datatablesRequest = await project.openAttributeTable(tableName, true);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup).toHaveCount(1);
        await expect(exportGroup).toBeVisible();

        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);

        // Check table lines
        const tableHtml = project.attributeTableHtml(tableName);
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(0);

        // Use line with id 2
        let tr2 = tableHtml.locator('tbody tr[id="2"]');

        // Select feature
        // click on select Button
        let getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        let getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        let getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        let getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // Check that export button is enabled
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();

        // Close the attribute table tab
        await project.closeLayerAttributeTable(tableName);

        // Reopen attribute table and maximize it
        datatablesRequest = await project.openAttributeTable(tableName, true);
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check table lines
        await expect(tableHtml.locator('tbody tr')).toHaveCount(2);
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // Check export button
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(exportGroup.locator('button.btn-export-attributeTable')).toHaveCount(12);

        // Use line with id 1
        let tr1 = tableHtml.locator('tbody tr[id="1"]');

        // Select feature
        // click on select Button
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr1.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(2);

        // Check that export button is disabled
        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();

        // UnSelect feature 2
        // click on select Button
        getSelectionTokenRequestPromise = project.waitForGetSelectionTokenRequest();
        await tr2.locator('lizmap-feature-toolbar .feature-select').click();
        getSelectionTokenRequest = await getSelectionTokenRequestPromise;
        // Once the GetSelectionToken is received, the map is refreshed
        getMapRequestPromise = project.waitForGetMapRequest();
        responseExpect(await getSelectionTokenRequest.response()).toBeJson();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(1);

        // Check that export button is enabled
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();

        // Unselect feature 1
        // click on select Button
        getMapRequestPromise = project.waitForGetMapRequest();
        await tr1.locator('lizmap-feature-toolbar .feature-select').click();
        getMapRequest = await getMapRequestPromise;
        responseExpect(await getMapRequest.response()).toBeImagePng();

        // Check selection in table
        await expect(tableHtml.locator('tbody tr.selected')).toHaveCount(0);

        // Check that export button is disabled
        await expect(exportGroup.locator('button.exportLayer')).toBeDisabled();
    });
});

// NOTE: do not put "@readonly" in this describe title. `--grep` matches the full
// title, so it used to select the "@write" tests below for the parallel @readonly
// run as well: they change the export permissions of `testsrepository` while the
// other tests read them, which made this file (and other @readonly specs) fail
// randomly. They now only run in the serial @write partition.
test.describe('Layer export permissions ACL', () => {
    // single_wms_points -> export enabled for group_a users
    // single_wms_points_group -> export enabled, no groups specified, inherith export permission from repository level
    // single_wms_lines_group_as_layer -> export disabled
    // single_wms_lines_group_as_layer -> export enabled for group_a, group_b users
    [
        {
            login:'__anonymous',
            enabled_groups: [],
            expected: [
                {layer:'single_wms_points', onPage:0},
                {layer:'single_wms_points_group', onPage:0},
                {layer:'single_wms_lines_group_as_layer', onPage:0},
                {layer:'single_wms_polygons', onPage:0},
            ]
        },
        {
            login:'admin',
            enabled_groups: ['admins'],
            expected: [
                {layer:'single_wms_points', onPage:1},
                {layer:'single_wms_points_group', onPage:1},
                {layer:'single_wms_lines_group_as_layer', onPage:0},
                {layer:'single_wms_polygons', onPage:1},
            ]
        },
        {
            login:'user_in_group_a',
            enabled_groups: ['admins'],
            expected: [
                {layer:'single_wms_points', onPage:1},
                {layer:'single_wms_points_group', onPage:0},
                {layer:'single_wms_lines_group_as_layer', onPage:0},
                {layer:'single_wms_polygons', onPage:1},
            ]
        },
        {
            login:'user_in_group_a',
            enabled_groups: ['group_a','group_b'],
            expected: [
                {layer:'single_wms_points', onPage:1},
                {layer:'single_wms_points_group', onPage:1},
                {layer:'single_wms_lines_group_as_layer', onPage:0},
                {layer:'single_wms_polygons', onPage:1},
            ]
        },
        {
            login:'user_in_group_b',
            enabled_groups: ['admins'],
            expected: [
                {layer:'single_wms_points', onPage:0},
                {layer:'single_wms_points_group', onPage:0},
                {layer:'single_wms_lines_group_as_layer', onPage:0},
                {layer:'single_wms_polygons', onPage:1},
            ]
        },
        {
            login:'publisher',
            enabled_groups: ['group_b','group_a','admins'],
            expected: [
                {layer:'single_wms_points', onPage:0},
                {layer:'single_wms_points_group', onPage:0},
                {layer:'single_wms_lines_group_as_layer', onPage:0},
                {layer:'single_wms_polygons', onPage:0},
            ]
        },
    ].forEach(({login, enabled_groups, expected}, c) => {
        test(`#${c} Layer export with ${login} user logged in`, {
            tag: '@write',
        }, async ({browser}) => {
            // open admin page to set export permissions
            const adminContext = await browser.newContext({ storageState: getAuthStorageStatePath('admin') });
            const page = await adminContext.newPage();
            const adminPage = new AdminPage(page);

            await page.goto('admin.php');
            // open maps management page
            await adminPage.openPage('Maps management', '/admin.php/admin/maps');

            // The permissions are restored in the `finally` block: without it a
            // failure in the middle of the test left `testsrepository` with the
            // export permissions of this case, breaking every following test.
            try {
                // set layer export permissions
                await adminPage.modifyRepository('testsrepository');
                await adminPage.uncheckAllExportPermission();
                await adminPage.setLayerExportPermission(enabled_groups);
                await adminPage.page.getByRole('button', { name: 'Save' }).click();

                // login with specific user
                let userContext;
                if (login !== '__anonymous') {
                    userContext = await browser.newContext({storageState: getAuthStorageStatePath(login)});
                } else {
                    userContext = await browser.newContext();
                }
                const userPage = await userContext.newPage();

                // go to project page
                const project = new ProjectPage(userPage, 'enable_export_acl');
                await project.open();

                // check layer export capabilities for logged in user
                for(const layerObj of expected){
                    let datatablesRequest = await project.openAttributeTable(layerObj.layer);
                    let datatablesResponse = await datatablesRequest.response();
                    responseExpect(datatablesResponse).toBeJson();
                    // Scope to the current layer's action bar: the global selector
                    // also matched a previously opened layer's action bar that had
                    // not been removed yet, making the count flaky.
                    await expect(project.attributeTableActionBar(layerObj.layer).locator('.export-formats')).toHaveCount(layerObj.onPage);
                    await project.closeAttributeTable();
                }
            } finally {
                // reset layer export permissions. Start from the repository list
                // again: the test may have failed while the form was open. Errors
                // here must not hide the failure that led us to this block.
                try {
                    await page.goto('admin.php');
                    await adminPage.openPage('Maps management', '/admin.php/admin/maps');
                    await adminPage.modifyRepository('testsrepository');
                    await adminPage.resetLayerExportPermission();

                    await adminPage.page.getByRole('button', { name: 'Save' }).click();
                } catch (resetError) {
                    console.error('Could not restore the export permissions:', resetError);
                }
            }
        })
    })

    test('Layer export request ACL', {
        tag: '@readonly',
    }, async ({page}) => {
        const project = new ProjectPage(page, 'enable_export_acl');
        await project.open();

        let tableName = 'single_wms_points';
        let datatablesRequest = await project.openAttributeTable(tableName);
        let datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // Check export available
        let exportGroup = project.attributeTableExportGroup(tableName);
        await expect(exportGroup.locator('button.exportLayer')).toBeEnabled();
        await expect(
            exportGroup.locator('button.btn-export-attributeTable').filter({ hasText: 'GeoJSON' })
        ).toHaveCount(1);

        // launch export
        let getFeatureRequest = await project.launchExport(tableName,'GeoJSON');

        /** @type {{[key: string]: string|RegExp}} */
        let expectedParameters = {
            'SERVICE': 'WFS',
            'REQUEST': 'GetFeature',
            'VERSION': '1.0.0',
            'OUTPUTFORMAT': 'GeoJSON',
            'TYPENAME': tableName,
            'dl': '1',
        }

        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        responseExpect(await getFeatureRequest.response()).toBeGeoJson();

        // Activate filter by extent
        let datatablesRequestPromise = project.waitForDatatablesRequest();
        await page.locator('.btn-filterbyextent-attributeTable').click();
        datatablesRequest = await datatablesRequestPromise;
        datatablesResponse = await datatablesRequest.response();
        responseExpect(datatablesResponse).toBeJson();

        // launch export
        getFeatureRequest = await project.launchExport(tableName,'GeoJSON');

        expectedParameters['BBOX'] = /3.7759\d+,43.55267\d+,3.98277\d+,43.6516\d+/;

        requestExpect(getFeatureRequest).toContainParametersInPostData(expectedParameters);
        responseExpect(await getFeatureRequest.response()).toBeGeoJson();
    })
});
