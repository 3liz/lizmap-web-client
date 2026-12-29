/**
 * @module interaction/DrawKeyboardShortcuts.js
 * @name DrawKeyboardShortcuts
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

/**
 * Keyboard shortcuts available while a geometry is being drawn.
 * Each key is mapped to the name of an OpenLayers Draw interaction method.
 * @type {Readonly<{[key: string]: string}>}
 */
export const DRAW_KEYBOARD_SHORTCUTS = Object.freeze({
    Backspace: 'removeLastPoint',
    Enter: 'finishDrawing',
    Escape: 'abortDrawing',
});

/**
 * Tells if the event target is an element where the user types text,
 * in which case the keys must keep their usual behaviour.
 * @param {EventTarget|null} target - The keyboard event target
 * @returns {boolean} true if the target is an editable element
 */
export function isEditableTarget(target) {
    if (!target) {
        return false;
    }
    if (target.isContentEditable) {
        return true;
    }
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * Tells if the interaction is an active OpenLayers Draw interaction
 * with a sketch in progress (at least one vertex of a line, a polygon or a circle).
 * The sketch features are read from the interaction overlay: while the pointer moves
 * over the map it only holds the sketch point, so a feature with another geometry type
 * means that a geometry is being drawn.
 * @param {object} interaction - An OpenLayers interaction
 * @returns {boolean} true if a geometry is being drawn with this interaction
 */
export function isDrawingInProgress(interaction) {
    if (!interaction
        || typeof interaction.getActive !== 'function'
        || !interaction.getActive()
        || typeof interaction.removeLastPoint !== 'function'
        || typeof interaction.getOverlay !== 'function') {
        return false;
    }
    const source = interaction.getOverlay()?.getSource();
    if (!source) {
        return false;
    }
    return source.getFeatures().some(feature => {
        const geometry = feature.getGeometry();
        return geometry && geometry.getType() !== 'Point';
    });
}

/**
 * Applies the drawing shortcut matching the keyboard event to the drawing interactions.
 * Nothing is done when the key is not a shortcut, when it is combined with a modifier,
 * when the user types in a form field or when no geometry is being drawn: the key then
 * keeps its usual behaviour (closing a dialog with Escape for instance).
 * @param {KeyboardEvent} event - The keyboard event
 * @param {Array<object>} interactions - The map interactions
 * @returns {boolean} true if the event has been handled
 */
export function handleDrawKeydown(event, interactions) {
    const method = DRAW_KEYBOARD_SHORTCUTS[event.key];
    if (!method
        || event.defaultPrevented
        || event.repeat && method !== 'removeLastPoint'
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || isEditableTarget(event.target)) {
        return false;
    }
    const drawing = interactions.filter(isDrawingInProgress);
    if (drawing.length === 0) {
        return false;
    }
    event.preventDefault();
    drawing.forEach(interaction => interaction[method]());
    return true;
}

/**
 * Keyboard shortcuts while drawing a line, a polygon or a circle on the map,
 * for the draw tool, the measure and the geometry digitizing of the edition forms:
 * - Backspace removes the last vertex
 * - Enter finishes the drawing at the last clicked vertex
 * - Escape aborts the drawing
 * @class
 * @name DrawKeyboardShortcuts
 */
export default class DrawKeyboardShortcuts {

    /**
     * @param {object} map - The OpenLayers map
     * @param {Document} [doc] - The document listening to the keyboard
     */
    constructor(map, doc = globalThis.document) {
        this._map = map;
        this._document = doc;
        this._onKeydown = (event) => {
            handleDrawKeydown(event, this._map.getInteractions().getArray());
        };
        this._document?.addEventListener('keydown', this._onKeydown);
    }

    /**
     * Stops listening to the keyboard
     */
    destroy() {
        this._document?.removeEventListener('keydown', this._onKeydown);
    }
}
