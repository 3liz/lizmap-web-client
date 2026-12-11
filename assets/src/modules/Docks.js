/**
 * @module modules/Docks.js
 * @name Docks
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { createEnum } from './utils/Enums.js';
import { DockLocations } from './state/Docks.js';

/**
 * @import { DocksState } from './state/Docks.js'
 */

/**
 * Enum for the selector of the panel contents, for each location.
 * @readonly
 * @enum {string}
 */
const CONTENT_SELECTORS = createEnum({
    [DockLocations.Dock]: '#dock-content > div',
    [DockLocations.MiniDock]: '#mini-dock-content > div',
    [DockLocations.RightDock]: '#right-dock-content > div',
    [DockLocations.BottomDock]: '#bottom-dock-content > div',
    [DockLocations.Main]: '#main-dock-content > div',
});

/**
 * Enum for the prefix of the legacy events triggered when a panel is opened or closed, for each location:
 * dockopened, minidockclosed, rightdockopened, bottomdockclosed...
 * The panels displayed in place of the map (main) trigger no legacy event:
 * the tools listen to the events of the panels state.
 * @readonly
 * @enum {string}
 */
const EVENT_PREFIXES = createEnum({
    [DockLocations.Dock]: 'dock',
    [DockLocations.MiniDock]: 'minidock',
    [DockLocations.RightDock]: 'rightdock',
    [DockLocations.BottomDock]: 'bottomdock',
    [DockLocations.Main]: undefined,
});

/**
 * @class
 * @name Docks
 * @classdesc
 * Open and close the panels of the user interface (docks), like the menu does.
 *
 * Each panel has an ID (switcher, metadata, filter, dataviz, locate, print...)
 * and a location: the left panel, the mini panel, the right panel, the bottom panel,
 * or in place of the map (main): the map is hidden while this panel is opened.
 * Only one panel can be opened at each location.
 *
 * The panels and the opened ones are stored in the panels state, `lizMap.mainLizmap.state.docks`,
 * which dispatches the dock.added, dock.opened and dock.closed events.
 * This module is the representation of this state, in the menu and the panels:
 * - it adds the panels of the menu to the state,
 * - it checks that their menu item is not hidden before opening them,
 * - it updates the menu and the panels when the state changes.
 *
 * It also triggers the legacy events listened by the tools:
 * dockopened, dockclosed, minidockopened, minidockclosed, rightdockopened,
 * rightdockclosed, bottomdockopened and bottomdockclosed, with the panel ID.
 * The panels displayed in place of the map trigger no legacy event.
 *
 * It is available as `lizMap.mainLizmap.docks`, for instance in the JavaScript scripts of a project:
 * `lizMap.mainLizmap.docks.open('filter')`.
 */
export default class Docks {

    /**
     * Create the instance managing the panels
     * @param {DocksState} state   - The panels state
     * @param {object}     lizmap3 - The old lizmap object, to trigger the legacy events
     */
    constructor(state, lizmap3) {
        this._state = state;
        this._lizmap3 = lizmap3;

        // Add the panels of the menu to the state, with the panels rendered opened by the server,
        // before listening to its events: the user interface is already up to date
        for (const link of document.querySelectorAll('#mapmenu li > a[data-dockid]')) {
            const dockId = link.dataset.dockid;
            if (this._addFromMenu(dockId) && link.parentElement.classList.contains('active')) {
                this._state.open(dockId);
            }
        }

        // The close button of the panels displayed in place of the map
        document.getElementById('main-dock-close')?.addEventListener(
            'click',
            () => this.closeLocation(DockLocations.Main)
        );

        // Update the user interface when the state changes
        this._state.addListener(event => this._onDockClosed(event), 'dock.closed');
        this._state.addListener(event => this._onDockOpened(event), 'dock.opened');
    }

    /**
     * Get the menu item of a panel.
     * @param {string} dockId - The panel ID
     * @returns {HTMLElement|null} The menu item (li element), or null if the panel does not exist
     */
    getMenuItem(dockId) {
        if (!dockId) {
            return null;
        }
        // Compare the panel IDs instead of building a selector with the ID,
        // which can contain characters to escape
        const link = Array.from(document.querySelectorAll('#mapmenu li > a[data-dockid]'))
            .find(element => element.dataset.dockid === dockId);
        return link ? link.parentElement : null;
    }

    /**
     * Get the location of a panel.
     * @param {string} dockId - The panel ID
     * @returns {string|null} The location, one of DockLocations, or null if the panel does not exist
     */
    getLocation(dockId) {
        if (!this._state.has(dockId) && !this._addFromMenu(dockId)) {
            return null;
        }
        return this._state.getLocation(dockId);
    }

