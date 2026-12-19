/**
 * @module components/ExternalWms.js
 * @name ExternalWms
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { mainLizmap } from '../modules/Globals.js';
import ExternalWmsModule from '../modules/ExternalWms.js';
import { html, render } from 'lit-html';

/**
 * @class
 * @name ExternalWms
 * @augments HTMLElement
 */
export default class ExternalWms extends HTMLElement {

    constructor() {
        super();
        this._wms = new ExternalWmsModule();
        this._open = false;
        this._loading = false;
        this._manualMode = false;
        this._hasResult = false;
        this._url = '';
        this._manualLayer = '';
        this._selectedLayer = '';
        this._zoomToLayer = false;
        this._message = null;
        this._messageType = 'info';
        this._treeData = null;
        this._drawerEl = null;
    }

    connectedCallback() {
        this._patchNativeLookups();
        this._bindNativeZoomHook();
        this._renderAll();
    }

    /**
     * Allow native switcher-layers-actions.js to resolve external ol-layer items
     */
    _patchNativeLookups() {
        const initLayers = mainLizmap.initialConfig?.layers;
        if (initLayers) {
            const cfgProto = Object.getPrototypeOf(initLayers);
            if (!cfgProto._origGetLayerCfg) {
                cfgProto._origGetLayerCfg = cfgProto.getLayerConfigByLayerName;
                cfgProto.getLayerConfigByLayerName = function (name) {
                    try {
                        return cfgProto._origGetLayerCfg.call(this, name);
                    } catch {
                        return window.lizMap.config.layers[name];
                    }
                };
            }
        }

        const collection = mainLizmap.state?.layersAndGroupsCollection;
        if (collection) {
            const colProto = Object.getPrototypeOf(collection);
            if (!colProto._origGetLayerOrGroup) {
                colProto._origGetLayerOrGroup = colProto.getLayerOrGroupByName;
                colProto.getLayerOrGroupByName = function (name) {
                    try {
                        return colProto._origGetLayerOrGroup.call(this, name);
                    } catch (e) {
                        for (const grp of mainLizmap.state.rootMapGroup.children) {
                            if (grp.type === 'ext-group') {
                                const found = grp.children.find(c => c.name === name);
                                if (found) {
                                    return found;
                                }
                            }
                        }
                        throw e;
                    }
                };
            }
        }
    }

    /**
     * Use OpenLayers 10 view.fit directly when clicking zoom in #sub-dock for external layers
     */
    _bindNativeZoomHook() {
        const contentEl = document.getElementById('content');
        if (!contentEl || contentEl.dataset.extWmsZoomBound) {
            return;
        }
        contentEl.dataset.extWmsZoomBound = 'true';
        contentEl.addEventListener('click', (e) => {
            const zoomBtn = e.target.closest('button.layerActionZoom');
            if (!zoomBtn) {
                return;
            }
            const title = zoomBtn.value;
            if (!this._wms.addedLayers.some(x => x.title === title)) {
                return;
            }
            e.preventDefault();
            e.stopImmediatePropagation();

            const cfg = window.lizMap.config.layers[title];
            if (cfg?.extent && cfg?.crs) {
                this._wms.fitToExtent(cfg.extent, cfg.crs);
            }
        }, true);
    }

    _toggleDrawer() {
        this._open = !this._open;
        this._renderAll();
        if (this._open && this._drawerEl) {
            this._drawerEl.querySelector('.ext-wms-url-input')?.focus();
        }
    }

    async _onReadCapabilities() {
        const url = this._url.trim();
        if (!url) {
            this._message = lizDict['externalWms.msg.emptyUrl'];
            this._messageType = 'warning';
            this._renderAll();
            return;
        }

        try {
            new URL(url);
        } catch {
            this._message = lizDict['externalWms.msg.invalidUrl'];
            this._messageType = 'error';
            this._renderAll();
            return;
        }

        this._loading = true;
        this._message = lizDict['externalWms.msg.loading'];
        this._messageType = 'info';
        this._renderAll();

        try {
            const treeData = await this._wms.fetchCapabilities(url);
            this._treeData = treeData;
            this._manualMode = false;
            this._hasResult = true;
            this._message = null;
            this._selectedLayer = this._wms.serviceTitle;
        } catch (err) {
            this._treeData = null;
            this._manualMode = true;
            this._hasResult = true;
            this._message = err.message || lizDict['externalWms.msg.corsOrNetworkError'];
            this._messageType = 'warning';
        } finally {
            this._loading = false;
            this._renderAll();
            if (!this._manualMode && this._drawerEl) {
                const sel = this._drawerEl.querySelector('.ext-wms-select');
                if (sel && sel.options.length > 0) {
                    this._selectedLayer = sel.value;
                }
            }
        }
    }

    _onAddLayer() {
        const layerId = this._manualMode ? this._manualLayer.trim() : this._selectedLayer;
        const url = this._url.trim();

        if (!url) {
            this._message = lizDict['externalWms.msg.emptyUrl'];
            this._messageType = 'warning';
            this._renderAll();
            return;
        }
        if (!layerId) {
            this._message = lizDict['externalWms.msg.noLayers'];
            this._messageType = 'warning';
            this._renderAll();
            return;
        }

        this._wms.addLayer(url, layerId, this._manualMode, this._zoomToLayer);
        this._message = null;
        this._renderAll();
    }

    _onRemoveAllLayers() {
        this._wms.removeAllLayers();
        this._renderAll();
    }

