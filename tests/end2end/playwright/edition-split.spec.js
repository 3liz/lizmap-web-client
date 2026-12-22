// @ts-check
import { test, expect } from '@playwright/test';
import { editedFeatureIds } from './globals';
import { ProjectPage } from './pages/project';

/**
 * Open the popup of the feature of a layer displayed at a map position
 * @param {ProjectPage} project The project page
 * @param {number} x The x position on the map
 * @param {number} y The y position on the map
 * @param {string} layerId The layer id
 * @returns {Promise<import('@playwright/test').Locator>} The popup content of the feature
 */
async function openFeaturePopup(project, x, y, layerId) {
    const gfiPromise = project.waitForGetFeatureInfoRequest();
    await project.clickOnMap(x, y);
    await (await gfiPromise).response();
    const feature = await project.identifyContentLocator('', layerId);
    try {
        await expect(feature).toBeVisible({ timeout: 2000 });
    } catch {
        await project.page.locator('#button-popupcontent').click();
        await expect(feature).toBeVisible();
    }
    return feature;
}

/**
 * Delete the feature of a layer displayed at a map position
 * @param {ProjectPage} project The project page
 * @param {number} x The x position on the map
 * @param {number} y The y position on the map
 * @param {string} layerId The layer id
 * @returns {Promise<string|null>} The id of the deleted feature
 */
async function deleteFeatureAt(project, x, y, layerId) {
    const feature = await openFeaturePopup(project, x, y, layerId);
    const featureId = await feature.getAttribute('data-feature-id');
    project.page.once('dialog', dialog => dialog.accept());
    await feature.locator('.feature-delete').click();
    await expect(project.page.locator('.jelix-msg-item-success')).toHaveText('The feature has been deleted.');
    return featureId;
}

/**
 * Draw a polygon of 200 x 200 pixels on the map, from (500, 150) to (700, 350)
 * @param {ProjectPage} project The project page
 */
async function drawSquare(project) {
    await project.waitForEditionDrawing();
    await project.clickOnMap(500, 150);
    await project.clickOnMap(700, 150);
    await project.clickOnMap(700, 350);
    await project.dblClickOnMap(500, 350);
    await expect.poll(() => project.page.evaluate(() => lizMap.mainLizmap.edition.isDrawing)).toBe(false);
}

/**
 * Cut the edited geometry with a vertical line at x = 560 with the split or the reshape tool
 * @param {ProjectPage} project The project page
 * @param {string} tool The tool: split or reshape
 */
async function cutGeometry(project, tool) {
    const page = project.page;
    await page.locator('.edition-tabs').getByRole('tab', { name: 'Digitization' }).click();
    await page.locator(`#edition-geomtool-${tool}`).click();
    await project.clickOnMap(560, 100);
    // The next click on the map would be a double click
    await page.waitForTimeout(300);
    await project.dblClickOnMap(560, 400);
    // The tool goes back to the node tool once the geometry is cut
    await expect(page.locator('#edition-geomtool-nodetool')).toHaveClass(/active/);
    await page.locator('.edition-tabs').getByRole('tab', { name: 'Form' }).click();
}

/**
 * The type and the size of the edited geometry and of the parts created by the splits
 * @param {import('@playwright/test').Page} page The page
 * @returns {Promise<{geometry: string, parts: number}>} The edited geometry type and the number of created parts
 */
async function editedGeometry(page) {
    return page.evaluate(() => {
        const edition = lizMap.mainLizmap.edition;
        return {
            geometry: edition.geometry?.getType(),
            parts: edition.engine.splitParts.length,
        };
    });
}

