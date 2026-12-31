/**
 * @module modules/ExternalWms.js
 * @name ExternalWms
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { mainLizmap } from './Globals.js';
import ImageLayer from 'ol/layer/Image.js';
import ImageWMS from 'ol/source/ImageWMS.js';
import { transformExtent } from 'ol/proj.js';

/**
 * @class
 * @name ExternalWms
 */
export default class ExternalWms {

    constructor() {
        this._serviceTitle = 'External WMS';
        this._layerTitles = {};
        this._layerBounds = {};
        this._layerLegends = {};
        this._layerClasses = {};
        this._layerAbstracts = {};
        this._layerLinks = {};
        this._externalGroups = {};
        this._addedLayers = [];
    }

    /**
     * Get list of added external WMS layers
     * @returns {Array<object>} List of added layer descriptors
     */
    get addedLayers() {
        return this._addedLayers;
    }

    /**
     * Get parsed service title
     * @returns {string} Service title
     */
    get serviceTitle() {
        return this._serviceTitle;
    }

    /**
     * Get parsed layer bounds map
     * @returns {object} Bounds map indexed by layer name
     */
    get layerBounds() {
        return this._layerBounds;
    }

    /**
     * Get parsed layer titles map
     * @returns {object} Titles map indexed by layer name
     */
    get layerTitles() {
        return this._layerTitles;
    }

    /**
     * Build a standard WMS 1.3.0 GetLegendGraphic URL
     * @param {string} baseUrl - Base WMS endpoint URL
     * @param {string} layerName - WMS layer name
     * @returns {string} GetLegendGraphic URL
     */
    buildLegendUrl(baseUrl, layerName) {
        const sep = baseUrl.includes('?') ? '&' : '?';
        return `${baseUrl}${sep}SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=${encodeURIComponent(layerName)}&FORMAT=image/png&SLD_VERSION=1.1.0`;
    }

    /**
     * Normalize WMS base endpoint URL (preserving map= parameter for MapServer/QGIS Server)
     * @param {string} rawUrl - User provided URL
     * @returns {string} Normalized base URL
     */
    normalizeUrl(rawUrl) {
        let url = rawUrl.trim();
        if (url.includes('?') && !url.toLowerCase().includes('map=')) {
            url = url.split('?').at(0);
        }
        return url;
    }

