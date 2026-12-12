/**
 * @module components/LayerCompare.js
 * @name LayerCompare
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { mainLizmap } from '../modules/Globals.js';
import { html, render } from 'lit-html';

import TileLayer from 'ol/layer/Tile.js';
import TileWMS from 'ol/source/TileWMS.js';
import ImageLayer from 'ol/layer/Image.js';
import ImageWMS from 'ol/source/ImageWMS.js';
import { getRenderPixel } from 'ol/render.js';
import RenderEvent from 'ol/render/Event.js';
import WMSCapabilities from 'ol/format/WMSCapabilities.js';
import { getUid } from 'ol/util.js';

/**
 * A layer that can be shown on one side of the divider.
 * @typedef {object} CompareCandidate
 * @property {string} name - Layer name
 * @property {string} title - Title displayed in the lists
 * @property {object} olLayer - OpenLayers layer (ol/layer/Base)
 * @property {string} group - Group of the lists: map, project, base or external
 */

/**
 * Layer comparator (swipe): displays one layer on the left of a draggable
 * divider and another one on the right.
 *
 * Compared layers are rendered by dedicated OpenLayers layers added to the
 * tools group. They share the source of the project layers, so the layer
 * tree state is never modified. External WMS layers can also be added,
 * by reading the WMS capabilities and picking a layer, or with an
 * `url|layer` or `Title|wms|url|layer` line.
 * @class
 * @name LayerCompare
 * @augments HTMLElement
 */
export default class LayerCompare extends HTMLElement {
    constructor() {
        super();

        this._active = false;
        this._position = 50;
        this._leftName = '';
        this._rightName = '';
        // External WMS layers added by the user: name => {title, olLayer}
        this._externalLayers = new Map();
        // Layers of the project drawn in the single WMS image of the map: name => olLayer
        this._singleWmsLayers = new Map();
        this._compareLayers = [];
        this._divider = null;
        // Layers read from the WMS capabilities: [{name, title}]
        this._wmsLayers = [];
        this._wmsUrl = '';
        this._loading = false;
    }

    connectedCallback() {
        // Follow the panel state: render when the panel is opened, stop comparing when it is closed
        this._dockOpenedHandler = (event) => {
            if (event.id === LayerCompare.DOCK_ID) {
                this._render();
            }
        };
        this._dockClosedHandler = (event) => {
            if (event.id === LayerCompare.DOCK_ID) {
                this.deactivate();
            }
        };
        mainLizmap.state.docks.addListener(this._dockOpenedHandler, 'dock.opened');
        mainLizmap.state.docks.addListener(this._dockClosedHandler, 'dock.closed');

        // Close button of the panel title, like the other tools
        this._closeHandler = () => mainLizmap.docks.close(LayerCompare.DOCK_ID);
        document.getElementById('layercompare-stop')?.addEventListener('click', this._closeHandler);

        // Refresh the lists when layers are added, removed, shown or hidden:
        // external layers, layers added by scripts
        this._layersHandler = () => this._scheduleRefresh();
        mainLizmap.state.rootMapGroup.addListener(this._layersHandler);
        this._mapLayers = mainLizmap.map?.getLayers();
        this._mapLayers?.on(['add', 'remove'], this._layersHandler);
        this._render();
    }

    disconnectedCallback() {
        this.deactivate();
        mainLizmap.state.docks.removeListener(this._dockOpenedHandler, 'dock.opened');
        mainLizmap.state.docks.removeListener(this._dockClosedHandler, 'dock.closed');
        document.getElementById('layercompare-stop')?.removeEventListener('click', this._closeHandler);
        mainLizmap.state.rootMapGroup.removeListener(this._layersHandler);
        this._mapLayers?.un(['add', 'remove'], this._layersHandler);
    }

    /**
     * The ID of the panel of the tool
     * @type {string}
     */
    static get DOCK_ID() {
        return 'layercompare';
    }

    /**
     * Name of the side showing the current map, without any compared layer
     * @type {string}
     */
    static get CURRENT_MAP() {
        return '__current_map__';
    }

