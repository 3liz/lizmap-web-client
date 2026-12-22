/**
 * @module components/edition/ReverseGeom.js
 * @name ReverseGeom
 * @copyright 2023 3Liz
 * @author BOISTEAULT Nicolas
 * @license MPL-2.0
 */

import { mainLizmap } from '../../modules/Globals.js';

/**
 * Web component used to reverse vertices order for a modified feature
 * @class
 * @name reverseGeom
 * @augments HTMLElement
 */
export default class reverseGeom extends HTMLElement {
    constructor() {
        super();

        this.insertAdjacentHTML('afterbegin',
            `<svg>
                <use href="${lizUrls.svgSprite}#mActionReverseLine"/>
            </svg>`);
    }

    _reverse(){
        const edition = mainLizmap.edition;
        const geometry = edition.geometry;
        if (!geometry || edition.isDrawing) {
            return;
        }

        const coordinates = geometry.getCoordinates();
        let reversedCoordinates;
        switch (geometry.getType()) {
            case 'LineString':
                reversedCoordinates = coordinates.reverse();
                break;
            case 'MultiLineString':
                reversedCoordinates = coordinates.reverse().map(line => line.reverse());
                break;
            case 'Polygon':
                reversedCoordinates = coordinates.map(ring => ring.reverse());
                break;
            case 'MultiPolygon':
                reversedCoordinates = coordinates.map(polygon => polygon.map(ring => ring.reverse()));
                break;
            default:
                return;
        }
        geometry.setCoordinates(reversedCoordinates);
        edition.setGeometry(geometry);

        // Tell user reverse is done
        lizMap.addMessage(lizDict['edition.revertgeom.success'], 'success', true).attr('id', 'lizmap-edition-message');
    }

    connectedCallback() {
        this.addEventListener('click', this._reverse);
    }

    disconnectedCallback() {
        this.removeEventListener('click', this._reverse);
    }
}