    /**
     * Fetch and parse WMS 1.3.0 GetCapabilities into a hierarchical tree
     * @param {string} rawUrl - WMS endpoint URL
     * @returns {Promise<object>} Hierarchical tree object
     */
    async fetchCapabilities(rawUrl) {
        const url = this.normalizeUrl(rawUrl);
        const sep = url.includes('?') ? '&' : '?';
        const capUrl = `${url}${sep}SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0`;

        this._layerTitles = {};
        this._layerBounds = {};
        this._layerLegends = {};
        this._layerClasses = {};
        this._layerAbstracts = {};
        this._layerLinks = {};

        let response;
        try {
            response = await fetch(capUrl);
        } catch {
            throw new Error(lizDict['externalWms.msg.corsOrNetworkError']);
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const xmlText = await response.text();
        const xml = new DOMParser().parseFromString(xmlText, 'text/xml');
        if (xml.querySelector('parsererror')) {
            throw new Error(lizDict['externalWms.msg.invalidXml']);
        }

        const svcException = xml.querySelector('ServiceException');
        if (svcException) {
            throw new Error(svcException.textContent.trim());
        }

        const srvTitleNode = xml.querySelector('Service > Title');
        this._serviceTitle = (srvTitleNode && srvTitleNode.textContent.trim()) || new URL(url).hostname;

        const rootLayer = xml.querySelector('Capability > Layer');
        if (!rootLayer) {
            throw new Error(lizDict['externalWms.msg.noLayers']);
        }

        const wmsTree = {
            name: null,
            title: this._serviceTitle,
            isGroup: true,
            selectable: false,
            children: [],
            bbox: null
        };

        const rootChildren = Array.from(rootLayer.children).filter(c => c.tagName === 'Layer');
        if (rootChildren.length === 0) {
            throw new Error(lizDict['externalWms.msg.noLayers']);
        }

        let startNodes = rootChildren;
        const firstChildName = rootChildren.at(0).querySelector(':scope > Name')?.textContent.trim();
        if (rootChildren.length === 1 && firstChildName === this._serviceTitle) {
            startNodes = Array.from(rootChildren.at(0).children).filter(c => c.tagName === 'Layer');
        }

        startNodes.forEach(child => this._buildTree(child, wmsTree, url));
        this._computeGroupBBox(wmsTree);

        if (wmsTree.children.length === 0) {
            throw new Error(lizDict['externalWms.msg.noLayers']);
        }

        return wmsTree;
    }

    /**
     * Recursively extract layer metadata (BBox, LegendURL, MapServer Class)
     * @param {Element} layerNode - XML Layer element
     * @param {string} name - Layer name
     * @param {object} treeNode - Target tree node
     * @param {string} baseUrl - Base WMS URL
     */
    _extractMeta(layerNode, name, treeNode, baseUrl) {
        if (!name) {
            return;
        }

        const bbNodes = layerNode.querySelectorAll(':scope > BoundingBox');
        let chosen = null;
        for (const bb of bbNodes) {
            const crs = bb.getAttribute('CRS') || '';
            if (/4326|4258|4269|4230|3857|3763/i.test(crs)) {
                chosen = bb;
                break;
            }
            if (!chosen) {
                chosen = bb;
            }
        }

        if (chosen) {
            const crs = chosen.getAttribute('CRS') || '';
            const minx = parseFloat(chosen.getAttribute('minx'));
            const miny = parseFloat(chosen.getAttribute('miny'));
            const maxx = parseFloat(chosen.getAttribute('maxx'));
            const maxy = parseFloat(chosen.getAttribute('maxy'));
            if (![minx, miny, maxx, maxy].some(isNaN)) {
                const isGeo = /4326|4258|4269|4230/i.test(crs);
                const epsg = crs.match(/EPSG:\d+/i)?.at(0) || crs;
                treeNode.bbox = {
                    crs: epsg,
                    extent: isGeo ? [miny, minx, maxy, maxx] : [minx, miny, maxx, maxy]
                };
                this._layerBounds[name] = treeNode.bbox;
            }
        }

        const onlineRes = layerNode.querySelector(':scope > Style > LegendURL > OnlineResource');
        const href = onlineRes?.getAttribute('xlink:href') || onlineRes?.getAttribute('href');
        this._layerLegends[name] = href || this.buildLegendUrl(baseUrl, name);

        const classNodes = layerNode.querySelectorAll(':scope > Class');
        if (classNodes.length > 0) {
            const clsList = [];
            classNodes.forEach((cn, idx) => {
                const cTitle = cn.querySelector(':scope > Title')?.textContent.trim()
                    || cn.getAttribute('name')
                    || `Class ${idx + 1}`;
                const cRes = cn.querySelector('LegendURL > OnlineResource');
                const cHref = cRes?.getAttribute('xlink:href')
                    || cRes?.getAttribute('href')
                    || `${this.buildLegendUrl(baseUrl, name)}&RULE=${encodeURIComponent(cTitle)}`;
                clsList.push({ title: cTitle, url: cHref });
            });
            this._layerClasses[name] = clsList;
        }

        const esc = (s) => s
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
        const safeUrl = (u) => (/^https?:\/\//i.test(u) ? esc(u) : '');
        const nl2br = (s) => esc(s).replace(/\r?\n|\\r\\n|\\n/g, '<br>');

        const parentLayer = layerNode.parentElement?.tagName === 'Layer'
            ? layerNode.parentElement
            : null;
        const absText = layerNode.querySelector(':scope > Abstract')?.textContent.trim()
            || parentLayer?.querySelector(':scope > Abstract')?.textContent.trim()
            || '';
        const attrNode = layerNode.querySelector(':scope > Attribution')
            || parentLayer?.querySelector(':scope > Attribution')
            || null;

        const attrTitle = attrNode?.querySelector(':scope > Title')?.textContent.trim() || '';
        const attrRes = attrNode?.querySelector(':scope > OnlineResource');
        const attrHref = safeUrl(attrRes?.getAttribute('xlink:href') || attrRes?.getAttribute('href') || '');
        const logoRes = attrNode?.querySelector(':scope > LogoURL > OnlineResource');
        const logoHref = safeUrl(logoRes?.getAttribute('xlink:href') || logoRes?.getAttribute('href') || '');

        const parts = [];
        if (absText) {
            parts.push(nl2br(absText));
        }
        if (logoHref) {
            const img = `<img src="${logoHref}" alt="${esc(attrTitle)}" style="max-height:47px;margin-top:4px;">`;
            parts.push(
                attrHref
                    ? `<a href="${attrHref}" target="_blank" rel="noopener noreferrer">${img}</a>`
                    : img
            );
        }
        if (attrTitle) {
            parts.push(nl2br(attrTitle));
        }
        if (parts.length > 0) {
            this._layerAbstracts[name] = parts.join('<br>');
        }

        const dataRes = layerNode.querySelector(':scope > DataURL > OnlineResource')
            || parentLayer?.querySelector(':scope > DataURL > OnlineResource');
        const dataHref = (dataRes?.getAttribute('xlink:href') || dataRes?.getAttribute('href') || '').trim();
        if (/^https?:\/\//i.test(dataHref)) {
            this._layerLinks[name] = dataHref;
        }
    }

    /**
     * Recursively build hierarchical tree structure
     * @param {Element} layerNode - XML Layer node
     * @param {object} parentNode - Parent tree node
     * @param {string} baseUrl - Base WMS URL
     */
    _buildTree(layerNode, parentNode, baseUrl) {
        const name = layerNode.querySelector(':scope > Name')?.textContent.trim() || '';
        const title = layerNode.querySelector(':scope > Title')?.textContent.trim() || '';
        const childLayerNodes = Array.from(layerNode.children).filter(c => c.tagName === 'Layer');

        const isRoot = (!name && (title === this._serviceTitle || title === ''));
        if (isRoot) {
            childLayerNodes.forEach(c => this._buildTree(c, parentNode, baseUrl));
            return;
        }

        const isGroup = childLayerNodes.length > 0;
        const selectable = Boolean(name);
        const treeNode = {
            name: selectable ? name : null,
            title: title || name || '(no name)',
            isGroup,
            selectable,
            children: [],
            bbox: null
        };

        this._extractMeta(layerNode, name, treeNode, baseUrl);
        if (selectable) {
            this._layerTitles[name] = treeNode.title;
        }

        parentNode.children.push(treeNode);
        childLayerNodes.forEach(c => this._buildTree(c, treeNode, baseUrl));
    }

    /**
     * Compute bounding box for parent groups from children extents
     * @param {object} node - Tree node
     */
    _computeGroupBBox(node) {
        node.children.forEach(child => this._computeGroupBBox(child));
        if (node.bbox) {
            return;
        }
        if (node.children.length > 0) {
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            let foundAny = false;

            node.children.forEach(child => {
                if (child.bbox && child.bbox.extent) {
                    const ext = child.bbox.extent;
                    minX = Math.min(minX, ext.at(0));
                    minY = Math.min(minY, ext.at(1));
                    maxX = Math.max(maxX, ext.at(2));
                    maxY = Math.max(maxY, ext.at(3));
                    foundAny = true;
                }
            });

            if (foundAny) {
                const refChild = node.children.find(c => c.bbox);
                node.bbox = {
                     crs: refChild?.bbox.crs,
                    extent: Array.of(minX, minY, maxX, maxY)
                };
                if (node.name) {
                    this._layerBounds[node.name] = node.bbox;
                }
            }
        }
    }

    /**
     * Add an external WMS layer to the Lizmap layer tree
     * @param {string} rawUrl - WMS endpoint URL
     * @param {string} layerId - Layer name
     * @param {boolean} isManual - Whether manual layer input was used
     * @param {boolean} zoomToLayer - Whether to zoom to layer extent on add
     * @returns {object} Added layer descriptor
     */
    addLayer(rawUrl, layerId, isManual = false, zoomToLayer = false) {
        const url = this.normalizeUrl(rawUrl);
        let groupName = this._serviceTitle.length > 40
            ? (this._serviceTitle.substring(0, 37) + '...')
            : this._serviceTitle;

        if (isManual && groupName === 'External WMS') {
            try {
                groupName = new URL(url).hostname;
            } catch {
                // Keep default group name
            }
        }

        const rootMapGroup = mainLizmap.state.rootMapGroup;
        const grp = this._externalGroups[groupName]
            || (this._externalGroups[groupName] = rootMapGroup.createExternalGroup(groupName));

        const wmsParams = {
            LAYERS: layerId,
            VERSION: '1.3.0',
            FORMAT: 'image/png',
            TRANSPARENT: 'TRUE',
        };
        const corsSource = new ImageWMS({
            url: url,
            crossOrigin: 'anonymous',
            params: wmsParams,
        });
        const olLayer = new ImageLayer({ source: corsSource });

        // Fall back to standard image loading if the remote WMS server does not send CORS headers
        corsSource.once('imageloaderror', () => {
            olLayer.setSource(new ImageWMS({
                url: url,
                params: wmsParams,
            }));
        });

        const baseTitle = this._layerTitles[layerId] || layerId;
        let title = baseTitle;
        let counter = 1;
        while (this._addedLayers.some(x => x.title === title) || (title in lizMap.config.layers)) {
            title = baseTitle + ' (' + (counter++) + ')';
        }

        grp.addOlLayer(title, olLayer);

        const bbox = this._layerBounds[layerId];
        const absText = this._layerAbstracts[layerId];
        const docLink = this._layerLinks[layerId];
        lizMap.config.layers[title] = {
            id: 'ext_' + title,
            name: title,
            title: title,
            type: 'layer',
            ...(absText ? { abstract: `<p>${absText}</p>` } : {}),
            ...(docLink ? { link: docLink } : {}),
            ...(bbox ? { extent: bbox.extent, crs: bbox.crs } : {})
        };

        const stateLayer = grp.children.find(c => c.name === title);
        if (stateLayer) {
            stateLayer.wmsLegendUrl = this._layerLegends[layerId] || this.buildLegendUrl(url, layerId);
            stateLayer.wmsClasses = this._layerClasses[layerId] || null;
            stateLayer.wmsExpanded = false;
            stateLayer.wmsNoLegend = false;
            stateLayer.wmsLegendZoom = 1;
            stateLayer.onRemoveExternalWms = () => this.removeLayer(title);
        }

        const descriptor = { title, groupName, grp, olLayer, stateLayer, bbox };
        this._addedLayers.push(descriptor);

        if (zoomToLayer && bbox) {
            this.fitToExtent(bbox.extent, bbox.crs);
        }

        mainLizmap.state.layerTree.dispatch('ol-layer.wmsTitle.changed');
        return descriptor;
    }

    /**
     * Remove an external WMS layer and clean empty parent group
     * @param {string} title - Layer title/name in tree
     */
    removeLayer(title) {
        const idx = this._addedLayers.findIndex(x => x.title === title);
        if (idx === -1) {
            return;
        }
        const item = this._addedLayers[idx];

        if (document.querySelector('#hide-sub-dock')?.value === title) {
            document.getElementById('hide-sub-dock')?.click();
        }

        item.grp.removeOlLayer(title);
        delete lizMap.config.layers[title];
        this._addedLayers.splice(idx, 1);

        if (!this._addedLayers.some(x => x.groupName === item.groupName)) {
            mainLizmap.state.rootMapGroup.removeExternalGroup(item.groupName);
            delete this._externalGroups[item.groupName];
        }
    }

    /**
     * Fit OpenLayers map view to external layer extent
     * @param {Array<number>} extent - Bounding box array
     * @param {string} crs - EPSG code
     */
    fitToExtent(extent, crs) {
        if (!extent || !crs) {
            return;
        }
        const view = mainLizmap.map.getView();
        const proj = view.getProjection().getCode();
        const targetExt = crs !== proj
            ? transformExtent(extent, crs, proj)
            : extent;
        view.cancelAnimations();
        view.fit(targetExt, { padding: new Array(4).fill(50), duration: 500, maxZoom: 18 });
    }

    /**
     * Whether at least one external WMS layer has been added.
     * @returns {boolean} True if there are added layers
     */
    get hasLayers() {
        return this._addedLayers.length > 0;
    }

    /**
     * Remove all added external WMS layers and clean up their external groups.
     */
    removeAllLayers() {
        for (const item of [...this._addedLayers]) {
            this.removeLayer(item.title);
        }
    }
}
