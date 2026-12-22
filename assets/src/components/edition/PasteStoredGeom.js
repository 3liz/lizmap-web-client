/**
 * @module components/edition/PasteStoredGeom.js
 * @name PasteStoredGeom
 * @copyright 2023 3Liz
 * @author BOISTEAULT Nicolas
 * @license MPL-2.0
 */

import { mainLizmap, mainEventDispatcher } from '../../modules/Globals.js';
import { html, render } from 'lit-html';

/**
 * Web component used to paste a geometry from featureStorage.
 * This is the original paste functionality that allows pasting
 * geometries copied from other tools (drawing, selection, popups, etc.).
 * Currently hidden - to be completed in a future iteration.
 * @class
 * @name PasteStoredGeom
 * @augments HTMLElement
 */
export default class PasteStoredGeom extends HTMLElement {
    /**
     * The geometry types that can be pasted
     * @type {string[]}
     */
    static PASTABLE_TYPES = ['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon'];

    constructor() {
        super();
    }

    _paste(){
        if(!confirm(lizDict['edition.confirm.paste'])){
            return;
        }

        const storedData = mainLizmap?.featureStorage?.get();
        const features = storedData?.features;

        if(!features || features.length === 0){
            lizMap.addMessage(lizDict['edition.error.noGeometryToPaste'] || 'No geometry available to paste', 'error', true);
            return;
        }

        const geometry = features[0].getGeometry();
        if(!geometry || !PasteStoredGeom.PASTABLE_TYPES.includes(geometry.getType())){
            lizMap.addMessage(lizDict['edition.error.incompatibleGeometry'] || 'Incompatible geometry type', 'error', true);
            return;
        }

        // The geometry can be pasted while drawing or modifying
        const edition = mainLizmap.edition;
        if(edition.isDrawing || edition.isModifying){
            edition.setGeometry(geometry.clone());
        }

        // Visual feedback
        lizMap.addMessage(lizDict['edition.geom.pasted'] || 'Geometry pasted successfully', 'info', true);
    }

    connectedCallback() {
        this._template = () =>
            html`
        <button class='btn btn-sm' data-bs-toggle="tooltip" data-bs-title='${lizDict['edition.geom.paste'] || 'Paste the geometry'}' ?disabled=${!mainLizmap.featureStorage.hasFeatures()} @click=${() => this._paste()}>
            <svg>
                <use href="${lizUrls.svgSprite}#mActionEditPaste"/>
            </svg>
        </button>`;

        render(this._template(), this);

        // Add tooltip on buttons
        $('button', this).tooltip({
            placement: 'top'
        });

        mainEventDispatcher.addListener(
            () => {
                render(this._template(), this);
            }, 'featureStorage.set'
        );

        mainEventDispatcher.addListener(
            () => {
                render(this._template(), this);
            }, 'featureStorage.copy'
        );

        mainEventDispatcher.addListener(
            () => {
                render(this._template(), this);
            }, 'featureStorage.clear'
        );
    }

    disconnectedCallback() {}
}
