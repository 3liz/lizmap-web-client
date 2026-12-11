import { expect } from 'chai';

import EventDispatcher from 'assets/src/utils/EventDispatcher.js';
import { DocksState } from 'assets/src/modules/state/Docks.js';
import { OptionsConfig } from 'assets/src/modules/config/Options.js';
import StartupPanels from 'assets/src/modules/StartupPanels.js';

/**
 * Fake panels manager, with the API of the Docks module used by StartupPanels,
 * without the DOM: the hidden menu items are given as a list.
 */
class FakeDocks {
    /**
     * Create the fake panels manager
     * @param {DocksState} state  - The panels state
     * @param {string[]}   hidden - The IDs of the panels with a hidden menu item
     */
    constructor(state, hidden) {
        this.state = state;
        this.hidden = hidden;
    }

    /**
     * Open a panel, if its menu item is not hidden
     * @param {string} dockId - The panel ID
     * @returns {boolean} False if the panel is not available
     */
    open(dockId) {
        if (!this.state.has(dockId) || this.hidden.includes(dockId)) {
            return false;
        }
        this.state.open(dockId);
        return true;
    }
}

/**
 * The panels of the project, with their location
 * @type {{[key: string]: string}}
 */
const PROJECT_PANELS = {
    'switcher': 'dock',
    'metadata': 'dock',
    'filter': 'dock',
    'edition': 'dock',
    'locate': 'minidock',
    'print': 'minidock',
    'dataviz': 'right-dock',
    'attributeLayers': 'bottomdock',
    'dashboard': 'main',
};

/**
 * The required options of a project
 * @type {object}
 */
const REQUIRED_OPTIONS = {
    'projection': {
        'proj4': '+proj=longlat +datum=WGS84 +no_defs',
        'ref': 'EPSG:4326'
    },
    'bbox': ['-3.5', '-1.0', '3.5', '1.0'],
    'mapScales': [10000, 500000],
    'minScale': 10000,
    'maxScale': 500000,
    'initialExtent': [-3.5, -1.0, 3.5, 1.0],
    'popupLocation': 'dock',
    'pointTolerance': 25,
    'lineTolerance': 10,
    'polygonTolerance': 5,
    'datavizLocation': 'dock',
};

/**
 * Create the StartupPanels instance, with the panels state of the project
 * @param {object}   options                              - The startup options of the project
 * @param {object}   [settings]                           - The settings of the test
 * @param {boolean}  [settings.layersPanelOpened]         - The layers panel is rendered opened by the server
 * @param {string[]} [settings.without]                   - The panels which are not in the project
 * @param {string[]} [settings.hidden]                    - The panels not available, the edition one by default
 * @param {boolean}  [settings.isMobile]                  - Is the device a mobile one
 * @returns {{startupPanels: StartupPanels, state: DocksState, docks: FakeDocks, dispatcher: EventDispatcher, events: string[]}}
 * The instance, the panels state and manager, the main event dispatcher,
 * and the events of the panels state, like 'dock.opened filter'
 */
function createStartupPanels(options, { layersPanelOpened = true, without = [], hidden = ['edition'], isMobile = false } = {}) {
    // The panels of the menu, the layers panel being rendered opened by the server
    const state = new DocksState();
    for (const [dockId, location] of Object.entries(PROJECT_PANELS)) {
        if (!without.includes(dockId)) {
            state.add(dockId, location);
        }
    }
    if (layersPanelOpened) {
        state.open('switcher');
    }

    // The hidden panels: by default the edition one, the user cannot edit
    const docks = new FakeDocks(state, hidden);

    // Collect the events of the panels opened and closed at startup
    const events = [];
    state.addListener(event => events.push(`${event.type} ${event.id}`), ['dock.opened', 'dock.closed']);

    const dispatcher = new EventDispatcher();
    const lizmap3 = { checkMobile: () => isMobile };
    const config = new OptionsConfig({ ...REQUIRED_OPTIONS, ...options });
    const startupPanels = new StartupPanels(state, docks, config, dispatcher, lizmap3);
    return { startupPanels, state, docks, dispatcher, events };
}

/**
 * Catch the console warnings while running a function
 * @param {Function} fn - The function to run
 * @returns {string[]} The warning messages
 */
function catchWarnings(fn) {
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = (message) => warnings.push(message);
    try {
        fn();
    } finally {
        console.warn = originalWarn;
    }
    return warnings;
}

/**
 * Wait for the functions deferred by the code under test with queueMicrotask.
 *
 * The microtasks run in the order they are queued: the one queued here runs after them.
 * @returns {Promise<void>} Resolved once the deferred functions have run
 */
