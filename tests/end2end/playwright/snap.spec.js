// @ts-check
import { test, expect } from '@playwright/test';
import { expect as requestExpect } from './fixtures/expect-request.js'
import { expect as responseExpect } from './fixtures/expect-response.js'
import { ProjectPage } from "./pages/project";
import { DrawPage } from "./pages/drawpage";


/**
 * Draw a set of digitizing features
 * @param {DrawPage} project - the draw project page
 * @return {Promise<void>}
 */
const drawFeaturesSet = async (project) => {
    await project.openDrawPanel();

    const firstLineCoords = [
        [359,371],
        [497,297],
        [566,369],
        [595,254],
    ];

    const secondLineCoords = [
        [443,406],
        [485,235],
        [627,369],
    ];

    const circleCoords = [
        [482,159],
        [500,259]
    ];

    const polygonCoords = [
        [629,214],
        [555,193],
        [535,299]
    ]

    await project.drawLine(firstLineCoords);
    await project.drawLine(secondLineCoords);
    await project.drawCirlce(circleCoords);
    await project.drawPolygon(polygonCoords);

    await project.closeDrawPanel();
}

test.describe('Snap on edition', () => {
    test.beforeEach(async ({ page }) => {
        const project = new ProjectPage(page, 'form_edition_multilayer_snap');
        await project.open();
    });

    test('Snap WFS GetFeature uses WFS 1.1.0 with SRSNAME in the map projection', async ({ page }) => {
        const project = new ProjectPage(page, 'form_edition_multilayer_snap');

        // Intercept the snap GetFeature request before opening the form —
        // snapping is auto-activated on form display for this project.
        const snapWfsRequestPromise = project.waitForGetFeatureRequest('form_edition_snap_point');

        // Track whether a DescribeFeatureType is sent alongside the snap request.
        // With the new WFS 1.1.0 path we no longer go through getFeatureData(), so
        // no DescribeFeatureType should be triggered.
        let describeFeatureTypeSent = false;
        page.on('request', request => {
            if (
                request.method() === 'POST'
                && request.postData()?.includes('DescribeFeatureType') === true
                && request.postData()?.includes('form_edition_snap_point') === true
            ) {
                describeFeatureTypeSent = true;
            }
        });

        const formRequest = await project.openEditingFormWithLayer('form_edition_snap_control');
        await formRequest.response();
        await page.getByRole('tab', { name: 'Digitization' }).click();

        const snapWfsRequest = await snapWfsRequestPromise;

        // The WFS request must use version 1.1.0 with an explicit SRSNAME so that
        // QGIS Server reprojects features server-side instead of the client using
        // proj4js (which lacks datum-grid shifts and introduces ~cm coordinate drift).
        requestExpect(snapWfsRequest).toContainParametersInPostData({
            SERVICE: 'WFS',
            VERSION: '1.1.0',
            REQUEST: 'GetFeature',
            TYPENAME: 'form_edition_snap_point',
            SRSNAME: 'EPSG:4326',  // the project's map projection
        });

        // Confirm the snap response is valid GeoJSON, then verify no DescribeFeatureType was sent.
        responseExpect(await snapWfsRequest.response()).toBeGeoJson();
        expect(describeFeatureTypeSent).toBeFalsy();
    });

    test('Snap WFS GetFeature uses map projection SRSNAME for cross-CRS layer', async ({ page }, testInfo) => {
        // Project is in EPSG:3857; snap target is stored in EPSG:2154 (Lambert-93).
        // The WFS request must ask for features in the MAP projection (SRSNAME=EPSG:3857)
        // and include a 5-element BBOX so the server can apply the spatial filter correctly.
        // Snapping is auto-activated on form display (snap_on_start: True).
        const project = new ProjectPage(page, 'form_edition_snap_datum_shift');
        project.waitForGetLegendGraphicDuringLoad = false;

        await project.open();

        const snapWfsRequestPromise = project.waitForGetFeatureRequest('snap_datum_shift_target');

        const formRequest = await project.openEditingFormWithLayer('snap_datum_shift_edit');
        responseExpect(await formRequest.response()).toBeTextPlain();

        await page.getByRole('tab', { name: 'Digitization' }).click();

        const snapWfsRequest = await snapWfsRequestPromise;
        const rawPostData = snapWfsRequest.postData() ?? '';
        const postData = new URLSearchParams(rawPostData);

        // Attach the full POST body to the test report for easy inspection on failure.
        await testInfo.attach('snap-wfs-request-post-data', {
            body: rawPostData,
            contentType: 'application/x-www-form-urlencoded',
        });

        requestExpect(snapWfsRequest).toContainParametersInPostData({
            SERVICE: 'WFS',
            VERSION: '1.1.0',
            REQUEST: 'GetFeature',
            TYPENAME: 'snap_datum_shift_target',
            SRSNAME: 'EPSG:3857',
        });

        // BBOX must be the 5-element WFS 1.1.0 format ending with the CRS code.
        const bbox = postData.get('BBOX') ?? '';
        expect(bbox, `BBOX must be 5-element WFS 1.1.0 format (x,y,x,y,EPSG:3857), got: "${bbox}"`
        ).toMatch(/^-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+,EPSG:3857$/);

        responseExpect(await snapWfsRequest.response()).toBeGeoJson();
    });

    test('Snap features from EPSG:2154 layer arrive in EPSG:3857 coordinates', async ({ page }, testInfo) => {
        // The PostGIS WFS path must transform geometries into the requested output CRS
        // (SRSNAME=EPSG:3857). Without the fix, coordinates would come back in EPSG:4326
        // (~3.86–3.92 / 43.61–43.64) or the layer native CRS EPSG:2154 (~769000–774000 /
        // 6280000–6283000), both obviously outside the valid EPSG:3857 range for this area
        // (~430000–435000 / 5406000–5408000).
        // Snapping is auto-activated on form display (snap_on_start: True).
        const project = new ProjectPage(page, 'form_edition_snap_datum_shift');
        project.waitForGetLegendGraphicDuringLoad = false;

        await project.open();

        const snapWfsRequestPromise = project.waitForGetFeatureRequest('snap_datum_shift_target');

        const formRequest = await project.openEditingFormWithLayer('snap_datum_shift_edit');
        await formRequest.response();

        await page.getByRole('tab', { name: 'Digitization' }).click();

        const snapWfsRequest = await snapWfsRequestPromise;
        const snapWfsResponse = await snapWfsRequest.response();

        // Confirm the server returned valid GeoJSON before inspecting coordinates.
        responseExpect(snapWfsResponse).toBeGeoJson();

        const geojson = await snapWfsResponse?.json();

        // Attach the full server response to the test report.
        await testInfo.attach('snap-wfs-response-body', {
            body: JSON.stringify(geojson),
            contentType: 'application/json',
        });

        console.log('[snap datum-shift] WFS response status:', snapWfsResponse?.status());
        console.log('[snap datum-shift] Feature count:', geojson.features?.length ?? 0);

        expect(geojson.features, 'Response must contain a features array').toBeDefined();
        expect(geojson.features.length, 'At least one snap target feature must be returned').toBeGreaterThan(0);

        for (const feature of geojson.features) {
            const [x, y] = feature.geometry.coordinates;

            console.log(`[snap datum-shift] Feature id=${feature.id} coords: x=${x.toFixed(2)}, y=${y.toFixed(2)}`);

            // Diagnose likely failure modes in the message for faster debugging:
            //   4326 → x ≈ 3.86,    y ≈ 43.6
            //   2154 → x ≈ 769 000, y ≈ 6 280 000
            //   3857 → x ≈ 431 000, y ≈ 5 407 000  ✓
            const hint = x < 10
                ? `looks like EPSG:4326 (lon/lat) — server did not transform to 3857`
                : x > 500000
                    ? `looks like EPSG:2154 (Lambert-93) — server returned native CRS instead of 3857`
                    : '';
            expect(x, `x=${x.toFixed(2)} out of EPSG:3857 range for this area [420000–445000]${hint ? ' — ' + hint : ''}`
            ).toBeGreaterThan(420000);
            expect(x, `x=${x.toFixed(2)} out of EPSG:3857 range for this area [420000–445000]${hint ? ' — ' + hint : ''}`
            ).toBeLessThan(445000);
            expect(y, `y=${y.toFixed(2)} out of EPSG:3857 range for this area [5390000–5420000]`
            ).toBeGreaterThan(5390000);
            expect(y, `y=${y.toFixed(2)} out of EPSG:3857 range for this area [5390000–5420000]`
            ).toBeLessThan(5420000);
        }
    });

    test('Snap panel functionalities', async ({ page }) => {
        const project = new ProjectPage(page, 'form_edition_multilayer_snap');

        // Set up request watcher before opening the form, as snapping is auto-activated on form display
        let getSnappingPointFeatureRequestPromise = project.waitForGetFeatureRequest('form_edition_snap_point');

        const formRequest = await project.openEditingFormWithLayer('form_edition_snap_control');
        await formRequest.response();

        // briefly check the form
        await expect(page.getByRole('heading', { name: 'form_edition_snap_control' })).toHaveText("form_edition_snap_control")
        await expect(page.getByLabel('id')).toBeVisible()

        // move to digitization panel
        await page.getByRole('tab', { name: 'Digitization' }).click()

        // snapping is auto-activated when snap layers are configured
        responseExpect(await (await getSnappingPointFeatureRequestPromise).response()).toBeGeoJson();

        // check snap panel and controls
        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeDisabled();

        //check layer list in the panel
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer")).toHaveCount(3);
        //Point snap, enabled and place on top of the list
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).toHaveText("Point snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).not.toContainClass("snap-disabled");

        //Line snap and Polygon snap, disabled and place on bottom of the list (sorted)
        // line first
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).not.toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toHaveText("Line snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toContainClass("snap-disabled");

        // then polygon
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).not.toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toHaveText("Polygon snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toContainClass("snap-disabled");

        // turn on the line layer
        await page.locator('#button-switcher').click();
        await page.getByTestId('form_edition_snap_line').getByLabel('Line snap').click();

        // back to digitization panel
        await page.locator('#button-edition').click();

        // refresh button now should be enabled
        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeEnabled();

        // check current snap panel
        // now the order of the elements on the list should be changed in Line snap, Point snap (both enabled with Line snap unchecked), Polygon snap
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer")).toHaveCount(3);

        // line first
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).not.toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).toHaveText("Line snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).not.toContainClass("snap-disabled");

        // then point
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toHaveText("Point snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).not.toContainClass("snap-disabled");

        // then polygon
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).not.toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toHaveText("Polygon snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toContainClass("snap-disabled");

        // activate snap on line and refresh snap
        await page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input").check()

        let getSnappingLineFeatureRequestPromise = project.waitForGetFeatureRequest('form_edition_snap_line');

        await page.locator("#edition-point-coord-form-group").getByRole("button").nth(2).click()

        responseExpect(await (await getSnappingLineFeatureRequestPromise).response()).toBeGeoJson();

        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeDisabled();

        // do the same for the polygon layer


        // turn on the line layer
        await page.locator('#button-switcher').click();
        await page.getByTestId('form_edition_snap_polygon').getByLabel('Polygon snap').click();

        // back to digitization panel
        await page.locator('#button-edition').click();

        // refresh button now should be enabled
        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeEnabled();

        // check current snap panel
        // now the order of the elements on the list should be Line snap, Point snap, Polygon snap. All check boxes enabled, polygon unchecked
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer")).toHaveCount(3);

        // line first
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).toHaveText("Line snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).not.toContainClass("snap-disabled");

        // then point
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toHaveText("Point snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).not.toContainClass("snap-disabled");

        // then polygon
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).not.toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toHaveText("Polygon snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).not.toContainClass("snap-disabled");

        // activate snap on polygon and refresh snap
        await page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input").check()

        let getSnappingPolygonFeatureRequestPromise = project.waitForGetFeatureRequest('form_edition_snap_polygon');

        await page.locator("#edition-point-coord-form-group").getByRole("button").nth(2).click()

        responseExpect(await (await getSnappingPolygonFeatureRequestPromise).response()).toBeGeoJson();

        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeDisabled();

        // disable all layer
        await project.switcher.click();
        await page.getByTestId('form_edition_snap_point').getByLabel('Point snap').click();
        await page.getByTestId('form_edition_snap_line').getByLabel('Line snap').click();
        await page.getByTestId('form_edition_snap_polygon').getByLabel('Polygon snap').click();

        // back to digitization panel
        await page.locator('#button-edition').click();

        // refresh button enabled
        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeEnabled();

        // all layers disabled and checked. Layer order Line, Point, Polygon
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer")).toHaveCount(3);

        // line first
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).toHaveText("Line snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).toContainClass("snap-disabled");

        // then point
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toHaveText("Point snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toContainClass("snap-disabled");

        // then polygon
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toHaveText("Polygon snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toContainClass("snap-disabled");


        // back to layers tree, enable line layer and polygon layer to reorder the snap layer list
        await project.switcher.click();
        await page.getByTestId('form_edition_snap_line').getByLabel('Line snap').click();
        await page.getByTestId('form_edition_snap_polygon').getByLabel('Polygon snap').click();

        // back to digitization panel
        await page.locator('#button-edition').click();

        // refresh button enabled
        await expect(page.locator("#edition-point-coord-form-group").getByRole("button").nth(2)).toBeEnabled();

        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer")).toHaveCount(3);

        // line first
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).toHaveText("Line snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(0).locator("label")).not.toContainClass("snap-disabled");

        // then point
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("input")).toBeEnabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).toHaveText("Polygon snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(1).locator("label")).not.toContainClass("snap-disabled");

        // then polygon
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeChecked();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("input")).toBeDisabled();
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toHaveText("Point snap");
        await expect(page.locator("#edition-point-coord-form-group .snap-layers-list .snap-layer").nth(2).locator("label")).toContainClass("snap-disabled");
    })
})

test.describe('Snap on drawings on edition mode', {tag:'@readonly'}, () => {
    test('Snap selector component state and events', async ({ page }) => {
        const project = new ProjectPage(page, 'form_edition_multilayer_snap');
        await project.open();

        const formRequest = await project.openEditingFormWithLayer('form_edition_snap_control');
        await formRequest.response();

        await page.getByRole('tab', { name: 'Digitization' }).click();

        // Ensure no snap mode is active by default and the dropdown menu is collapsed
        const snapComponent = project.editionSnapSelectorComponent;
        await expect(snapComponent).toBeVisible();
        await project.checkEditionSnapSelectorComponentState('nosnap',false);
        await expect(snapComponent.locator('.dropdown-menu')).toBeHidden();

        // Test dropdown panel toggling before selecting any snap mode
        // Clicking the main button should open and close the selector panel without changing state
        await project.toggleEditionSnapSelectorSelectionPanel(true,true);
        await project.toggleEditionSnapSelectorSelectionPanel(false,true);
        await project.checkEditionSnapSelectorComponentState('nosnap',false);

        // Clicking the dropdown arrow button should also toggle the panel without changing state
        await project.toggleEditionSnapSelectorSelectionPanel(true,false);
        await project.toggleEditionSnapSelectorSelectionPanel(false,false);
        await project.checkEditionSnapSelectorComponentState('nosnap',false);

        // attach a listener and define a helper to assert 'lizmap-snap-selector-update' events
        const snapEvents = [];
        let eventCount = 0;

        /**
         * Verifies that a new 'lizmap-snap-selector-update' event was emitted
         * with the expected active state and selected snap mode.
         * @param {boolean} active - snap is active or not
         * @param {string} snapSelected - snap type
         * @returns {void}
         */
        const expectSnapEvent = (active, snapSelected) => {
            expect(snapEvents).toHaveLength(eventCount + 1);
            expect(snapEvents[eventCount]).toMatchObject({ active, snapSelected });
            // increment counter for future events
            eventCount++;
        };

        await page.exposeFunction('onSnapEvent', (detail) => {
            snapEvents.push(detail);
        })

        // attach the event listener to the component
        await snapComponent.evaluate((el) => {
            el.addEventListener('lizmap-snap-selector-update', (event) => {
                window.onSnapEvent(event.detail)
            }, true);
        });

        // selecting 'vertex' should activate snapping and emit an update event
        await project.editionSnapSelectorSelectSnap('vertex');
        expectSnapEvent(true, 'vertex');
        // check component internal state
        await project.checkEditionSnapSelectorComponentState('vertex',true);

        // clicking the main button should deactivate snapping while preserving 'vertex' as the selected mode and emit event too
        await project.toggleEditionSnapSelectorSelectionPanel(false,true);
        expectSnapEvent(false, 'vertex');
        await project.checkEditionSnapSelectorComponentState('vertex',false);

        // selecting 'intersection' should update the mode, re-enable snapping, and emit an event
        await project.editionSnapSelectorSelectSnap('intersection');
        expectSnapEvent(true, 'intersection');
        await project.checkEditionSnapSelectorComponentState('intersection',true);

        // clicking the main button should deactivate snapping while preserving 'intersection' as the selected mode
        await project.toggleEditionSnapSelectorSelectionPanel(false,true);
        expectSnapEvent(false, 'intersection');
        await project.checkEditionSnapSelectorComponentState('intersection',false);

        // Stopping the tool removes the component from the DOM (triggering disconnectedCallback)
        // and emits a final inactive event retaining the last selected snap mode
        await page.getByRole('button', { name: 'Stop' }).click();
        expectSnapEvent(false, 'intersection');
    })

    test('Snap on drawings', async ({ page }) => {
        const project = new DrawPage(page, 'form_edition_multilayer_snap');
        await project.open();

        // draw features set
        await drawFeaturesSet(project);

        // open edition form
        const formRequest = await project.openEditingFormWithLayer('form_edition_snap_control');
        await formRequest.response();

        await page.getByRole('tab', { name: 'Digitization' }).click();

        // evaluate the number of features contained in the snap layer
        await project.checkeditionSnapDrawingsLayer(0);

        // select vertex snap type
        await project.editionSnapSelectorSelectSnap('vertex');

        // vertex snap should load all 4 drawn geometries
        await project.checkeditionSnapDrawingsLayer(4);

        // change snap
        await project.editionSnapSelectorSelectSnap('intersection');
        // intersection snap should load only the 8 intersection points between geometries
        await project.checkeditionSnapDrawingsLayer(8);

        // disable snap
        await project.toggleEditionSnapSelectorSelectionPanel(false,true);
        // disabling snap should clear all features from the snap layer
        await project.checkeditionSnapDrawingsLayer(0);

        // re-enabling snap should restore the previous mode (8 intersection points)
        await project.toggleEditionSnapSelectorSelectionPanel(false,true);
        await project.checkeditionSnapDrawingsLayer(8);

        // back to vertex snap
        await project.editionSnapSelectorSelectSnap('vertex');
        // switching back to vertex snap should restore the 4 geometries
        await project.checkeditionSnapDrawingsLayer(4);

        // stopping the snap tool should remove the component and empty the snap layer
        await page.getByRole('button', { name: 'Stop' }).click();
        await project.checkeditionSnapDrawingsLayer(0);

        // starting the tool again should re-initialize it in a clean state (no active snap)
        await page.getByRole('button', { name: 'Start' }).click();
        await project.checkeditionSnapDrawingsLayer(0);

        // re-enable vertex snap to proceed with tolerance checks
        await project.editionSnapSelectorSelectSnap('vertex');
        await project.checkeditionSnapDrawingsLayer(4);

        // check snap tolerance
        // verify vertex snap triggers within tolerance below the first line's starting point
        await project.checkEditionSnapAroundPoint([359,371],'down');

        // verify intersection snap triggers within tolerance to the right of intersection [578, 323]
        await project.editionSnapSelectorSelectSnap('intersection');
        await project.checkEditionSnapAroundPoint([578,323],'right');

        // TODO: Add tests for line/edge snapping. Currently complex to assert because
        // the sketch cursor could slide along the segment unless constrained to strictly
        // horizontal or vertical lines.
    })
})

test.describe('Snap cursor style', {tag:'@readonly'}, () => {
    test('Snap cursor style on create features', async ({ page }) => {
        const project = new DrawPage(page, 'form_edition_multilayer_snap');
        await project.open();

        // draw features set
        await drawFeaturesSet(project);

        const bbox = await project.map.boundingBox();
        const dx = bbox?.x || 0;
        const dy = bbox?.y || 0;

        // enable other layers
        await project.treeView.getByTestId('form_edition_snap_line').click();
        await project.treeView.getByTestId('form_edition_snap_polygon').click();

        // open edition form
        const formRequest = await project.openEditingFormWithLayer('form_edition_snap_control');
        await formRequest.response();

        // clear lizmap messages
        await page.locator('#lizmap-snapping-message .btn-close').click();
        await page.locator('#lizmap-edition-message .btn-close').click();

        // move to digitizing panel
        await page.getByRole('tab', { name: 'Digitization' }).click();

        // test snap on map features while inserting a new feature

        // set of map features
        const mapFeaturesTestPoints = [
            // point map feature
            {coords:[407,323], sketchStyle:'square'},
            // line map feature vertex
            {coords:[381,311], sketchStyle:'square'},
            // polygon map feature vertex
            {coords:[378,333], sketchStyle:'square'},
            // line map feature edge
            {coords:[380,303], sketchStyle:'circle'},
            // polygon map feature edge
            {coords:[443,264], sketchStyle:'circle'},
        ];

        // set of digitized features
        const drawFeaturesTestPoint = [
            // digitized line feature vertex
            {coords:[443,407], sketchStyle:'square'},
            // digitized polygon fature vertex
            {coords:[629,212], sketchStyle:'square'},
            // digitized circle feature boundaries
            {coords:[570,105], sketchStyle:'square'},
            // digitized line feature edge
            {coords:[452,371], sketchStyle:'circle'},
            // digitized polygon feature edge
            {coords:[603,205], sketchStyle:'circle'},
        ];

        // intersetion point coords
        const intersectionPointCoords = [578,323];

        // test snap sketch geometry style on map features
        for (const testPoints of mapFeaturesTestPoints) {
            await project.checkSnapDrawSketchGeometryStyle(testPoints.coords,testPoints.sketchStyle);
        }

        // test digitizing features
        // activate the snap on drawings
        await project.editionSnapSelectorSelectSnap('vertex');

        // test snap sketch geometry style on digitized features
        for (const testPoints of drawFeaturesTestPoint) {
            await project.checkSnapDrawSketchGeometryStyle(testPoints.coords,testPoints.sketchStyle);
        }

        // test intersection point
        await project.editionSnapSelectorSelectSnap('intersection');
        await project.checkSnapDrawSketchGeometryStyle(intersectionPointCoords,'cross');

        // switch back to vertex snap
        await project.editionSnapSelectorSelectSnap('vertex');

        // add a point element to test snapping during editing
        const featureAddedPoint = [629,180]
        await project.clickOnMap(featureAddedPoint[0],featureAddedPoint[1]);

        // feature added, start drag
        await page.mouse.down();

        // test both map and digitized features together
        for (const testPoints of [...mapFeaturesTestPoints,...drawFeaturesTestPoint]) {
            await page.mouse.move(dx+testPoints.coords[0], dy+testPoints.coords[1], { steps: 10 });
            await project.checkSnapEditSketchGeometryStyle(testPoints.sketchStyle);
        }

        // back to insert point, the sketch style should return to deafult style
        await page.mouse.move(dx+featureAddedPoint[0], dy+featureAddedPoint[1], { steps: 10 });
        // no snap active
        await project.checkSnapEditSketchGeometryStyle(null);

        // release mouse. The feature has been modified, sketch style should return to deafult style
        await page.mouse.up();
        await project.checkSnapEditSketchGeometryStyle(null);

        // select intersection snap
        await project.editionSnapSelectorSelectSnap('intersection');

        // hover on inserted point
        await project.map.hover({position:{x:featureAddedPoint[0],y:featureAddedPoint[1]}});
        await page.mouse.down();
        await project.checkSnapEditSketchGeometryStyle(null);

        // move the cursor on a line intersection
        await page.mouse.move(dx+intersectionPointCoords[0], dy+intersectionPointCoords[1], { steps: 10 });
        await project.checkSnapEditSketchGeometryStyle('cross');

        await page.mouse.up();
        // on mouse release, the sketch style should return to deafult style
        await project.checkSnapEditSketchGeometryStyle(null);

        // editing an existing geometry
        // close current form
        await page.getByRole('tab', { name: 'Form' }).click();
        page.once('dialog', dialog => dialog.accept());
        await project.editingSubmit('cancel').click();
        await expect(page.locator('#edition-form-container')).toBeHidden();

        // open polygon feaure popup
        const gfiPromise = project.waitForGetFeatureInfoRequest();
        await project.clickOnMap(449, 262);
        await (await gfiPromise).response();

        // get feature popup
        const feature = await project.identifyContentLocator("2", "form_edition_snap_polygon_6f187b01_618b_4d0c_8149_d7008e94d2a0");

        const editRequestPromise = project.page.waitForRequest(/lizmap\/edition\/editFeature/);
        // launch feature edition
        await feature.locator('.feature-edit').click();
        await (await editRequestPromise).response();

        // clear interface
        await page.locator('#lizmap-snapping-message .btn-close').click();
        await page.locator('#lizmap-edition-message .btn-close').click();

        // switch to digitization panel
        await page.getByRole('tab', { name: 'Digitization' }).click();
        // activate snap on drawings
        await project.editionSnapSelectorSelectSnap('vertex');

        // start ediing a vertex
        const polygonVertexCoordinates = [432,256];
        await project.map.hover({position:{x:polygonVertexCoordinates[0],y:polygonVertexCoordinates[1]}});

        // drag vertex
        await page.mouse.down();

        // initial default sketch style test
        await project.checkSnapEditSketchGeometryStyle(null);

        // test both map and digitized features together
        for (const testPoints of [...mapFeaturesTestPoints,...drawFeaturesTestPoint]) {
            await page.mouse.move(dx+testPoints.coords[0], dy+testPoints.coords[1], { steps: 10 });
            await project.checkSnapEditSketchGeometryStyle(testPoints.sketchStyle);
        }

        // release mouse
        await page.mouse.up();
        await project.checkSnapEditSketchGeometryStyle(null);

        // change snap type
        await project.editionSnapSelectorSelectSnap('intersection');
        // hover on the last point tested
        const lastPoint = drawFeaturesTestPoint[drawFeaturesTestPoint.length - 1];
        await project.map.hover({position:{x:lastPoint.coords[0],y:lastPoint.coords[1]}});
        await page.mouse.down();
        // move the cursor on a line intersection
        await page.mouse.move(dx+intersectionPointCoords[0], dy+intersectionPointCoords[1], { steps: 10 });
        await project.checkSnapEditSketchGeometryStyle('cross');
        await page.mouse.up();
        await project.checkSnapEditSketchGeometryStyle(null);
    })
})

test.describe('Snap on intersections',
    {
        tag: ['@write'],
    }, () => {

        test('Snap on the crossing of two features', async ({ page }) => {
            const project = new ProjectPage(page, 'form_edition_multilayer_snap');
            await project.open();
            const layerId = 'form_edition_snap_polygon_6f187b01_618b_4d0c_8149_d7008e94d2a0';

            // The snapping and the popups need the layer to be displayed
            await page.getByTestId('form_edition_snap_polygon').getByLabel('Polygon snap').click();

            /**
             * Create a square polygon of 150 pixels
             * @param {number} x - The x of the upper left corner
             * @param {number} y - The y of the upper left corner
             */
            const createSquare = async (x, y) => {
                const formRequest = await project.openEditingFormWithLayer('Polygon snap');
                await formRequest.response();
                await project.waitForEditionDrawing();
                await project.clickOnMap(x, y);
                await project.clickOnMap(x + 150, y);
                await project.clickOnMap(x + 150, y + 150);
                await project.dblClickOnMap(x, y + 150);
                await expect.poll(() => page.evaluate(() => lizMap.mainLizmap.edition.isDrawing)).toBe(false);
                await project.editingSubmitForm();
            };

            // Two squares, whose outlines cross at (650, 225) and (575, 300)
            await createSquare(500, 150);
            await createSquare(575, 225);

            // Draw a new polygon: the snap features are loaded with the form
            const snapRequestPromise = project.waitForGetFeatureRequest('form_edition_snap_polygon');
            const formRequest = await project.openEditingFormWithLayer('Polygon snap');
            await formRequest.response();
            await (await snapRequestPromise).response();
            await project.waitForEditionDrawing();

            // Near a crossing, the cursor snaps on it, with the intersection indicator
            await project.map.hover({ position: { x: 655, y: 229 } });
            await expect.poll(() => project.snapIndicatorShape()).toBe('cross');
            const snapped = await page.evaluate(() => {
                const map = lizMap.mainLizmap.map;
                return map.getPixelFromCoordinate(lizMap.mainLizmap.edition.sketchCoordinate).map(Math.round);
            });
            expect(snapped).toEqual([650, 225]);

            // Cancel the drawing and remove the squares
            page.once('dialog', dialog => dialog.accept());
            await project.editingSubmit('cancel').click();
            await expect(page.locator('#edition-form-container')).toBeHidden();
            for (const [x, y] of [[520, 170], [700, 350]]) {
                const gfiPromise = project.waitForGetFeatureInfoRequest();
                await project.clickOnMap(x, y);
                await (await gfiPromise).response();
                const feature = await project.identifyContentLocator('', layerId);
                try {
                    await expect(feature).toBeVisible({ timeout: 2000 });
                } catch {
                    await page.locator('#button-popupcontent').click();
                    await expect(feature).toBeVisible();
                }
                page.once('dialog', dialog => dialog.accept());
                await feature.locator('.feature-delete').click();
                await expect(page.locator('.jelix-msg-item-success')).toHaveText('The feature has been deleted.');
            }
        });
    });
