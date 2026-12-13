/**
 * @module components/NavBar.js
 * @name NavBar
 * @copyright 2023 3Liz
 * @author BOISTEAULT Nicolas
 * @license MPL-2.0
 */

import { mainLizmap, mainEventDispatcher } from '../modules/Globals.js';
import { html, render } from 'lit-html';

import { ZoomSlider } from 'ol/control.js';
import PinchRotate from 'ol/interaction/PinchRotate.js';
import DragRotate from 'ol/interaction/DragRotate.js';

/**
 * @class
 * @name NavBar
 * @augments HTMLElement
 */
export default class NavBar extends HTMLElement {
    constructor() {
        super();
    }

    connectedCallback() {
        const view = mainLizmap.map.getView();
        let rotation = view.getRotation();
        let shown = rotation !== 0; // needle shows up on first rotation, then stays for the session
        let locked = false;
        let longPress = false;
        let pressTimer;

        // Long-press action: lock rotation (disable rotate gestures) and snap to north.
        const toggleLock = () => {
            locked = !locked;
            mainLizmap.map.getInteractions().forEach(i => {
                if (i instanceof PinchRotate || i instanceof DragRotate) i.setActive(!locked);
            });
            if (locked) view.setRotation(0);
            // Short toast telling the user how to release the lock
            mainLizmap.lizmap3.addMessage(lizDict[locked ? 'navbar.rotatenorth.locked' : 'navbar.rotatenorth.unlocked'], 'info', true, 5000);
            draw();
        };

        // Display
        const mainTemplate = () => html`
            <button class="btn pan ${mainLizmap.map.isDragZoomActive ? '' : 'active'}" title="${lizDict['navbar.pan.hover']}" @click=${ () => mainLizmap.map.deactivateDragZoom()}></button>
            <button class="btn zoom ${mainLizmap.map.isDragZoomActive ? 'active' : ''}" title="${lizDict['navbar.zoom.hover']}" @click=${ () => mainLizmap.map.activateDragZoom()}></button>
            <button class="btn zoom-extent" title="${lizDict['navbar.zoomextent.hover']}" @click=${ () => mainLizmap.state.map.zoomToInitialExtent()}></button>
            <button class="btn zoom-in" title="${lizDict['navbar.zoomin.hover']}" ?disabled=${mainLizmap.state.map.zoom === mainLizmap.state.map.maxZoom} @click=${ () => mainLizmap.state.map.zoomIn()}></button>
            <div class="slider" title="${lizDict['navbar.slider.hover']}"></div>
            <button class="btn zoom-out" title="${lizDict['navbar.zoomout.hover']}" ?disabled=${mainLizmap.state.map.zoom === mainLizmap.state.map.minZoom} @click=${ () => mainLizmap.state.map.zoomOut()}></button>
            ${shown ? html`
            <button class="btn rotate-north ${locked ? 'locked' : ''}" title="${lizDict['navbar.rotatenorth.hover']}"
                @pointerdown=${ () => { longPress = false; pressTimer = setTimeout(() => { longPress = true; toggleLock(); }, 500); }}
                @pointerup=${ () => { clearTimeout(pressTimer); if (!longPress) view.animate({ rotation: 0, duration: 250 }); }}
                @pointerleave=${ () => clearTimeout(pressTimer)}>
                <svg viewBox="0 0 24 24">
                    <g transform="rotate(${rotation * 180 / Math.PI} 12 12)">
                        <polygon points="12,2 16.5,12 7.5,12" fill="#fff"></polygon>
                        <polygon points="12,22 16.5,12 7.5,12" fill="#fff" opacity=".45"></polygon>
                    </g>
                </svg>
            </button>` : ''}
        `;

        const draw = () => render(mainTemplate(), this);
        draw();

        const zoomslider = new ZoomSlider({
            target: document.querySelector('lizmap-navbar .slider')
        });
        mainLizmap.map.addControl(zoomslider);

        // Needle tracks north live; once rotated it stays visible for the session.
        view.on('change:rotation', () => {
            rotation = view.getRotation();
            if (rotation !== 0) shown = true;
            draw();
        });

        mainLizmap.state.map.addListener(
            evt => {
                if (evt.hasOwnProperty('zoom')) {
                    draw();
                }
            },
            ['map.state.changed']
        );

        mainEventDispatcher.addListener(
            () => {
                draw();
            },
            [
                'dragZoom.activated',
                'dragZoom.deactivated'
            ]
        );
    }

    disconnectedCallback() {
    }
}