    /**
     * Refresh the lists, and the comparison if a compared layer has been removed,
     * once for all the changes of the same frame
     */
    _scheduleRefresh() {
        if (this._refreshScheduled) {
            return;
        }
        this._refreshScheduled = true;
        requestAnimationFrame(() => {
            this._refreshScheduled = false;
            const names = this.candidates.map(c => c.name);
            const removed = [this._leftName, this._rightName]
                .some(name => name !== LayerCompare.CURRENT_MAP && !names.includes(name));
            if (this._active && removed) {
                this.activate();
            } else {
                this._render();
            }
        });
    }

    /**
     * Title and visibility of the layers of the layer tree, by layer name:
     * the project layers and the layers of the external groups (external layers added by scripts or modules).
     * @returns {Map<string, {title: string, visible: boolean}>} the layers of the layer tree
     */
    _layerTreeInfo() {
        const info = new Map();
        const rootMapGroup = mainLizmap.state.rootMapGroup;
        for (const layer of rootMapGroup.findMapLayers()) {
            info.set(layer.name, { title: layer.wmsTitle, visible: layer.visibility });
        }
        for (const item of rootMapGroup.getChildren()) {
            if (item.type !== 'ext-group') {
                continue;
            }
            for (const layer of item.getChildren()) {
                info.set(layer.name, { title: layer.wmsTitle, visible: item.visibility && layer.visibility });
            }
        }
        return info;
    }

    /**
     * Candidate layers for comparison:
     * - the layers displayed in the map (project layers, external layers, layers added by scripts),
     * - the other project layers,
     * - the base layers,
     * - the external WMS layers added in the tool.
     * @type {CompareCandidate[]}
     */
    get candidates() {
        const map = mainLizmap.map;
        const list = [];
        const seen = new Set();
        const push = (olLayer, title, group, name = olLayer.get('name')) => {
            // Layer groups and nameless layers cannot be cloned
            if (!name || seen.has(name) || typeof olLayer.getSource !== 'function' || !olLayer.getSource()) {
                return;
            }
            seen.add(name);
            list.push({ name, title: title || name, olLayer, group });
        };

        // Layers of the layer tree: project layers and external layers
        const treeInfo = this._layerTreeInfo();
        map.overlayLayers.forEach(olLayer => {
            const info = treeInfo.get(olLayer.get('name'));
            const title = info?.title || olLayer.get('wmsTitle') || olLayer.get('title');
            push(olLayer, title, info?.visible ?? olLayer.getVisible() ? 'map' : 'project');
        });

        // Layers of the project drawn in the single WMS image of the map
        // (option "Load all layers in a single WMS request"): they have no layer of their own
        for (const [name, layerState] of map.statesSingleWMSLayers ?? []) {
            const info = treeInfo.get(name);
            push(this._singleWmsLayer(name, layerState), info?.title || layerState.wmsTitle,
                info?.visible ?? layerState.visibility ? 'map' : 'project');
        }

        // Layers added directly to the map by scripts, with a title
        const lizmapGroups = [map.baseLayersGroup, map.overlayLayersGroup, map.toolsGroup];
        map.getLayers().forEach(olLayer => {
            if (lizmapGroups.includes(olLayer) || !olLayer.get('title')) {
                return;
            }
            push(olLayer, olLayer.get('title'), olLayer.getVisible() ? 'map' : 'project',
                olLayer.get('name') || `layercompare-map-${getUid(olLayer)}`);
        });

        map.baseLayersGroup.getLayers().forEach(olLayer => {
            let title;
            try {
                title = mainLizmap.state.baseLayers.getBaseLayerByName(olLayer.get('name'))?.title;
            } catch { /* not a known base layer */ }
            push(olLayer, title, 'base');
        });

        for (const [name, ext] of this._externalLayers) {
            push(ext.olLayer, ext.title, 'external', name);
        }
        return list;
    }

