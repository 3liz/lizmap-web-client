import { expect } from 'chai';

import Draw from 'ol/interaction/Draw.js';
import Feature from 'ol/Feature.js';
import { LineString, Point } from 'ol/geom.js';
import { Vector as VectorSource } from 'ol/source.js';

import {
    DRAW_KEYBOARD_SHORTCUTS,
    handleDrawKeydown,
    isDrawingInProgress,
    isEditableTarget,
} from 'assets/src/modules/interaction/DrawKeyboardShortcuts.js';

/**
 * Build a fake keyboard event
 * @param {string} key - The key
 * @param {object} [options] - Other event properties
 * @returns {object} the fake event
 */
function keyEvent(key, options = {}) {
    return {
        key,
        repeat: false,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        defaultPrevented: false,
        target: { tagName: 'BODY', isContentEditable: false },
        preventDefault() { this.defaultPrevented = true; },
        ...options,
    };
}

/**
 * Build a Draw interaction with spies on the shortcut methods
 * @param {Array<Feature>} sketchFeatures - The features in the sketch overlay
 * @returns {{draw: Draw, calls: Array<string>}} the interaction and the methods called
 */
function spiedDraw(sketchFeatures) {
    const draw = new Draw({ source: new VectorSource(), type: 'LineString' });
    draw.getOverlay().getSource().addFeatures(sketchFeatures);
    const calls = [];
    for (const method of Object.values(DRAW_KEYBOARD_SHORTCUTS)) {
        draw[method] = () => calls.push(method);
    }
    return { draw, calls };
}

const cursor = () => new Feature(new Point([0, 0]));
const sketch = () => new Feature(new LineString([[0, 0], [10, 10]]));

describe('DrawKeyboardShortcuts', function () {

    it('maps the keys to the OpenLayers Draw methods', function () {
        expect(DRAW_KEYBOARD_SHORTCUTS).to.be.frozen;
        expect(DRAW_KEYBOARD_SHORTCUTS).to.deep.equal({
            Backspace: 'removeLastPoint',
            Enter: 'finishDrawing',
            Escape: 'abortDrawing',
        });
        const draw = new Draw({ source: new VectorSource(), type: 'Polygon' });
        for (const method of Object.values(DRAW_KEYBOARD_SHORTCUTS)) {
            expect(draw[method]).to.be.a('function');
        }
    });

    it('isEditableTarget', function () {
        expect(isEditableTarget(null)).to.be.false;
        expect(isEditableTarget({ tagName: 'BODY' })).to.be.false;
        expect(isEditableTarget({ tagName: 'CANVAS' })).to.be.false;
        expect(isEditableTarget({ tagName: 'INPUT' })).to.be.true;
        expect(isEditableTarget({ tagName: 'TEXTAREA' })).to.be.true;
        expect(isEditableTarget({ tagName: 'SELECT' })).to.be.true;
        expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).to.be.true;
    });

    it('isDrawingInProgress', function () {
        expect(isDrawingInProgress(null)).to.be.false;
        // Not a Draw interaction
        expect(isDrawingInProgress({ getActive: () => true })).to.be.false;
        // No sketch
        expect(isDrawingInProgress(spiedDraw([]).draw)).to.be.false;
        // Only the pointer sketch point: nothing drawn yet
        expect(isDrawingInProgress(spiedDraw([cursor()]).draw)).to.be.false;
        // A line is being drawn
        const { draw } = spiedDraw([cursor(), sketch()]);
        expect(isDrawingInProgress(draw)).to.be.true;
        // Inactive interaction
        draw.setActive(false);
        expect(isDrawingInProgress(draw)).to.be.false;
    });

    it('applies the shortcut to the drawing interactions', function () {
        for (const [key, method] of Object.entries(DRAW_KEYBOARD_SHORTCUTS)) {
            const drawing = spiedDraw([cursor(), sketch()]);
            const idle = spiedDraw([cursor()]);
            const event = keyEvent(key);
            expect(handleDrawKeydown(event, [idle.draw, drawing.draw])).to.be.true;
            expect(event.defaultPrevented).to.be.true;
            expect(drawing.calls).to.deep.equal([method]);
            expect(idle.calls).to.be.empty;
        }
    });

    it('lets the keys keep their usual behaviour when nothing is drawn', function () {
        const { draw, calls } = spiedDraw([cursor()]);
        const event = keyEvent('Escape');
        expect(handleDrawKeydown(event, [draw])).to.be.false;
        expect(event.defaultPrevented).to.be.false;
        expect(calls).to.be.empty;
        expect(handleDrawKeydown(keyEvent('Escape'), [])).to.be.false;
    });

    it('ignores other keys, modifiers, repeats and form fields', function () {
        const { draw, calls } = spiedDraw([cursor(), sketch()]);
        const ignored = [
            keyEvent('a'),
            keyEvent('Delete'),
            keyEvent('Enter', { ctrlKey: true }),
            keyEvent('Escape', { shiftKey: true }),
            keyEvent('Backspace', { altKey: true }),
            keyEvent('Enter', { metaKey: true }),
            keyEvent('Enter', { repeat: true }),
            keyEvent('Escape', { defaultPrevented: true }),
            keyEvent('Backspace', { target: { tagName: 'INPUT' } }),
            keyEvent('Enter', { target: { tagName: 'TEXTAREA' } }),
            keyEvent('Escape', { target: { tagName: 'DIV', isContentEditable: true } }),
        ];
        for (const event of ignored) {
            expect(handleDrawKeydown(event, [draw]), event.key).to.be.false;
        }
        expect(calls).to.be.empty;
        // Holding Backspace removes several vertices
        expect(handleDrawKeydown(keyEvent('Backspace', { repeat: true }), [draw])).to.be.true;
        expect(calls).to.deep.equal(['removeLastPoint']);
    });
});