    _renderSelectOptions() {
        if (!this._treeData) {
            return '';
        }

        const items = [];
        const srvTitle = this._wms.serviceTitle;

        if (srvTitle && srvTitle !== 'External WMS') {
            items.push(html`<option value="${srvTitle}" style="color:#000000;">&#127760;&#65038; ${srvTitle}</option>`);
            items.push(html`<option disabled style="color:#ccc;">────────────────────</option>`);
        }

        const makeOption = (node) => {
            if (node.isGroup) {
                return html`<option value="${node.name}" style="color:#000000;">&#127760;&#65038; ${node.title}</option>`;
            }
            return html`<option value="${node.name}" style="color:#333333;">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&#9638; ${node.title}</option>`;
        };

        const collectGroupItems = (node, depth, bucket) => {
            const sorted = Array.from(node.children).sort((a, b) =>
                a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
            );
            sorted.forEach(child => {
                if (child.selectable) {
                    bucket.push(makeOption(child));
                }
                if (child.isGroup) {
                    collectGroupItems(child, depth + 1, bucket);
                }
            });
        };

        const rootSorted = Array.from(this._treeData.children).sort((a, b) =>
            a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
        );

        rootSorted.forEach(child => {
            if (child.isGroup) {
                const groupBucket = [];
                if (child.selectable) {
                    groupBucket.push(makeOption(child));
                }
                collectGroupItems(child, 1, groupBucket);
                items.push(html`<optgroup label="${child.title}" style="font-weight:bold;color:#333;">${groupBucket}</optgroup>`);
            } else if (child.selectable) {
                items.push(makeOption(child));
            }
        });

        return items;
    }

    _renderAll() {
        const btnTemplate = html`
            <button
                type="button"
                class="btn btn-sm ${this._open ? 'active' : ''}"
                title="${lizDict['externalWms.btn.title']}"
                @click=${() => this._toggleDrawer()}
            >
                <i class="icon-plus icon-white"></i> WMS
            </button>
        `;
        render(btnTemplate, this);

        const tree = document.querySelector('lizmap-treeview');
        if (!tree || !tree.parentNode) {
            return;
        }

        if (!this._drawerEl) {
            this._drawerEl = document.createElement('div');
            this._drawerEl.className = 'lizmap-external-wms-drawer';
            tree.parentNode.insertBefore(this._drawerEl, tree);
        }

        const msgStyles = {
            error: 'background:#f2dede;color:#b94a48;border:1px solid #eed3d7;',
            warning: 'background:#fcf8e3;color:#c09853;border:1px solid #fbeed5;',
            info: 'background:#d9edf7;color:#3a87ad;border:1px solid #bce8f1;'
        };

        const drawerTemplate = this._open
            ? html`
                <div style="padding:6px;background:#f5f5f5;border-bottom:1px solid #ddd;font-size:11px;color:#333;">
                    <div style="display:flex;gap:3px;margin-bottom:4px;">
                        <input
                            type="text"
                            class="ext-wms-url-input"
                            .value=${this._url}
                            @input=${(e) => { this._url = e.target.value; }}
                            @keydown=${(e) => { if (e.key === 'Enter') { this._onReadCapabilities(); } }}
                            placeholder="${lizDict['externalWms.input.url.placeholder']}"
                            style="flex:1;margin:0;height:24px;font-size:11px;"
                        >
                        <button
                            type="button"
                            class="btn btn-sm"
                            ?disabled=${this._loading}
                            title="${lizDict['externalWms.btn.read.title']}"
                            @click=${() => this._onReadCapabilities()}
                        >
                            <i class="icon-search"></i>
                        </button>
                    </div>
                    ${this._message
                        ? html`<div style="margin-bottom:4px;padding:4px 6px;border-radius:3px;font-size:11px;line-height:1.3;${msgStyles[this._messageType] || msgStyles.info}">${this._message}</div>`
                        : ''
                    }
                    ${this._hasResult && this._manualMode
                        ? html`
                            <input
                                type="text"
                                .value=${this._manualLayer}
                                @input=${(e) => { this._manualLayer = e.target.value; }}
                                placeholder="${lizDict['externalWms.input.manual.placeholder']}"
                                style="width:100%;box-sizing:border-box;margin-bottom:4px;height:24px;font-size:11px;"
                            >`
                        : ''
                    }
                    ${this._hasResult && !this._manualMode
                        ? html`
                            <select
                                class="ext-wms-select"
                                @change=${(e) => { this._selectedLayer = e.target.value; }}
                                style="width:100%;margin-bottom:4px;height:26px;font-size:11px;"
                            >
                                ${this._renderSelectOptions()}
                            </select>`
                        : ''
                    }
                    ${this._hasResult
                        ? html`
                            <div style="display:flex;justify-content:space-between;align-items:center;">
                                <label style="margin:0;font-size:11px;display:flex;align-items:center;gap:4px;cursor:pointer;">
                                    <input
                                        type="checkbox"
                                        .checked=${this._zoomToLayer}
                                        @change=${(e) => { this._zoomToLayer = e.target.checked; }}
                                        style="margin:0;"
                                    >
                                    ${lizDict['externalWms.checkbox.zoom']}
                                </label>
                                <div style="display:flex;gap:4px;">
                                    ${this._wms.hasLayers
                                        ? html`
                                            <button
                                                type="button"
                                                class="btn btn-sm"
                                                title="${lizDict['externalWms.btn.removeAll.title']}"
                                                style="border:none;background-color:rgba(0,136,204,0.15);"
                                                @click=${() => this._onRemoveAllLayers()}
                                            >
                                                <i class="icon-trash"></i>
                                            </button>`
                                        : ''
                                    }
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-primary"
                                        @click=${() => this._onAddLayer()}
                                    >
                                        ${lizDict['externalWms.btn.add']}
                                    </button>
                                </div>
                            </div>`
                        : ''
                    }
                </div>`
            : '';

        render(drawerTemplate, this._drawerEl);
    }
}

