/**
 * @module state/Docks.js
 * @name DocksState
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { createEnum } from './../utils/Enums.js';
import EventDispatcher from './../../utils/EventDispatcher.js';

/**
 * @import { EventDispatched } from './../../utils/EventDispatcher.js'
 */

/**
 * Enum for the locations of the panels in the user interface.
 *
 * The value is the suffix of the class of the menu items (nav-dock, nav-minidock...),
 * and the type given to lizMap.addDock.
 * @readonly
 * @enum {string}
 */
export const DockLocations = createEnum({
    'Dock': 'dock', /** The left panel */
    'MiniDock': 'minidock', /** The small panel over the map */
    'RightDock': 'right-dock', /** The right panel */
    'BottomDock': 'bottomdock', /** The bottom panel */
    'Main': 'main', /** The panel displayed in place of the map */
});

/**
 * Panel added
 * @event DockAdded
 * @type {EventDispatched}
 * @property {string} type     - dock.added
 * @property {string} id       - the panel ID
 * @property {string} location - the panel location, one of DockLocations
 */

/**
 * Panel opened
 * @event DockOpened
 * @type {EventDispatched}
 * @property {string} type     - dock.opened
 * @property {string} id       - the panel ID
 * @property {string} location - the panel location, one of DockLocations
 */

/**
 * Panel closed
 * @event DockClosed
 * @type {EventDispatched}
 * @property {string} type     - dock.closed
 * @property {string} id       - the panel ID
 * @property {string} location - the panel location, one of DockLocations
 */

/**
 * Class representing the state of the panels of the user interface (docks):
 * the panels, their location, and the panel opened at each location.
 *
 * Each panel has an ID (switcher, metadata, filter, dataviz, locate, print...)
 * and a location: the left panel, the mini panel, the right panel, the bottom panel,
 * or in place of the map (main).
 * Only one panel can be opened at each location: opening a panel closes
 * the panel opened at the same location first.
 * @class
 * @augments EventDispatcher
 */
export class DocksState extends EventDispatcher {

    /**
     * Create the state of the panels, without any panel
     */
    constructor() {
        super();

        /**
         * The location of each panel, by panel ID
         * @type {Map<string, string>}
         */
        this._locations = new Map();

        /**
         * The ID of the panel opened at each location, or null if the location is closed
         * @type {Map<string, string|null>}
         */
        this._opened = new Map(Object.values(DockLocations).map(location => [location, null]));
    }

    /**
     * The panel IDs
     * @type {string[]}
     */
    get dockIds() {
        return [...this._locations.keys()];
    }

    /**
     * Check if a panel has been added.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel exists
     */
    has(dockId) {
        return this._locations.has(dockId);
    }

    /**
     * Get the location of a panel.
     * @param {string} dockId - The panel ID
     * @returns {string} The location, one of DockLocations
     * @throws {RangeError} If the panel is unknown
     */
    getLocation(dockId) {
        const location = this._locations.get(dockId);
        if (location === undefined) {
            throw new RangeError('The panel `'+dockId+'` is unknown!');
        }
        return location;
    }

    /**
     * Get the panel opened at a location.
     * @param {string} location - The location, one of DockLocations
     * @returns {string|null} The ID of the opened panel, or null if the location is closed
     * @throws {TypeError} If the location is unknown
     */
    getOpened(location) {
        this._checkLocation(location);
        return this._opened.get(location);
    }

    /**
     * Check if a panel is opened.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel is opened, false if it is closed or unknown
     */
    isOpen(dockId) {
        return this.has(dockId) && this._opened.get(this._locations.get(dockId)) === dockId;
    }

    /**
     * Add a panel at a location, closed.
     *
     * A panel added again at another location is closed and moved.
     * @param {string} dockId   - The panel ID
     * @param {string} location - The location of the panel, one of DockLocations
     * @returns {boolean} True if the panel has been added, false if it was already at this location
     * @throws {TypeError} If the panel ID is empty or the location is unknown
     * @fires DockAdded
     */
    add(dockId, location) {
        this._checkLocation(location);
        if (typeof dockId !== 'string' || dockId === '') {
            throw new TypeError('The panel ID must be a non empty string!');
        }

        // No changes
        if (this._locations.get(dockId) === location) {
            return false;
        }

        // Close the panel if it is moved to another location
        this.close(dockId);

        // Add the panel
        this._locations.set(dockId, location);
        this.dispatch({
            type: 'dock.added',
            id: dockId,
            location: location,
        });
        return true;
    }

    /**
     * Open a panel, and close the panel opened at its location, if any.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel has been opened, false if it was already opened
     * @throws {RangeError} If the panel is unknown
     * @fires DockClosed
     * @fires DockOpened
     */
    open(dockId) {
        const location = this.getLocation(dockId);

        // No changes
        if (this._opened.get(location) === dockId) {
            return false;
        }

        // Close the panel opened at this location, and the next ones
        // if the listeners of the dock.closed event open other panels at this location
        let closed = this.closeLocation(location);
        while (closed) {
            closed = this.closeLocation(location);
        }

        // Open the panel
        this._opened.set(location, dockId);
        this.dispatch({
            type: 'dock.opened',
            id: dockId,
            location: location,
        });
        return true;
    }

    /**
     * Close a panel.
     * @param {string} dockId - The panel ID
     * @returns {boolean} True if the panel has been closed, false if it was not opened or is unknown
     * @fires DockClosed
     */
    close(dockId) {
        if (!this.isOpen(dockId)) {
            return false;
        }
        return this.closeLocation(this._locations.get(dockId));
    }

    /**
     * Close the panel opened at a location, if any.
     * @param {string} location - The location, one of DockLocations
     * @returns {boolean} True if a panel has been closed, false if the location was already closed
     * @throws {TypeError} If the location is unknown
     * @fires DockClosed
     */
    closeLocation(location) {
        this._checkLocation(location);
        const dockId = this._opened.get(location);
        if (dockId === null) {
            return false;
        }

        // Close the panel
        this._opened.set(location, null);
        this.dispatch({
            type: 'dock.closed',
            id: dockId,
            location: location,
        });
        return true;
    }

    /**
     * Check that a location is one of DockLocations.
     * @param {string} location - The location
     * @throws {TypeError} If the location is unknown
     */
    _checkLocation(location) {
        if (!this._opened.has(location)) {
            throw new TypeError('Unknown panel location: `'+location+'`!');
        }
    }
}