    /**
     * Check if a panel can be opened: it exists, and its menu item is not hidden.
     *
     * Some tools hide their menu item when they are not configured, like the form filter.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel can be opened
     */
    isAvailable(dockId) {
        const menuItem = this.getMenuItem(dockId);
        return menuItem !== null
            && !menuItem.classList.contains('hide')
            && this.getLocation(dockId) !== null;
    }

    /**
     * Check if a panel is opened.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel is opened
     */
    isOpen(dockId) {
        return this._state.isOpen(dockId);
    }

    /**
     * Get the panel opened at a location.
     * @param {string} location - The location, one of DockLocations
     * @returns {string|null} The ID of the opened panel, or null if the location is closed
     */
    getOpenedDock(location) {
        return this._state.getOpened(location);
    }

    /**
     * Open a panel, and close the panel opened at the same location, if any.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel is opened, false if it is not available
     */
    open(dockId) {
        if (this.isOpen(dockId)) {
            return true;
        }
        if (!this.isAvailable(dockId)) {
            return false;
        }
        return this.toggle(dockId);
    }

    /**
     * Close a panel.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel has been closed, false if it was not opened
     */
    close(dockId) {
        return this._state.close(dockId);
    }

    /**
     * Close the panel opened at a location, if any.
     * @param {string} location - The location, one of DockLocations
     * @returns {boolean} True if a panel has been closed
     */
    closeLocation(location) {
        return this._state.closeLocation(location);
    }

    /**
     * Open a closed panel, or close an opened panel, like a click on its menu item.
     *
     * When a panel is opened, the panel opened at the same location is closed first.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel is now opened, false if it is now closed or does not exist
     */
    toggle(dockId) {
        if (this.close(dockId)) {
            return false;
        }
        if (this.getLocation(dockId) === null) {
            return false;
        }
        this._state.open(dockId);
        return true;
    }

    /**
     * Add a panel of the menu to the state.
     *
     * The panels of the menu are added when this instance is created, and by lizMap.addDock.
     * The panels added to the menu by other scripts are added when they are used.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel is in the state, false if it is not in the menu
     */
    _addFromMenu(dockId) {
        const menuItem = this.getMenuItem(dockId);
        if (!menuItem) {
            return false;
        }
        // The location is given by the class of the menu item: nav-dock, nav-minidock...
        const location = Object.values(DockLocations).find(
            value => menuItem.classList.contains(`nav-${value}`)
        );
        if (location === undefined) {
            return false;
        }
        this._state.add(dockId, location);
        return true;
    }

    /**
     * Update the user interface when a panel is closed:
     * deactivate its menu item, hide its content and trigger the legacy event.
     * @param {object} event          - The dock.closed event of the panels state
     * @param {string} event.id       - The panel ID
     * @param {string} event.location - The panel location
     */
    _onDockClosed(event) {
        this.getMenuItem(event.id)?.classList.remove('active');
        document.getElementById(event.id)?.classList.add('hide');
        this._triggerLegacyEvent(event.location, 'closed', event.id);
    }

    /**
     * Trigger the legacy event of a panel opened or closed, like minidockopened,
     * except for the panels displayed in place of the map.
     * @param {string} location - The panel location, one of DockLocations
     * @param {string} action   - opened or closed
     * @param {string} dockId   - The panel ID
     */
    _triggerLegacyEvent(location, action, dockId) {
        const eventPrefix = EVENT_PREFIXES[location];
        if (eventPrefix === undefined) {
            return;
        }
        this._lizmap3.events.triggerEvent(eventPrefix + action, { 'id': dockId });
    }

    /**
     * Update the user interface when a panel is opened:
     * activate its menu item, show its content only and trigger the legacy event.
     * @param {object} event          - The dock.opened event of the panels state
     * @param {string} event.id       - The panel ID
     * @param {string} event.location - The panel location
     */
    _onDockOpened(event) {
        const location = event.location;

        // Hide the contents of the panels at this location
        document.querySelectorAll(CONTENT_SELECTORS[location]).forEach(element => element.classList.add('hide'));

        // Deactivate the menu items activated without the state at this location,
        // by scripts changing the menu items themselves
        document.querySelectorAll(`#mapmenu .nav-${location}.active > a[data-dockid]`).forEach(link => {
            if (link.dataset.dockid === event.id) {
                return;
            }
            link.parentElement.classList.remove('active');
            this._triggerLegacyEvent(location, 'closed', link.dataset.dockid);
        });

        // Activate the menu item and show the panel content
        this.getMenuItem(event.id)?.classList.add('active');
        document.getElementById(event.id)?.classList.remove('hide');
        this._triggerLegacyEvent(location, 'opened', event.id);
    }
}
