import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const asset = path => fileURLToPath(new URL('../../../lizmap/www/assets/' + path, import.meta.url));

test('Create child menu fits the map popup', { tag: '@readonly' }, async ({ page }) => {
    await page.setContent('<div id="map-content"><div class="ol-popup" style="left:20px;bottom:200px;width:280px"><div id="liz_layer_popup_contentDiv"></div></div></div>');
    await page.addStyleTag({ path: asset('css/bootstrap.min.css') });
    await page.addStyleTag({ path: asset('css/map.css') });
    await page.addScriptTag({ path: asset('js/bootstrap.min.js') });

    // Insert the toolbar after Bootstrap has registered its delegated handlers.
    const panel = page.locator('#liz_layer_popup_contentDiv');
    await panel.evaluate(element => {
        element.innerHTML = `
            <div class="lizmapPopupDiv">
                <div class="feature-toolbar">
                    <button class="btn">Other actions</button>
                    <div class="btn-group feature-create-child">
                        <button class="btn dropdown-toggle" data-bs-toggle="dropdown">Add</button>
                        <ul class="dropdown-menu">
                            <li><a class="dropdown-item" href="#">Synthetic_child_layer_with_a_very_long_identifier</a></li>
                            <li><a class="dropdown-item" href="#">Survey sites</a></li>
                        </ul>
                    </div>
                </div>
            </div>`;
    });

    const toggle = panel.getByRole('button', { name: 'Add' });
    const menu = panel.locator('.dropdown-menu');
    for (const width of [280, 700]) {
        await page.locator('.ol-popup').evaluate((popup, w) => popup.style.width = w + 'px', width);
        await toggle.press('Enter');
        await expect(menu).toHaveAttribute('data-popper-placement', /.+/);
        expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        const item = menu.getByRole('link').first();
        expect(await item.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        const wraps = await item.evaluate(el => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return range.getClientRects().length > 1;
        });
        expect(wraps).toBe(width === 280);
        await toggle.press('ArrowDown');
        await expect(item).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        await expect(toggle).toBeFocused();
    }
});
