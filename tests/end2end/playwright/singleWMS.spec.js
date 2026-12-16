// @ts-check
import { test, expect } from '@playwright/test';
import { expect as requestExpect } from './fixtures/expect-request.js';
import { expect as responseExpect } from './fixtures/expect-response.js';
import { ProjectPage } from "./pages/project";

test.describe('Single WMS layer', () => {

    test('Startup single image loading',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            const requestMapPromise = project.waitForSingleWMSGetMapRequest();
            const requestTilePromise = project.waitForGetTileRequest();
            await project.open();

            const requestMap = await requestMapPromise;
            const expectedMapParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }

            const requestTile = await requestTilePromise;
            const expectedTileParameters = {
                'Service': 'WMTS',
                'Version': '1.0.0',
                'Request': 'GetTile',
                'style':'default',
                'layer':'single_wms_polygons',
            }

            requestExpect(requestMap).toContainParametersInUrl(expectedMapParameters);
            requestExpect(requestTile).toContainParametersInUrl(expectedTileParameters);
            await requestMap.response();
            await requestTile.response();
        });

    test('Check opacity UI',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            await project.open();

            // click on layer tree elements to check opacity
            const lizmapTreeView = page.locator('lizmap-treeview > ul  li');

            const ids = ['GroupAsLayer', 'single_wms_lines_group', 'single_wms_points_group', 'single_wms_points', 'single_wms_lines', 'single_wms_polygons'];

            for (const info of await lizmapTreeView.all()) {
                let className = await info.getAttribute("data-testid");
                if (ids.indexOf(className || '') > -1) {
                    await info.locator(".node").nth(0).hover();
                    let icon = await info.locator(".icon-info-sign");
                    await icon.hover();
                    await icon.click();
                    let subDock = page.locator("#sub-dock");
                    // opacity controls are available for all layers, including single WMS layers
                    await expect(subDock.locator(".opacityLayer")).toHaveCount(1);
                }
            }
        });

    test('Change layer opacity',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            const requestMapPromise = project.waitForSingleWMSGetMapRequest();
            await project.open();

            const requestMap = await requestMapPromise;
            const expectedMapParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestMap).toContainParametersInUrl(expectedMapParameters);
            // Check that there is no OPACITIES in the request
            requestExpect(requestMap).not.toContainParametersInUrl({
                'OPACITIES': '255,255,255,255,255',
            });
            await requestMap.response();

            // Open single_wms_points info panel and change opacity to 60%
            const points = page.getByTestId('single_wms_points');
            await points.locator(".node").nth(0).hover();
            let icon = points.locator(".icon-info-sign");
            await icon.click();

            const requestOpacityPromise = project.waitForSingleWMSGetMapRequest();
            await page.locator("#sub-dock").locator("a.btn-opacity-layer:text-is('60')").click();

            const requestOpacity = await requestOpacityPromise;
            const expectedOpacityParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'OPACITIES': '255,153,255,255,255',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestOpacity).toContainParametersInUrl(expectedOpacityParameters);
            await requestOpacity.response();
        });

    test('Switch layers',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            await project.open();

            // turn off single_wms_lines layer
            await page.getByTestId('single_wms_lines').locator('> div input').click();
            const requestSwitchPromise = project.waitForSingleWMSGetMapRequest();
            const requestSwitch = await requestSwitchPromise;
            const expectedSwitchParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,',
                'LAYERS':'single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestSwitch).toContainParametersInUrl(expectedSwitchParameters);
            await requestSwitch.response();

            await page.waitForTimeout(400);

            // switch layer in a group
            await page.getByTestId('single_wms_lines_group').locator('> div input').click();
            const requestGroupPromise = project.waitForSingleWMSGetMapRequest();
            const requestGroup = await requestGroupPromise;
            const expectedGroupParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,',
                'LAYERS':'single_wms_points,single_wms_points_group,GroupAsLayer',
            }

            requestExpect(requestGroup).toContainParametersInUrl(expectedGroupParameters);
            await requestGroup.response();

            await page.waitForTimeout(400);

            // switch Group as layer
            await page.getByTestId('GroupAsLayer').locator('> div input').click();
            const requestGroupAsLayerPromise = project.waitForSingleWMSGetMapRequest();
            const requestGroupAsLayer = await requestGroupAsLayerPromise;
            const expectedGroupAsLayerParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default',
                'LAYERS':'single_wms_points,single_wms_points_group',
            }
            requestExpect(requestGroupAsLayer).toContainParametersInUrl(expectedGroupAsLayerParameters);
            await requestGroupAsLayer.response();

            //enable all switched off layer
            // it sholud do only one request, due to the setTimeout on the singleWMSLayer logic
            let reqCount = 0;
            page.on('request', request => {
                const url = request.url();
                if (url.includes('GetMap')) {

                    expect(reqCount).toBe(0)
                    reqCount++;

                    const searchParam = new URLSearchParams(url);
                    expect(searchParam.get('FORMAT') == 'image%2Fpng').toBeTruthy();
                    expect(searchParam.get('SERVICE') == 'WMS').toBeTruthy();
                    expect(searchParam.get('STYLES') == 'default%2Cdefault%2Cdefault%2Cdefault%2C').toBeTruthy();
                    expect(searchParam.get('LAYERS') == 'single_wms_lines%2Csingle_wms_points%2Csingle_wms_points_group%2Csingle_wms_lines_group%2CGroupAsLayer').toBeTruthy();
                }
            })

            await page.getByTestId('single_wms_lines').locator('> div input').click();
            await page.waitForTimeout(50);
            await page.getByTestId('single_wms_lines_group').locator('> div input').click();
            await page.waitForTimeout(50);
            await page.getByTestId('GroupAsLayer').locator('> div input').click();
        });

    test('Change layer style',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            await project.open();

            // change single_wms_points style
            const points = page.getByTestId('single_wms_points')

            await points.locator(".node").nth(0).hover();
            let icon = points.locator(".icon-info-sign");

            await icon.click();
            let styleLayer = page.locator("#sub-dock").locator("select.styleLayer");

            await styleLayer.selectOption("white_dots");
            const requestStylePromise = project.waitForSingleWMSGetMapRequest();
            const requestStyle = await requestStylePromise;
            const expectedStyleParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,white_dots,default,default,',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestStyle).toContainParametersInUrl(expectedStyleParameters);
            await requestStyle.response();
        });

    test('Apply filters on layer, then change layer style',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            await project.open();

            let getFeatureInfoRequestPromise = project.waitForGetFeatureInfoRequest();
            await project.clickOnMap(379, 288);
            let getFeatureInfoRequest = await getFeatureInfoRequestPromise;
            let getFeatureInfoResponse = await getFeatureInfoRequest.response();
            responseExpect(getFeatureInfoResponse).toBeHtml();

            // Check rendered popup
            let popup = await project.identifyContentLocator(
                '1',
                'single_wms_points_7462146f_833e_4d7f_be4f_bccfc4ca1662'
            );
            await expect(popup.locator('.lizmapPopupTitle').first()).toHaveText('Points');
            await expect(popup.locator("table tbody tr")).toHaveCount(2);
            await expect(popup.locator("table tbody tr").nth(0).locator("td")).toHaveText("1");
            await expect(popup.locator("table tbody tr").nth(1).locator("td")).toHaveText("Point_1");

            // click on filter button
            await expect(popup.locator("lizmap-feature-toolbar button.feature-filter")).toBeVisible();

            await popup.locator("lizmap-feature-toolbar button.feature-filter").click();
            const requestTokenPromise = project.waitForGetFilterTokenRequest();
            const requestToken = await requestTokenPromise;
            const expectedFilterTokenParameter = {
                'service': 'WMS',
                'request': 'GETFILTERTOKEN',
                'typename': 'single_wms_points',
                'filter': 'single_wms_points:"id" IN ( 1 ) ',
            }
            requestExpect(requestToken).toContainParametersInPostData(expectedFilterTokenParameter);

            // map is refreshing
            const requestFilteredMapPromise = project.waitForSingleWMSGetMapRequest();
            await requestToken.response();

            const requestFilteredMap = await requestFilteredMapPromise;
            const expectedFilteredMapParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'FILTERTOKEN': /^[a-zA-Z0-9]{32}$/,
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestFilteredMap).toContainParametersInUrl(expectedFilteredMapParameters);
            await requestFilteredMap.response();

            // change the style while filtering
            const points = page.getByTestId('single_wms_points')
            await page.locator("#button-switcher").click();
            await points.locator(".node").nth(0).hover();
            let icon = await points.locator(".icon-info-sign");

            await icon.click();
            let styleLayer = page.locator("#sub-dock").locator("select.styleLayer");

            await styleLayer.selectOption("white_dots");
            const requestFilteredStylePromise = project.waitForSingleWMSGetMapRequest();

            const requestFilteredStyle = await requestFilteredStylePromise;
            const expectedFilteredStyleParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,white_dots,default,default,',
                'FILTERTOKEN': /^[a-zA-Z0-9]{32}$/,
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestFilteredStyle).toContainParametersInUrl(expectedFilteredStyleParameters);
            await requestFilteredStyle.response();
        });

    test('Filter on legend, then apply filter',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            await project.open();

            const lines = page.getByTestId('single_wms_lines')
            await lines.locator(".expandable").click();

            await lines.locator("ul.symbols > li").nth(0).locator("input").click();
            const requestLegendPromise = project.waitForSingleWMSGetMapRequest();

            const requestLegend = await requestLegendPromise;
            const expectedLegendParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'LEGEND_ON':'single_wms_lines:1,2,3,4',
                'LEGEND_OFF':'single_wms_lines:0',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestLegend).toContainParametersInUrl(expectedLegendParameters);
            await requestLegend.response();

            // filter
            let getFeatureInfoRequestPromise = project.waitForGetFeatureInfoRequest();
            await project.clickOnMap(460, 352);
            let getFeatureInfoRequest = await getFeatureInfoRequestPromise;
            let getFeatureInfoResponse = await getFeatureInfoRequest.response();
            responseExpect(getFeatureInfoResponse).toBeHtml();

            // Check rendered popup
            let popup = await project.identifyContentLocator(
                '3',
                'single_wms_lines_1e302878_563d_4cc7_9bed_145269e95d68'
            );
            await expect(popup.locator('.lizmapPopupTitle').first()).toHaveText('Lines');
            await expect(popup.locator("table tbody tr")).toHaveCount(2);
            await expect(popup.locator("table tbody tr").nth(0).locator("td")).toHaveText("3");
            await expect(popup.locator("table tbody tr").nth(1).locator("td")).toHaveText("Line_3");

            await expect(popup.locator("lizmap-feature-toolbar button.feature-filter")).toBeVisible();

            await popup.locator("lizmap-feature-toolbar button.feature-filter").click();
            const requestTokenPromise = project.waitForGetFilterTokenRequest();
            const requestToken = await requestTokenPromise;
            const expectedFilterTokenParameter = {
                'service': 'WMS',
                'request': 'GETFILTERTOKEN',
                'typename': 'single_wms_lines',
                'filter': 'single_wms_lines:"id" IN ( 3 ) ',
            }
            requestExpect(requestToken).toContainParametersInPostData(expectedFilterTokenParameter);

            // map is refreshing
            const requestFiltereLegendPromise = project.waitForSingleWMSGetMapRequest();
            await requestToken.response();

            const requestFiltereLegend = await requestFiltereLegendPromise;
            const expectedFiltereLegendParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'LEGEND_ON':'single_wms_lines:1,2,3,4',
                'LEGEND_OFF':'single_wms_lines:0',
                'FILTERTOKEN': /^[a-zA-Z0-9]{32}$/,
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestFiltereLegend).toContainParametersInUrl(expectedFiltereLegendParameters);
            await requestFiltereLegend.response();
        });

    test('Switch baselayer',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            const requestSingleMapPromise = project.waitForSingleWMSGetMapRequest();
            const requestTilePromise = project.waitForGetTileRequest();
            const requestFirstBaseLayerPromise = project.waitForGetMapRequest();
            await project.open();

            const requestSingleMap = await requestSingleMapPromise;
            const expectedSingleMapParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }

            const requestTile = await requestTilePromise;
            const expectedTileParameters = {
                'Service': 'WMTS',
                'Version': '1.0.0',
                'Request': 'GetTile',
                'style':'default',
                'layer':'single_wms_polygons',
            }

            const requestFirstBaseLayer = await requestFirstBaseLayerPromise;
            const expectedFirstBaseLayerParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'',
                'LAYERS':'single_wms_baselayer',
            }

            requestExpect(requestSingleMap).toContainParametersInUrl(expectedSingleMapParameters);
            requestExpect(requestTile).toContainParametersInUrl(expectedTileParameters);
            requestExpect(requestFirstBaseLayer).toContainParametersInUrl(expectedFirstBaseLayerParameters);
            await requestSingleMap.response();
            await requestTile.response();
            await requestFirstBaseLayer.response();

            // switch base layer
            const requestTileBaseLayerPromise = project.waitForGetTileRequest();
            await page.locator("lizmap-base-layers select").selectOption("single_wms_tiled_baselayer")

            const requestTileBaseLayer = await requestTileBaseLayerPromise;
            const expectedTileBaseLayerParameters = {
                'Service': 'WMTS',
                'Version': '1.0.0',
                'Request': 'GetTile',
                'style':'default',
                'layer':'single_wms_tiled_baselayer',
            }
            requestExpect(requestTileBaseLayer).toContainParametersInUrl(expectedTileBaseLayerParameters);
            await requestTileBaseLayer.response();

            await page.waitForTimeout(500);

            // switch to second WMS baselayer
            const requestSecondBaseLayerPromise = project.waitForGetMapRequest();
            await page.locator("lizmap-base-layers select").selectOption("single_wms_baselayer_two");

            const requestSecondBaseLayer = await requestSecondBaseLayerPromise;
            const expectedSecondBaseLayerParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'',
                'LAYERS':'single_wms_baselayer_two',
            }
            requestExpect(requestSecondBaseLayer).toContainParametersInUrl(expectedSecondBaseLayerParameters);
            await requestSecondBaseLayer.response();
        });

    test('Layer with excludeFromSingleWMS is removed from the bundle and requested individually',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            // Mark single_wms_lines as excluded from the single WMS request stack.
            // It should then be requested as its own GetMap (still via QGIS Server,
            // since no externalAccess is configured on it).
            await page.route('**/service/getProjectConfig*', async route => {
                const response = await route.fetch();
                const json = await response.json();
                json.layers['single_wms_lines']['excludeFromSingleWMS'] = true;
                await route.fulfill({ response, json });
            });

            const project = new ProjectPage(page, 'single_wms_image');
            const requestBundlePromise = project.waitForSingleWMSGetMapRequest();
            const requestExcludedPromise = project.waitForGetMapRequest('single_wms_lines');
            await project.open();

            // Stop intercepting once the project is loaded.
            await page.unroute('**/service/getProjectConfig*');

            const requestBundle = await requestBundlePromise;
            const expectedBundleParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                // single_wms_lines is dropped from the bundle, others kept in order
                'STYLES':'default,default,default,',
                'LAYERS':'single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestBundle).toContainParametersInUrl(expectedBundleParameters);
            await requestBundle.response();

            const requestExcluded = await requestExcludedPromise;
            const expectedExcludedParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'LAYERS': 'single_wms_lines',
            }
            requestExpect(requestExcluded).toContainParametersInUrl(expectedExcludedParameters);
            await requestExcluded.response();

            // The layers order is kept: the cached single_wms_polygons layer is under
            // the excluded single_wms_lines layer, which is under the single WMS image
            const zIndexes = await page.evaluate(() => {
                const map = lizMap.mainLizmap.map;
                return {
                    polygons: map.getLayerByName('single_wms_polygons').getZIndex(),
                    lines: map.getLayerByName('single_wms_lines').getZIndex(),
                    bundle: map.getLayerByName('single_wms_points').getZIndex(),
                };
            });
            expect(zIndexes.polygons).toBeLessThan(zIndexes.lines);
            expect(zIndexes.lines).toBeLessThan(zIndexes.bundle);
        });

    test('Layer with excludeFromSingleWMS in the middle splits the single WMS image',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            // Mark single_wms_points_group as excluded from the single WMS request stack.
            // The layers under it and the layers above it are loaded in two single WMS images
            // to keep the layers order.
            await page.route('**/service/getProjectConfig*', async route => {
                const response = await route.fetch();
                const json = await response.json();
                json.layers['single_wms_points_group']['excludeFromSingleWMS'] = true;
                await route.fulfill({ response, json });
            });

            const project = new ProjectPage(page, 'single_wms_image');
            const requestBottomPromise = project.waitForGetMapRequest('single_wms_lines%2Csingle_wms_points');
            const requestExcludedPromise = project.waitForGetMapRequest('single_wms_points_group');
            const requestTopPromise = project.waitForGetMapRequest('single_wms_lines_group%2CGroupAsLayer');
            await project.open();

            // Stop intercepting once the project is loaded.
            await page.unroute('**/service/getProjectConfig*');

            const expectedParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
            }

            const requestBottom = await requestBottomPromise;
            requestExpect(requestBottom).toContainParametersInUrl({
                ...expectedParameters,
                'LAYERS': 'single_wms_lines,single_wms_points',
            });
            await requestBottom.response();

            const requestExcluded = await requestExcludedPromise;
            requestExpect(requestExcluded).toContainParametersInUrl({
                ...expectedParameters,
                'LAYERS': 'single_wms_points_group',
            });
            await requestExcluded.response();

            const requestTop = await requestTopPromise;
            requestExpect(requestTop).toContainParametersInUrl({
                ...expectedParameters,
                'LAYERS': 'single_wms_lines_group,GroupAsLayer',
            });
            await requestTop.response();

            // The excluded layer is drawn between the two single WMS images
            const zIndexes = await page.evaluate(() => {
                const map = lizMap.mainLizmap.map;
                return {
                    bottom: map.getLayerByName('single_wms_points').getZIndex(),
                    excluded: map.getLayerByName('single_wms_points_group').getZIndex(),
                    top: map.getLayerByName('GroupAsLayer').getZIndex(),
                };
            });
            expect(zIndexes.bottom).toBeLessThan(zIndexes.excluded);
            expect(zIndexes.excluded).toBeLessThan(zIndexes.top);
            expect(await page.evaluate(
                () => lizMap.mainLizmap.map.getLayerByName('single_wms_lines') === lizMap.mainLizmap.map.getLayerByName('single_wms_points')
            )).toBeTruthy();
            expect(await page.evaluate(
                () => lizMap.mainLizmap.map.getLayerByName('single_wms_lines') !== lizMap.mainLizmap.map.getLayerByName('GroupAsLayer')
            )).toBeTruthy();
        });

    test('Edit a layer',
        {
            tag:['@write']
        }, async ({ page }) => {
            const project = new ProjectPage(page, 'single_wms_image');
            await project.open();

            const formRequest = await project.openEditingFormWithLayer('Points');
            await formRequest.response();

            // edition id done on #map
            await project.clickOnMapLegacy(532, 293);
            await project.fillEditionFormTextInput('title', 'Test insert');

            // submit the form
            const requestMapPromise = project.waitForSingleWMSGetMapRequest();
            project.editingSubmitForm();
            const requestMap = await requestMapPromise;
            const expectedMapParameters = {
                'SERVICE': 'WMS',
                'VERSION': '1.3.0',
                'REQUEST': 'GetMap',
                'FORMAT': 'image/png',
                'STYLES':'default,default,default,default,',
                'LAYERS':'single_wms_lines,single_wms_points,single_wms_points_group,single_wms_lines_group,GroupAsLayer',
            }
            requestExpect(requestMap).toContainParametersInUrl(expectedMapParameters);
            await requestMap.response();
        });

    test('Modules are initialized when the single WMS layer is tiled',
        {
            tag:['@readonly']
        }, async ({ page }) => {
            // Lower the WMS max size so that the map is larger than the max size
            // divided by the WMS ratio (1.1): the single WMS layer is loaded as tiles
            await page.route('**/service/getProjectConfig*', async route => {
                const response = await route.fetch();
                const json = await response.json();
                json.options.wmsMaxWidth = 950; // just lower than 870*1.1 == 957
                json.options.wmsMaxHeight = 950; // same
                await route.fulfill({ response, json });
            });

            // All the layers of this project are in the single WMS layer, none is cached,
            // so only the single WMS layer can set the layers load status
            const project = new ProjectPage(page, 'single_wms_image');
            let requestMapPromise = project.waitForSingleWMSGetMapRequest();
            // The legend is only requested once the modules are initialized
            await project.open();

            // Remove catching GetProjectConfig
            await page.unroute('**/service/getProjectConfig*');

            expect(await page.evaluate(() => lizMap.mainLizmap.map.useTileWms)).toBe(true);
            // The single WMS layer requests tiles of the custom tile grid size
            const tileSize = await page.evaluate(() => lizMap.mainLizmap.map.customTileGrid.getTileSize(0));
            let requestMap = await requestMapPromise;
            const expectedGetMapParameters = {
                'SERVICE': 'WMS',
                'REQUEST': 'GetMap',
                'WIDTH': `${tileSize[0]}`,
                'HEIGHT': `${tileSize[1]}`,
                'TILED': 'true',
            };
            requestExpect(requestMap).toContainParametersInUrl(expectedGetMapParameters);
            await requestMap.response();

            // The layers of the single WMS layer are loaded
            await expect.poll(() => page.evaluate(
                () => lizMap.mainLizmap.state.rootMapGroup.getMapLayerByName('single_wms_points').loadStatus
            )).toBe('ready');

            // The scale line is displayed
            await expect(page.locator('lizmap-scaleline .ol-scale-bar')).toBeVisible();

            // A click on the map requests the features for the popup
            const getFeatureInfoPromise = project.waitForGetFeatureInfoRequest();
            const [width, height] = await page.evaluate(() => lizMap.mainLizmap.map.getSize());
            await project.clickOnMap(Math.round(width / 2), Math.round(height / 2));
            const getFeatureInfoRequest = await getFeatureInfoPromise;
            await getFeatureInfoRequest.response();

            // Open the layer switcher
            await page.locator("#button-switcher").click();

            // turn off single_wms_lines layer
            requestMapPromise = project.waitForSingleWMSGetMapRequest();
            await page.getByTestId('single_wms_lines').locator('> div input').click();
            requestMap = await requestMapPromise;
            requestExpect(requestMap).toContainParametersInUrl(expectedGetMapParameters);
            await requestMap.response();
        });
});