function runQueuedMicrotasks() {
    return new Promise(resolve => queueMicrotask(resolve));
}

describe('StartupPanels', function () {

    it('Default behaviour', function () {
        const { startupPanels, state, dispatcher, events } = createStartupPanels({});

        // Nothing is configured: default values of the options
        expect(startupPanels.getStartupPanel('dock')).to.be.null;
        expect(startupPanels.getStartupPanel('minidock')).to.be.eq('locate');
        expect(startupPanels.getStartupPanel('right-dock')).to.be.null;
        expect(startupPanels.getStartupPanel('bottomdock')).to.be.null;

        // The layers panel is rendered by the server
        dispatcher.dispatch('lizmap.ol2.uicreated');
        expect(events).to.be.deep.eq([]);

        // The locate panel is opened by default once the interface is loaded
        dispatcher.dispatch('lizmap.uicreated');
        expect(events).to.be.deep.eq(['dock.opened locate']);
        expect(state.getOpened('dock')).to.be.eq('switcher');
        expect(state.getOpened('minidock')).to.be.eq('locate');
    });

    it('Default behaviour without the locate panel', function () {
        const { state, dispatcher, events } = createStartupPanels({}, { without: ['locate'] });

        // No warning: the default panel is opened only if it exists
        const warnings = catchWarnings(() => {
            dispatcher.dispatch('lizmap.ol2.uicreated');
            dispatcher.dispatch('lizmap.uicreated');
        });
        expect(warnings).to.be.deep.eq([]);
        expect(events).to.be.deep.eq([]);
        expect(state.getOpened('minidock')).to.be.null;
    });

    it('Default behaviour with the locate panel not available', function () {
        // The locate panel is hidden: no layer to locate
        const { state, dispatcher, events } = createStartupPanels({}, { hidden: ['locate'] });

        // No warning: the panel stays closed
        const warnings = catchWarnings(() => {
            dispatcher.dispatch('lizmap.ol2.uicreated');
            dispatcher.dispatch('lizmap.uicreated');
        });
        expect(warnings).to.be.deep.eq([]);
        expect(events).to.be.deep.eq([]);
        expect(state.getOpened('minidock')).to.be.null;
    });

    it('Panels configured for each location', function () {
        // The server does not render the layers panel opened when another panel is configured
        const { startupPanels, state, dispatcher, events } = createStartupPanels({
            startupDock: 'filter',
            startupMiniDock: 'print',
            startupRightDock: 'dataviz',
            startupBottomDock: '',
        }, { layersPanelOpened: false });

        expect(startupPanels.getStartupPanel('dock')).to.be.eq('filter');
        expect(startupPanels.getStartupPanel('minidock')).to.be.eq('print');
        expect(startupPanels.getStartupPanel('right-dock')).to.be.eq('dataviz');
        expect(startupPanels.getStartupPanel('bottomdock')).to.be.eq('');

        // A panel opened before the interface is created, by a script
        state.open('attributeLayers');
        events.length = 0;

        // The left, right and bottom panels are applied once the interface is created
        dispatcher.dispatch('lizmap.ol2.uicreated');
        expect(events).to.be.deep.eq(['dock.opened filter', 'dock.opened dataviz', 'dock.closed attributeLayers']);

        // The mini panel once the interface is loaded, in place of the locate panel
        dispatcher.dispatch('lizmap.uicreated');
        expect(events.slice(3)).to.be.deep.eq(['dock.opened print']);
        expect(state.getOpened('dock')).to.be.eq('filter');
        expect(state.getOpened('minidock')).to.be.eq('print');
        expect(state.getOpened('right-dock')).to.be.eq('dataviz');
        expect(state.getOpened('bottomdock')).to.be.null;
    });

    it('Locations kept closed', function () {
        const { state, dispatcher, events } = createStartupPanels({
            startupDock: '',
            startupMiniDock: '',
        }, { layersPanelOpened: false });

        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');

        // The locate panel is not opened
        expect(events).to.be.deep.eq([]);
        expect(state.getOpened('dock')).to.be.null;
        expect(state.getOpened('minidock')).to.be.null;
    });

    it('Layers panel managed by the server', function () {
        const { state, dispatcher, events } = createStartupPanels({ startupDock: 'switcher' });

        // The layers panel is opened, or closed by the l=0 parameter, by the server
        dispatcher.dispatch('lizmap.ol2.uicreated');
        expect(events).to.be.deep.eq([]);
        expect(state.getOpened('dock')).to.be.eq('switcher');
    });

    it('Only the mini panel option on a mobile device', function () {
        const { startupPanels, dispatcher, events } = createStartupPanels({
            startupDock: 'filter',
            startupMiniDock: 'print',
            startupRightDock: 'dataviz',
            startupBottomDock: 'attributeLayers',
        }, { isMobile: true });

        // The left, right and bottom panels would cover the map
        expect(startupPanels.getStartupPanel('dock')).to.be.null;
        expect(startupPanels.getStartupPanel('minidock')).to.be.eq('print');
        expect(startupPanels.getStartupPanel('right-dock')).to.be.null;
        expect(startupPanels.getStartupPanel('bottomdock')).to.be.null;

        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');
        expect(events).to.be.deep.eq(['dock.opened print']);
    });

    it('Panel displayed in place of the map', function () {
        const { startupPanels, state, dispatcher, events } = createStartupPanels({ startupMainDock: 'dashboard' });
        expect(startupPanels.getStartupPanel('main')).to.be.eq('dashboard');

        // Opened with the left, right and bottom panels, once the interface is created
        dispatcher.dispatch('lizmap.ol2.uicreated');
        expect(events).to.be.deep.eq(['dock.opened dashboard']);
        expect(state.getOpened('main')).to.be.eq('dashboard');

        // The layers panel is still opened
        expect(state.getOpened('dock')).to.be.eq('switcher');
    });

    it('Panel displayed in place of the map on a mobile device', function () {
        const { startupPanels, dispatcher, events } = createStartupPanels({
            startupDock: 'filter',
            startupMainDock: 'dashboard',
        }, { isMobile: true });

        // It is the main view of the project: opened, unlike the left panel
        expect(startupPanels.getStartupPanel('dock')).to.be.null;
        expect(startupPanels.getStartupPanel('main')).to.be.eq('dashboard');

        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');
        expect(events).to.be.deep.eq(['dock.opened dashboard', 'dock.opened locate']);
    });

    it('Default behaviour on a mobile device', function () {
        const { dispatcher, events } = createStartupPanels({}, { isMobile: true });

        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');
        expect(events).to.be.deep.eq(['dock.opened locate']);
    });

    it('Panels not available', function () {
        const { dispatcher, events } = createStartupPanels({
            // Hidden, the user cannot edit
            startupDock: 'edition',
            // At another location
            startupRightDock: 'attributeLayers',
        });

        // A warning only for the panel at another location
        const warnings = catchWarnings(() => dispatcher.dispatch('lizmap.ol2.uicreated'));
        expect(warnings).to.be.deep.eq([
            'The panel "attributeLayers" cannot be opened at startup in the location "right-dock".',
        ]);
        expect(events).to.be.deep.eq([]);
    });

    it('Panel added later by JavaScript', async function () {
        const { state, dispatcher, events } = createStartupPanels({ startupRightDock: 'atlas' });

        // The atlas panel does not exist yet
        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');
        expect(events).to.be.deep.eq(['dock.opened locate']);

        // Another panel is added: nothing to do
        state.add('mydock', 'right-dock');
        await runQueuedMicrotasks();
        expect(events).to.be.deep.eq(['dock.opened locate']);

        // The atlas panel is added: it is opened after its initialization
        state.add('atlas', 'right-dock');
        expect(events).to.be.deep.eq(['dock.opened locate']);
        await runQueuedMicrotasks();
        expect(events).to.be.deep.eq(['dock.opened locate', 'dock.opened atlas']);
        expect(state.getOpened('right-dock')).to.be.eq('atlas');
    });

    it('Panel displayed in place of the map added later by JavaScript', async function () {
        const { state, dispatcher, events } = createStartupPanels({ startupMainDock: 'myreport' });
        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');
        expect(events).to.be.deep.eq(['dock.opened locate']);

        // Added by lizMap.addDock with the main location
        state.add('myreport', 'main');
        await runQueuedMicrotasks();
        expect(events).to.be.deep.eq(['dock.opened locate', 'dock.opened myreport']);
        expect(state.getOpened('main')).to.be.eq('myreport');
    });

    it('Panel added later, after the user has opened another one', async function () {
        const { state, docks, dispatcher, events } = createStartupPanels({ startupRightDock: 'atlas' });
        dispatcher.dispatch('lizmap.ol2.uicreated');
        dispatcher.dispatch('lizmap.uicreated');

        // The user opens the dataviz panel before the atlas panel is added
        docks.open('dataviz');
        state.add('atlas', 'right-dock');
        await runQueuedMicrotasks();

        // The user choice is kept
        expect(state.getOpened('right-dock')).to.be.eq('dataviz');
        expect(events).to.be.deep.eq(['dock.opened locate', 'dock.opened dataviz']);
    });
});
