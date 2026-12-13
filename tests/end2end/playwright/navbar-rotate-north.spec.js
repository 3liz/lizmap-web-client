// @ts-check
import { test, expect } from '@playwright/test';
import { ProjectPage } from './pages/project';

/** Set the OpenLayers view rotation (radians) from the page context. */
const setRotation = (page, rad) => page.evaluate((r) => window.lizMap.mainLizmap.map.getView().setRotation(r), rad);
/** Read the current OpenLayers view rotation (radians). */
const getRotation = (page) => page.evaluate(() => window.lizMap.mainLizmap.map.getView().getRotation());

/** Simulate a long-press (> 500 ms) on a locator. */
async function longPress(page, locator) {
    await locator.dispatchEvent('pointerdown');
    await page.waitForTimeout(700);
    await locator.dispatchEvent('pointerup');
}

test.describe('North needle @readonly', () => {

    test('Appears only after rotation, tracks north, resets on tap and stays for the session', async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();

        const needle = page.locator('#navbar button.btn.rotate-north');

        // Hidden until the map has been rotated
        await expect(needle).toHaveCount(0);

        // Rotate ~28.6° -> the needle shows up and its arrow matches the rotation
        await setRotation(page, 0.5);
        await expect(needle).toBeVisible();
        await expect(needle.locator('svg g')).toHaveAttribute('transform', /rotate\(28\.6\d+ 12 12\)/);

        // Tap snaps the view back to north (animated)
        await needle.click();
        await expect.poll(() => getRotation(page)).toBe(0);
        await expect(needle.locator('svg g')).toHaveAttribute('transform', 'rotate(0 12 12)');

        // Once shown it stays for the session, even back at north
        await expect(needle).toBeVisible();
    });

    test('Long-press locks rotation to north with a message, long-press again unlocks', async ({ page }) => {
        const project = new ProjectPage(page, 'feature_toolbar');
        await project.open();

        const needle = page.locator('#navbar button.btn.rotate-north');

        // Make the needle appear
        await setRotation(page, 0.5);
        await expect(needle).toBeVisible();

        // Long-press locks: snaps to north, marks the button, shows a toast
        await longPress(page, needle);
        await expect(needle).toHaveClass(/locked/);
        await expect.poll(() => getRotation(page)).toBe(0);
        await expect(project.messageContainer).toContainText('Rotation locked to north');

        // Long-press again unlocks
        await longPress(page, needle);
        await expect(needle).not.toHaveClass(/locked/);
        await expect(project.messageContainer).toContainText('Rotation unlocked');
    });
});
