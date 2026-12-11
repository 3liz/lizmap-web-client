/**
 * @module modules/StartupPanels.js
 * @name StartupPanels
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { createEnum } from './utils/Enums.js';
import Docks from './Docks.js';
import { DockLocations, DocksState } from './state/Docks.js';
import { OptionsConfig } from './config/Options.js';
import EventDispatcher from '../utils/EventDispatcher.js';

/**
 * Enum for the project option giving the panel opened at startup, for each location.
 * @readonly
 * @enum {string}
 */
const STARTUP_OPTIONS = createEnum({
    [DockLocations.Dock]: 'startupDock',
    [DockLocations.MiniDock]: 'startupMiniDock',
    [DockLocations.RightDock]: 'startupRightDock',
    [DockLocations.BottomDock]: 'startupBottomDock',
    [DockLocations.Main]: 'startupMainDock',
});

/**
 * @class
 * @name StartupPanels
 * @classdesc
 * Open the panels configured in the project options to be opened at startup,
 * one per location: startupDock, startupMiniDock, startupRightDock, startupBottomDock
 * and startupMainDock (the panel displayed in place of the map).
 *
 * For each option:
 * - not set: default value of the option, the layers panel in the left panel (rendered by the server),
 *   and the locate panel in the mini panel, if available,
 * - empty string: the location stays closed,
 * - a panel ID (switcher, filter, dataviz, locate, print, atlas, attributeLayers...): this panel is opened,
 *   if it is available for the project and the user.
 *
 * On a mobile device, the options of the left, right and bottom panels are ignored:
 * these panels would cover the map. The mini panel and the panel displayed in place of the map
 * are opened, the latter being the main view of the project.
 *
 * The panels are opened as soon as the tools listening to their events are ready:
 * - the left, right, bottom and main panels when the interface is created,
 * - the mini panel when the interface is fully loaded, because its tools
 *   (print, draw, selection...) are initialized after the first map layers are loaded,
 * - a panel added later by JavaScript (atlas, project scripts) when it is added.
 *
 * The panels state is read and changed directly, except to open a panel:
 * the panels manager checks that its menu item is not hidden.
 */
export default class StartupPanels {

    /**
     * Create the instance opening the panels at startup
     * @param {DocksState} state - The panels state
     * @param {Docks} docks - The panels manager
     * @param {OptionsConfig} options - The project options
     * @param {EventDispatcher} eventDispatcher - The main event dispatcher
     * @param {object} lizmap3 - The old lizmap object, to check if the device is a mobile one
     */
    constructor(state, docks, options, eventDispatcher, lizmap3) {
        this._state = state;
        this._docks = docks;
        this._options = options;
        this._lizmap3 = lizmap3;

        /**
         * Panels configured at startup but not available yet, by location
         * @type {Map<string, string>}
         */
        this._pending = new Map();

        // The tools of the left, right, bottom and main panels listen to their events
        // once the interface is created
        eventDispatcher.addListener(
            () => {
                const locations = [
                    DockLocations.Dock, DockLocations.RightDock, DockLocations.BottomDock, DockLocations.Main,
                ];
                for (const location of locations) {
                    this._applyAt(location);
                }
            },
            'lizmap.ol2.uicreated'
        );

        // The tools of the mini panel are initialized after the first map layers are loaded,
        // when the interface is fully loaded
        eventDispatcher.addListener(
            () => {
                this._applyAt(DockLocations.MiniDock);
                this._openPending();
            },
            'lizmap.uicreated'
        );

        // Some panels are added later by JavaScript, like the atlas
        this._state.addListener(
            event => this._onDockAdded(event),
            'dock.added'
        );
    }

    /**
     * Get the panel configured to be opened at startup at a location.
     *
     * On a mobile device, the options of the left, right and bottom panels are ignored.
     * The mini panel and the panel displayed in place of the map are opened.
     * Tools opening their panel at startup with their own option (the atlas)
     * must not do it when a panel is configured at this location.
     * @param {string} location - The location, one of DockLocations
     * @returns {string|null} The panel ID, an empty string if the location stays closed,
     * or null if nothing is configured (default behaviour)
     */
    getStartupPanel(location) {
        // The left, right and bottom panels would cover the map of a mobile device.
        // The panel displayed in place of the map is the main view of the project.
        const alwaysApplied = [DockLocations.MiniDock, DockLocations.Main];
        if (!alwaysApplied.includes(location) && this._lizmap3.checkMobile()) {
            return null;
        }
        const value = this._options[STARTUP_OPTIONS[location]];
        return typeof value === 'string' ? value : null;
    }

    /**
     * Open or close the panel at a location, as configured.
     * @param {string} location - The location, one of DockLocations
     */
    _applyAt(location) {
        const panelId = this.getStartupPanel(location);

        // Nothing to do: nothing configured, or layers panel already opened or closed by the server
        if (panelId === null || (location === DockLocations.Dock && panelId === 'switcher')) {
            return;
        }

        // Keep the location closed
        if (panelId === '') {
            this._state.closeLocation(location);
            return;
        }

        // Open the panel, or wait for it if it is not added yet
        if (!this._open(location, panelId)) {
            this._pending.set(location, panelId);
        }
    }

    /**
     * Open a panel at a location.
     *
     * A warning is displayed in the console if the panel is at another location.
     * A panel which is not available for this project or user stays closed, without warning:
     * for instance the locate panel without any layer to locate, or the edition panel for an anonymous user.
     * @param {string} location - The location, one of DockLocations
     * @param {string} panelId - The panel ID
     * @returns {boolean} False if the panel does not exist yet, true otherwise
     */
    _open(location, panelId) {
        if (!this._state.has(panelId)) {
            return false;
        }

        // The panel is at another location: error in the project options
        if (this._state.getLocation(panelId) !== location) {
            console.warn(`The panel "${panelId}" cannot be opened at startup in the location "${location}".`);
            return true;
        }

        // Open the panel, if it is available
        this._docks.open(panelId);
        return true;
    }

    /**
     * Open the panels which were not available yet, if they are now.
     */
    _openPending() {
        for (const [location, panelId] of this._pending) {
            if (this._open(location, panelId)) {
                this._pending.delete(location);
            }
        }
    }

    /**
     * Open a panel configured at startup when it is added by JavaScript.
     * @param {object} event - The dock.added event of the panels state
     * @param {string} event.id - The ID of the added panel
     */
    _onDockAdded(event) {
        for (const [location, panelId] of this._pending) {
            if (panelId !== event.id) {
                continue;
            }
            this._pending.delete(location);

            // Open the panel after the code adding it: this code registers the listeners
            // of the panel events after adding it, like the atlas adapting the panel size.
            // Unless the user has already opened another panel at this location.
            queueMicrotask(() => {
                if (this._state.getOpened(location) === null) {
                    this._open(location, panelId);
                }
            });
        }
    }
}