    /**
     * OpenLayers layer of a project layer drawn in the single WMS image of the map,
     * created the first time it is used.
     * @param {string} name - The layer name
     * @param {object} layerState - The layer state (MapLayerState)
     * @returns {ImageLayer} The layer, which is not added to the map
     */
    _singleWmsLayer(name, layerState) {
        let olLayer = this._singleWmsLayers.get(name);
        if (!olLayer) {
            olLayer = new ImageLayer({
                source: new ImageWMS({
                    url: mainLizmap.serviceURL,
                    serverType: 'qgis',
                    params: {
                        LAYERS: layerState.wmsName,
                        FORMAT: layerState.layerConfig?.imageFormat || 'image/png',
                        STYLES: layerState.wmsSelectedStyleName || '',
                        DPI: 96,
                    },
                }),
            });
            olLayer.set('name', name);
            this._singleWmsLayers.set(name, olLayer);
        }
        return olLayer;
    }

    /**
     * Add an external WMS layer to the candidates.
     * @param {string} url - WMS URL, or a `Title|wms|url|layer` line
     * @param {string} [layerName] - WMS layer name
     * @param {string} [title] - Displayed title
     * @returns {string|null} the candidate name, or null if invalid
     */
    addExternalWms(url, layerName, title) {
        url = (url || '').trim();
        const parts = url.split('|');
        if (parts.length >= 4 && parts[1].trim().toLowerCase() === 'wms') {
            [title, , url, layerName] = parts.map(p => p.trim());
        } else if (parts.length === 2) {
            [url, layerName] = parts.map(p => p.trim());
        }
        url = LayerCompare.cleanWmsUrl(url);
        layerName = (layerName || '').trim();
        if (!/^https?:\/\//.test(url) || !layerName) {
            return null;
        }
        const name = `layercompare-ext-${url}-${layerName}`;
        if (!this._externalLayers.has(name)) {
            const olLayer = new TileLayer({
                source: new TileWMS({
                    url,
                    params: { LAYERS: layerName, TILED: true },
                }),
            });
            olLayer.set('name', name);
            this._externalLayers.set(name, { title: title || layerName, olLayer });
        }
        return name;
    }

    /**
     * Remove the OGC request parameters from a WMS URL, e.g. a GetCapabilities URL.
     * @param {string} url - WMS URL
     * @returns {string} the service URL
     */
    static cleanWmsUrl(url) {
        try {
            const u = new URL(url);
            for (const key of [...u.searchParams.keys()]) {
                if (['service', 'request', 'version'].includes(key.toLowerCase())) {
                    u.searchParams.delete(key);
                }
            }
            return u.toString().replace(/\?$/, '');
        } catch {
            return url;
        }
    }

    /**
     * Read the layers of a WMS service from its capabilities.
     * @param {string} url - WMS URL
     * @returns {Promise<Array<{name: string, title: string}>>} the named layers
     */
    static async fetchWmsLayers(url) {
        const u = new URL(LayerCompare.cleanWmsUrl(url));
        u.searchParams.set('SERVICE', 'WMS');
        u.searchParams.set('REQUEST', 'GetCapabilities');
        const response = await fetch(u);
        if (!response.ok) {
            throw new Error(response.statusText);
        }
        const capabilities = new WMSCapabilities().read(await response.text());
        const layers = [];
        const walk = (layer) => {
            if (!layer) {
                return;
            }
            if (layer.Name) {
                layers.push({ name: layer.Name, title: layer.Title || layer.Name });
            }
            (layer.Layer || []).forEach(walk);
        };
        walk(capabilities?.Capability?.Layer);
        return layers;
    }

    /**
     * Start comparing the selected layers.
     */
    activate() {
        this.deactivate();
        const candidates = this.candidates;
        const find = name => name === LayerCompare.CURRENT_MAP
            ? null
            : candidates.find(c => c.name === name);
        const left = find(this._leftName);
        const right = find(this._rightName);
        // Unknown layer, or the current map on both sides
        if (left === undefined || right === undefined || (!left && !right)) {
            this._render();
            return;
        }
        const map = mainLizmap.map;
        const toolLayers = map.toolsGroup.getLayers();

        [[left, 'left'], [right, 'right']].forEach(([candidate, side]) => {
            // The side of the current map shows the map as it is
            if (!candidate) {
                return;
            }
            const original = candidate.olLayer;
            // Same layer class sharing the same source
            const clone = new original.constructor({
                source: original.getSource(),
                opacity: original.getOpacity(),
            });
            if (typeof original.getStyle === 'function' && typeof clone.setStyle === 'function') {
                clone.setStyle(original.getStyle());
            }
            clone.set('name', `layercompare-${side}`);
            clone.on('prerender', (e) => this._clip(e, side));
            clone.on('postrender', (e) => e.context?.restore?.());
            // Below the highlight layer and other tool layers
            toolLayers.insertAt(0, clone);
            this._compareLayers.push(clone);
        });

        this._createDivider();
        this._active = true;
        map.render();
        this._render();
    }