test.describe('Edition split and reshape',
    {
        tag: ['@write'],
    }, () => {

        const polygonLayerId = 'form_edition_polygon_2154_6b836ded_12c4_44ee_a6c4_44bf0a0d349e';
        const lineLayerId = 'form_edition_line_2154_8797dd9f_d762_436f_91b6_1f06a37e9cf3';

        test('Split an existing polygon: the other part is saved as a new feature', async ({ page }) => {
            const project = new ProjectPage(page, 'form_edition_simple_fields');
            await project.open();

            const formRequest = await project.openEditingFormWithLayer('polygon_2154');
            await formRequest.response();
            await project.editingField('label').fill('SPLIT');
            await drawSquare(project);
            await project.editingSubmitForm();
            const ids = await editedFeatureIds(page);

            // Edit the saved feature and split it
            const feature = await openFeaturePopup(project, 650, 250, polygonLayerId);
            await feature.locator('.feature-edit').click();
            await expect(project.editingField('label')).toHaveValue('SPLIT');
            await cutGeometry(project, 'split');
            expect(await editedGeometry(page)).toEqual({ geometry: 'Polygon', parts: 1 });

            // The largest part updates the feature, the other one is a new feature
            const newFeaturePromise = page.waitForResponse(/lizmap\/edition\/saveNewFeature/);
            await project.editingSubmitForm();
            expect(await (await newFeaturePromise).json()).toEqual({ success: true });

            // Each part is a feature: the largest one is the edited feature
            expect(await deleteFeatureAt(project, 650, 250, polygonLayerId)).toEqual(String(ids['id']));
            expect(await deleteFeatureAt(project, 530, 250, polygonLayerId)).not.toEqual(String(ids['id']));
        });

        test('Split a new line: both parts are saved', async ({ page }) => {
            const project = new ProjectPage(page, 'form_edition_simple_fields');
            await project.open();

            const formRequest = await project.openEditingFormWithLayer('line_2154');
            await formRequest.response();
            await project.editingField('label').fill('SPLIT');
            await project.waitForEditionDrawing();
            await project.clickOnMap(500, 250);
            await project.dblClickOnMap(700, 250);
            await expect.poll(() => page.evaluate(() => lizMap.mainLizmap.edition.isDrawing)).toBe(false);

            await cutGeometry(project, 'split');
            expect(await editedGeometry(page)).toEqual({ geometry: 'LineString', parts: 1 });

            const newFeaturePromise = page.waitForResponse(/lizmap\/edition\/saveNewFeature/);
            await project.editingSubmitForm();
            expect(await (await newFeaturePromise).json()).toEqual({ success: true });

            await deleteFeatureAt(project, 650, 250, lineLayerId);
            await deleteFeatureAt(project, 530, 250, lineLayerId);
        });

        test('Reshape a new polygon: the other part is dropped', async ({ page }) => {
            const project = new ProjectPage(page, 'form_edition_simple_fields');
            await project.open();

            const formRequest = await project.openEditingFormWithLayer('polygon_2154');
            await formRequest.response();
            await project.editingField('label').fill('RESHAPE');
            await drawSquare(project);
            const area = () => page.evaluate(() => lizMap.mainLizmap.edition.geometry.getArea());
            const fullArea = await area();

            await cutGeometry(project, 'reshape');
            expect(await editedGeometry(page)).toEqual({ geometry: 'Polygon', parts: 0 });
            // The largest part is kept: from x = 560 to x = 700 out of 500 to 700
            expect((await area()) / fullArea).toBeCloseTo(0.7, 1);

            let newFeatureSent = false;
            page.on('request', request => {
                newFeatureSent ||= request.url().includes('saveNewFeature');
            });
            await project.editingSubmitForm();
            expect(newFeatureSent).toBe(false);

            // Only the largest part is saved
            await deleteFeatureAt(project, 650, 250, polygonLayerId);
            const gfiPromise = project.waitForGetFeatureInfoRequest();
            await project.clickOnMap(530, 250);
            await (await gfiPromise).response();
            await expect(await project.identifyContentLocator('', polygonLayerId)).toHaveCount(0);
        });

        test('Split a feature with an editable primary key: the new feature gets its own key', async ({ page }) => {
            const project = new ProjectPage(page, 'form_edition_multilayer_snap');
            await project.open();
            const layerId = 'form_edition_snap_polygon_6f187b01_618b_4d0c_8149_d7008e94d2a0';

            // Display the layer, hidden by default, to open the popup of its features
            await page.getByTestId('form_edition_snap_polygon').getByLabel('Polygon snap').click();

            const formRequest = await project.openEditingFormWithLayer('Polygon snap');
            await formRequest.response();
            await drawSquare(project);
            await project.editingSubmitForm();
            const ids = await editedFeatureIds(page);

            // The primary key of the edited feature is in the form
            const feature = await openFeaturePopup(project, 650, 250, layerId);
            await feature.locator('.feature-edit').click();
            await expect(project.editingField('id')).toHaveValue(String(ids['id']));
            await cutGeometry(project, 'split');
            expect(await editedGeometry(page)).toEqual({ geometry: 'Polygon', parts: 1 });

            const newFeaturePromise = page.waitForResponse(/lizmap\/edition\/saveNewFeature/);
            await project.editingSubmitForm();
            expect(await (await newFeaturePromise).json()).toEqual({ success: true });

            expect(await deleteFeatureAt(project, 650, 250, layerId)).toEqual(String(ids['id']));
            expect(await deleteFeatureAt(project, 530, 250, layerId)).not.toEqual(String(ids['id']));
        });
    });
