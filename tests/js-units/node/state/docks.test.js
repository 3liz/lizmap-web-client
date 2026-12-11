import { expect } from 'chai';

import EventDispatcher from 'assets/src/utils/EventDispatcher.js';
import { DockLocations, DocksState } from 'assets/src/modules/state/Docks.js';

/**
 * Create a panels state with the panels of a project, collecting its events
 * @returns {{state: DocksState, events: string[]}} The state, and its events like 'dock.opened switcher dock'
 */
function createState() {
    const state = new DocksState();
    state.add('switcher', DockLocations.Dock);
    state.add('filter', DockLocations.Dock);
    state.add('edition', DockLocations.Dock);
    state.add('locate', DockLocations.MiniDock);
    state.add('print', DockLocations.MiniDock);
    state.add('dataviz', DockLocations.RightDock);
    state.add('attributeLayers', DockLocations.BottomDock);

    const events = [];
    state.addListener(
        event => events.push(`${event.type} ${event.id} ${event.location}`),
        ['dock.added', 'dock.opened', 'dock.closed']
    );
    return { state, events };
}

describe('DocksState', function () {

    it('Locations', function () {
        expect(Object.values(DockLocations)).to.deep.equal(['dock', 'minidock', 'right-dock', 'bottomdock', 'main']);
        // The enum is read only
        expect(() => { DockLocations.Dock = 'left'; }).to.throw(TypeError);
    });

    it('Initial state', function () {
        const state = new DocksState();
        expect(state).to.be.instanceOf(EventDispatcher);

        // No panels, all the locations are closed
        expect(state.dockIds).to.deep.equal([]);
        for (const location of Object.values(DockLocations)) {
            expect(state.getOpened(location)).to.be.null;
        }
        expect(state.has('switcher')).to.be.false;
        expect(state.isOpen('switcher')).to.be.false;
    });

    it('Add panels', function () {
        const state = new DocksState();
        const events = [];
        state.addListener(event => events.push(`${event.type} ${event.id} ${event.location}`), 'dock.added');

        expect(state.add('switcher', DockLocations.Dock)).to.be.true;
        expect(state.add('locate', DockLocations.MiniDock)).to.be.true;
        expect(state.dockIds).to.deep.equal(['switcher', 'locate']);
        expect(state.has('switcher')).to.be.true;
        expect(state.getLocation('switcher')).to.be.eq(DockLocations.Dock);
        expect(state.getLocation('locate')).to.be.eq(DockLocations.MiniDock);
        // Added closed
        expect(state.isOpen('switcher')).to.be.false;
        expect(events).to.deep.equal(['dock.added switcher dock', 'dock.added locate minidock']);

        // Adding a panel again at the same location changes nothing
        expect(state.add('switcher', DockLocations.Dock)).to.be.false;
        expect(events).to.have.lengthOf(2);
    });

    it('Move a panel to another location', function () {
        const { state, events } = createState();
        state.open('locate');

        // The panel is closed before being moved
        expect(state.add('locate', DockLocations.RightDock)).to.be.true;
        expect(state.getLocation('locate')).to.be.eq(DockLocations.RightDock);
        expect(state.getOpened(DockLocations.MiniDock)).to.be.null;
        expect(state.isOpen('locate')).to.be.false;
        expect(events).to.deep.equal([
            'dock.opened locate minidock',
            'dock.closed locate minidock',
            'dock.added locate right-dock',
        ]);
    });

    it('Open and close a panel', function () {
        const { state, events } = createState();

        expect(state.open('switcher')).to.be.true;
        expect(state.getOpened(DockLocations.Dock)).to.be.eq('switcher');
        expect(state.isOpen('switcher')).to.be.true;
        expect(events).to.deep.equal(['dock.opened switcher dock']);

        // Opening an opened panel changes nothing
        expect(state.open('switcher')).to.be.false;
        expect(events).to.have.lengthOf(1);

        expect(state.close('switcher')).to.be.true;
        expect(state.getOpened(DockLocations.Dock)).to.be.null;
        expect(state.isOpen('switcher')).to.be.false;
        expect(events).to.deep.equal(['dock.opened switcher dock', 'dock.closed switcher dock']);

        // Closing a closed or unknown panel changes nothing
        expect(state.close('switcher')).to.be.false;
        expect(state.close('unknown')).to.be.false;
        expect(state.isOpen('unknown')).to.be.false;
        expect(events).to.have.lengthOf(2);
    });

    it('One panel opened at each location', function () {
        const { state, events } = createState();

        state.open('switcher');
        state.open('locate');
        state.open('dataviz');
        state.open('attributeLayers');
        expect(events).to.deep.equal([
            'dock.opened switcher dock',
            'dock.opened locate minidock',
            'dock.opened dataviz right-dock',
            'dock.opened attributeLayers bottomdock',
        ]);

        // Opening a panel closes the panel opened at the same location first
        events.length = 0;
        state.open('filter');
        expect(state.getOpened(DockLocations.Dock)).to.be.eq('filter');
        expect(state.isOpen('switcher')).to.be.false;
        expect(events).to.deep.equal([
            'dock.closed switcher dock',
            'dock.opened filter dock',
        ]);

        // The other locations are not changed
        expect(state.getOpened(DockLocations.MiniDock)).to.be.eq('locate');
        expect(state.getOpened(DockLocations.RightDock)).to.be.eq('dataviz');
        expect(state.getOpened(DockLocations.BottomDock)).to.be.eq('attributeLayers');
    });

    it('Close a location', function () {
        const { state, events } = createState();

        state.open('print');
        expect(state.closeLocation(DockLocations.MiniDock)).to.be.true;
        expect(state.getOpened(DockLocations.MiniDock)).to.be.null;
        expect(events).to.deep.equal([
            'dock.opened print minidock',
            'dock.closed print minidock',
        ]);

        // Closing a closed location changes nothing
        expect(state.closeLocation(DockLocations.MiniDock)).to.be.false;
        expect(events).to.have.lengthOf(2);
    });

    it('Panels opened by the listeners of the events', function () {
        const { state, events } = createState();

        // A tool opens another panel when its panel is closed
        state.addListener(event => {
            if (event.id === 'edition') {
                state.open('switcher');
            }
        }, 'dock.closed');

        state.open('edition');
        state.open('filter');

        // The last opened panel wins, and each opened panel is closed
        expect(state.getOpened(DockLocations.Dock)).to.be.eq('filter');
        expect(state.isOpen('switcher')).to.be.false;
        expect(events).to.deep.equal([
            'dock.opened edition dock',
            'dock.closed edition dock',
            'dock.opened switcher dock',
            'dock.closed switcher dock',
            'dock.opened filter dock',
        ]);
    });

    it('Errors', function () {
        const { state } = createState();

        expect(() => state.getOpened('left')).to.throw(TypeError, 'Unknown panel location: `left`!');
        expect(() => state.closeLocation(undefined)).to.throw(TypeError, 'Unknown panel location: `undefined`!');
        expect(() => state.add('mydock', 'left')).to.throw(TypeError, 'Unknown panel location: `left`!');
        expect(() => state.add('', DockLocations.Dock)).to.throw(TypeError, 'The panel ID must be a non empty string!');
        expect(() => state.add(null, DockLocations.Dock)).to.throw(TypeError, 'The panel ID must be a non empty string!');
        expect(() => state.getLocation('unknown')).to.throw(RangeError, 'The panel `unknown` is unknown!');
        expect(() => state.open('unknown')).to.throw(RangeError, 'The panel `unknown` is unknown!');
    });
});