    /**
     * Stop comparing and remove the comparison layers.
     */
    deactivate() {
        const map = mainLizmap.map;
        if (map) {
            this._compareLayers.forEach(layer => map.toolsGroup.getLayers().remove(layer));
        }
        this._compareLayers = [];
        this._divider?.remove();
        this._divider = null;
        if (this._active) {
            this._active = false;
            this._render();
        }
    }

    /**
     * Clip the layer canvas on its side of the divider.
     * @param {RenderEvent} event - prerender event
     * @param {string} side - 'left' or 'right'
     */
    _clip(event, side) {
        const ctx = event.context;
        const size = mainLizmap.map.getSize();
        const x = size[0] * this._position / 100;
        const [x0, x1] = side === 'left' ? [0, x] : [x, size[0]];
        const tl = getRenderPixel(event, [x0, 0]);
        const tr = getRenderPixel(event, [x1, 0]);
        const bl = getRenderPixel(event, [x0, size[1]]);
        const br = getRenderPixel(event, [x1, size[1]]);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(tl[0], tl[1]);
        ctx.lineTo(bl[0], bl[1]);
        ctx.lineTo(br[0], br[1]);
        ctx.lineTo(tr[0], tr[1]);
        ctx.closePath();
        ctx.clip();
    }

    _createDivider() {
        const viewport = mainLizmap.map.getViewport();
        const divider = document.createElement('div');
        divider.className = 'lizmap-layercompare-divider';
        divider.setAttribute('role', 'separator');
        divider.title = lizDict['layercompare.divider'];
        divider.style.left = `${this._position}%`;
        divider.innerHTML = '<span class="lizmap-layercompare-handle">⇔</span>';

        const move = (e) => {
            const rect = viewport.getBoundingClientRect();
            this._position = Math.min(100, Math.max(0, (e.clientX - rect.left) / rect.width * 100));
            divider.style.left = `${this._position}%`;
            mainLizmap.map.render();
        };
        const stop = () => {
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', stop);
        };
        divider.addEventListener('pointerdown', (e) => {
            // Do not pan the map
            e.preventDefault();
            e.stopPropagation();
            document.addEventListener('pointermove', move);
            document.addEventListener('pointerup', stop);
        });
        viewport.appendChild(divider);
        this._divider = divider;
    }

    async _onLoadCapabilities() {
        const urlInput = this.querySelector('.layercompare-ext-url');
        const value = urlInput.value.trim();
        // Lines with a layer name are added directly
        if (value.includes('|')) {
            this._addExternal(this.addExternalWms(value));
            urlInput.value = '';
            return;
        }
        if (!/^https?:\/\//.test(value)) {
            lizMap.addMessage(lizDict['layercompare.external.invalid'], 'danger', true);
            return;
        }
        this._loading = true;
        this._render();
        try {
            this._wmsLayers = await LayerCompare.fetchWmsLayers(value);
            this._wmsUrl = LayerCompare.cleanWmsUrl(value);
            if (!this._wmsLayers.length) {
                lizMap.addMessage(lizDict['layercompare.external.nolayer'], 'warning', true);
            }
        } catch (error) {
            console.error(error);
            this._wmsLayers = [];
            lizMap.addMessage(lizDict['layercompare.external.error'], 'danger', true);
        }
        this._loading = false;
        this._render();
    }

    _onAddWmsLayer() {
        const select = this.querySelector('.layercompare-ext-layer');
        const layer = this._wmsLayers.find(l => l.name === select.value);
        if (layer) {
            this._addExternal(this.addExternalWms(this._wmsUrl, layer.name, layer.title));
        }
    }

