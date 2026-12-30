/**
 * @module modules/LayerCache.js
 * @name LayerCache
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

/**
 * Build the URL used to clear one layer cache.
 * @param {string} removeCacheUrl - The admin remove-layer-cache endpoint
 * @param {object} params - Repository and project query parameters
 * @param {string} layerName - The layer name
 * @returns {string|undefined} The cache URL, or undefined when the endpoint is missing
 */
export function buildRemoveLayerCacheUrl(removeCacheUrl, params, layerName) {
    if (!removeCacheUrl) {
        return;
    }
    const search = new URLSearchParams(params || {});
    search.set('layer', layerName ?? '');
    return removeCacheUrl + '?' + search.toString();
}

/**
 * Format a cache message that may contain a %s placeholder.
 * @param {string} template - The message template
 * @param {string} layerName - The layer name
 * @returns {string} The formatted message
 */
function formatLayerCacheMessage(template, layerName) {
    return String(template || '').replace('%s', layerName ?? '');
}

/**
 * Clear a layer cache from the map and stay on the map.
 * The click default is always cancelled so the browser does not follow the admin link.
 * @param {object} options - The cache request options
 * @param {Event} options.event - The click event
 * @param {string} options.url - The cache URL
 * @param {string} options.layerName - The layer name
 * @param {function(string): boolean} [options.confirmFn] - Confirmation dialog
 * @param {function(string, object): Promise<object>} [options.fetchFn] - Fetch implementation
 * @param {function(string, string, boolean): void} [options.addMessage] - Map message helper
 * @param {object} [options.dict] - Translated strings
 * @returns {Promise<boolean>} True when the cache request succeeded
 */
export async function clearLayerCacheFromMap(options) {
    const event = options.event;
    const url = options.url;
    const layerName = options.layerName;
    const confirmFn = options.confirmFn || confirm;
    const fetchFn = options.fetchFn || fetch;
    const addMessage = options.addMessage;
    const dict = options.dict || {};

    event.preventDefault();

    if (!confirmFn(dict['tree.button.removeCache.confirmation'])) {
        return false;
    }

    if (!url) {
        return false;
    }

    const successTemplate = dict['tree.button.removeCache.success']
        || 'The cache for the layer %s has been successfully emptied.';
    const errorTemplate = dict['tree.button.removeCache.error']
        || 'The cache for the layer %s could not be emptied.';

    try {
        const response = await fetchFn(url, { credentials: 'same-origin' });
        if (!response || !response.ok) {
            if (addMessage) {
                addMessage(formatLayerCacheMessage(errorTemplate, layerName), 'error', true);
            }
            return false;
        }
        if (addMessage) {
            addMessage(formatLayerCacheMessage(successTemplate, layerName), 'success', true);
        }
        return true;
    } catch {
        if (addMessage) {
            addMessage(formatLayerCacheMessage(errorTemplate, layerName), 'error', true);
        }
        return false;
    }
}