    _addExternal(name) {
        if (!name) {
            lizMap.addMessage(lizDict['layercompare.external.invalid'], 'danger', true);
            return;
        }
        // External layers fill the left side, then the right side, alternately
        if (this._externalLayers.size % 2 === 1) {
            this._leftName = name;
        } else {
            this._rightName = name;
        }
        this._refreshComparison();
    }

    _onSelect(side, name) {
        if (side === 'left') {
            this._leftName = name;
        } else {
            this._rightName = name;
        }
        this._refreshComparison();
    }

    _refreshComparison() {
        if (this._active) {
            this.activate();
        } else {
            this._render();
        }
    }

    _render() {
        if (!mainLizmap.map) {
            return;
        }
        const candidates = this.candidates;
        const names = [LayerCompare.CURRENT_MAP, ...candidates.map(c => c.name)];
        // By default: a layer which is not in the map on the left, the current map on the right
        if (!names.includes(this._leftName)) {
            this._leftName = (candidates.find(c => c.group !== 'map') || candidates[0])?.name || '';
        }
        if (!names.includes(this._rightName)) {
            this._rightName = LayerCompare.CURRENT_MAP;
        }
        const groups = [
            ['map', lizDict['layercompare.group.map']],
            ['project', lizDict['layercompare.group.project']],
            ['base', lizDict['layercompare.group.base']],
            ['external', lizDict['layercompare.group.external']],
        ];
        const select = (side, value) => html`
            <select class="form-select form-select-sm layercompare-${side}"
                @change=${(e) => this._onSelect(side, e.target.value)}>
                <option value=${LayerCompare.CURRENT_MAP} ?selected=${value === LayerCompare.CURRENT_MAP}>
                    ${lizDict['layercompare.currentmap']}</option>
                ${groups.map(([group, label]) => {
                    const items = candidates.filter(c => c.group === group);
                    return items.length ? html`
                        <optgroup label=${label}>
                            ${items.map(c => html`
                                <option value=${c.name} ?selected=${c.name === value}>${c.title}</option>`)}
                        </optgroup>` : '';
                })}
            </select>`;
        const canCompare = this._leftName && this._rightName
            && !(this._leftName === LayerCompare.CURRENT_MAP && this._rightName === LayerCompare.CURRENT_MAP);

        render(html`
            <div class="menu-content">
                <label class="form-label">${lizDict['layercompare.left']}</label>
                ${select('left', this._leftName)}
                <label class="form-label">${lizDict['layercompare.right']}</label>
                ${select('right', this._rightName)}
                <button type="button" class="btn btn-sm ${this._active ? 'active' : ''} layercompare-toggle"
                    ?disabled=${!canCompare}
                    @click=${() => this._active ? this.deactivate() : this.activate()}>
                    ${this._active ? lizDict['layercompare.stop'] : lizDict['layercompare.start']}
                </button>
                <details class="layercompare-external">
                    <summary>${lizDict['layercompare.external.title']}</summary>
                    <div class="input-group input-group-sm">
                        <input type="text" class="form-control form-control-sm layercompare-ext-url"
                            placeholder="${lizDict['layercompare.external.url']}"
                            @keydown=${(e) => e.key === 'Enter' && this._onLoadCapabilities()}>
                        <button type="button" class="btn btn-sm layercompare-ext-load" ?disabled=${this._loading}
                            @click=${() => this._onLoadCapabilities()}>${lizDict['layercompare.external.load']}</button>
                    </div>
                    ${this._wmsLayers.length ? html`
                        <div class="input-group input-group-sm">
                            <select class="form-select form-select-sm layercompare-ext-layer">
                                ${this._wmsLayers.map(l => html`<option value=${l.name}>${l.title}</option>`)}
                            </select>
                            <button type="button" class="btn btn-sm layercompare-ext-add"
                                @click=${() => this._onAddWmsLayer()}>${lizDict['layercompare.external.add']}</button>
                        </div>` : ''}
                </details>
            </div>`, this);
    }
}
