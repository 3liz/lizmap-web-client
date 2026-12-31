/**
 * @module modules/edition/EditionEngine.js
 * @name EditionEngine
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { mainEventDispatcher } from '../Globals.js';
import { createEnum } from '../utils/Enums.js';
import { splitGeometry } from '../utils/GeometrySplit.js';

import { Feature } from 'ol';
import { Vector as VectorSource } from 'ol/source.js';
import { Vector as VectorLayer } from 'ol/layer.js';
import { DoubleClickZoom, Draw, Modify, Translate } from 'ol/interaction.js';
import { Circle, Fill, RegularShape, Stroke, Style } from 'ol/style.js';
import { LineString, MultiPoint, Point, Polygon } from 'ol/geom.js';
import { altKeyOnly, noModifierKeys, singleClick } from 'ol/events/condition.js';
import Transform from 'ol-ext/interaction/Transform.js';

/**
 * The tools of the edition engine
 * @enum {string}
 * @property {string} None   - no tool, the geometry is only displayed
 * @property {string} Draw   - draw a new geometry
 * @property {string} Node   - move, add and delete vertices
 * @property {string} Drag   - move the whole geometry
 * @property {string} Rotate - rotate the geometry
 * @property {string} Split   - split the geometry with a line, the parts become new features
 * @property {string} Reshape - cut the geometry with a line, the largest part is kept
 */
export const EditionTool = createEnum({
    'None': 'none',
    'Draw': 'draw',
    'Node': 'nodetool',
    'Drag': 'drag',
    'Rotate': 'rotate',
    'Split': 'split',
    'Reshape': 'reshape',
});

/**
 * The OpenLayers geometry type drawn for each Lizmap edition geometry type
 * @type {object}
 */
const DRAW_TYPES = {
    point: 'Point',
    line: 'LineString',
    polygon: 'Polygon',
};

const EDIT_COLOR = '#ee9900';
const EDIT_FILL = 'rgba(238, 153, 0, 0.4)';
const MIDPOINT_COLOR = 'rgba(238, 153, 0, 0.5)';
const MIDPOINT_FILL = 'rgba(238, 153, 0, 0.2)';
const SPLIT_COLOR = '#1353ac';
const SNAP_COLOR = '#ff7f00';

/**
 * The line strings of a line or polygon geometry: its lines or its rings
 * @param {Geometry} geometry - The geometry
 * @returns {Array<{coordinates: Array<number[]>, closed: boolean}>} The coordinates of the line strings,
 *                                                                   closed for the rings
 */
function lineStrings(geometry) {
    switch (geometry?.getType()) {
        case 'LineString':
            return [{ coordinates: geometry.getCoordinates(), closed: false }];
        case 'MultiLineString':
            return geometry.getCoordinates().map(coordinates => ({ coordinates, closed: false }));
        case 'Polygon':
            return geometry.getCoordinates().map(coordinates => ({ coordinates, closed: true }));
        case 'MultiPolygon':
            return geometry.getCoordinates().flat().map(coordinates => ({ coordinates, closed: true }));
        default:
            return [];
    }
}

/**
 * Edit the geometry of a feature on the OpenLayers 10 map.
 *
 * The engine has its own tool layers: the edited feature, the parts created by a split,
 * kept until the form is saved, and a point previewing a vertex typed by the user.
 * Geometries are in the map projection.
 *
 * It tells what happens with events of the main event dispatcher:
 * - edition.geometry.drawn: a geometry has been drawn or set, byDrawing tells if the user was drawing
 * - edition.feature.modified: the geometry has been modified
 * - edition.geometry.split: the geometry has been cut by a split line, with the active tool, see lastSplit
 * - edition.sketch.changed: the geometry being drawn changed, the cursor moved
 * - edition.sketch.vertexAdded: a vertex has been added to the geometry being drawn,
 *   byClick tells if the user clicked or the vertex was added by appendVertex
 * - edition.interactions.changed: the map interactions of the engine changed, with the active tool
 * @class
 * @name EditionEngine
 */
export default class EditionEngine {

    /**
     * Create the edition engine
     * @param {object} map - The Lizmap map, an OpenLayers 10 map
     */
    constructor(map) {
        this._map = map;

        /** @type {string|undefined} point, line or polygon */
        this._geometryType = undefined;
        this._tool = EditionTool.None;
        this._interactions = [];
        this._draw = null;
        this._snapIndicator = null;
        // A vertex is being moved by the node tool
        this._modifying = false;
        this._lastSplit = [];

        // Coordinates of the geometry being drawn, the last one is the cursor position
        this._sketch = null;
        // Vertices fixed in the geometry being drawn
        this._fixedCount = 0;
        // True while the engine itself changes the geometry being drawn
        this._silent = false;
        // Provides the coordinate every vertex must be added at, whatever the clicked position
        this._forcedVertex = null;
        // Changes the coordinates of the geometry being drawn before it is displayed
        this._sketchTransform = null;

        this._source = new VectorSource();
        this._layer = new VectorLayer({
            source: this._source,
            style: this._editStyle(),
            properties: { name: 'editLayer' },
        });
        this._splitSource = new VectorSource();
        this._splitLayer = new VectorLayer({
            source: this._splitSource,
            style: this._featureStyle(SPLIT_COLOR),
            properties: { name: 'editSplitLayer' },
        });
        this._previewSource = new VectorSource();
        const previewLayer = new VectorLayer({
            source: this._previewSource,
            style: new Style({
                image: new Circle({
                    radius: 5,
                    fill: new Fill({ color: EDIT_FILL }),
                    stroke: new Stroke({ color: EDIT_COLOR, width: 2 }),
                }),
            }),
            properties: { name: 'editPreviewLayer' },
        });
        map.addToolLayer(this._splitLayer);
        map.addToolLayer(this._layer);
        map.addToolLayer(previewLayer);

        // A double click ends a line or a polygon: it must not zoom
        this._doubleClickZoom = map.getInteractions().getArray()
            .find(interaction => interaction instanceof DoubleClickZoom);
    }

    /**
     * The edited geometry type: point, line or polygon
     * @type {string|undefined}
     */
    get geometryType() {
        return this._geometryType;
    }

    /**
     * Set the edited geometry type
     * @param {string|undefined} geometryType - point, line, polygon or undefined for a layer without geometry
     */
    set geometryType(geometryType) {
        this._geometryType = geometryType in DRAW_TYPES ? geometryType : undefined;
    }

    /**
     * The active tool
     * @type {string}
     */
    get tool() {
        return this._tool;
    }

    /**
     * The layer of the edited feature
     * @type {VectorLayer}
     */
    get layer() {
        return this._layer;
    }

    /**
     * The layer with the parts created by the splits
     * @type {VectorLayer}
     */
    get splitLayer() {
        return this._splitLayer;
    }

    /**
     * The map interactions of the active tool
     * @type {Array<Interaction>}
     */
    get interactions() {
        return this._interactions;
    }

    /**
     * The edited feature
     * @type {Feature|null}
     */
    get feature() {
        return this._source.getFeatures()[0] ?? null;
    }

    /**
     * The edited geometry
     * @type {Geometry|null}
     */
    get geometry() {
        return this.feature?.getGeometry() ?? null;
    }

    /**
     * Set a function providing the coordinate every vertex must be added at, whatever
     * the clicked position, or returning null to add the vertices where the user clicks.
     * Used to draw at the geolocation position.
     * @param {function(): (number[]|null)|null} provider - The function
     */
    set forcedVertex(provider) {
        this._forcedVertex = provider;
    }

    /**
     * Set a function changing the coordinates of the geometry being drawn before
     * they are displayed, null to display them as they are.
     * It receives the fixed vertices followed by the cursor position and returns the
     * coordinates to display. Used to preview a trace.
     * @param {function(Array<number[]>): Array<number[]>|null} transform - The function
     */
    set sketchTransform(transform) {
        this._sketchTransform = transform;
    }

    /**
     * Replace the edited geometry.
     * If the user is drawing, the drawing ends as if the geometry had been drawn.
     * @param {Geometry} geometry - The geometry
     */
    setGeometry(geometry) {
        const feature = this.feature;
        if (this._tool !== EditionTool.Draw && feature) {
            // Modify the geometry in place: the active tool follows it
            feature.setGeometry(geometry);
            if (this._tool === EditionTool.Rotate) {
                this._interactions[0].select(feature, true);
            }
            mainEventDispatcher.dispatch('edition.feature.modified');
            return;
        }
        const byDrawing = this._tool === EditionTool.Draw;
        this._source.clear();
        this._source.addFeature(new Feature(geometry));
        if (byDrawing) {
            this.setTool(EditionTool.None);
        }
        mainEventDispatcher.dispatch({ type: 'edition.geometry.drawn', byDrawing: byDrawing });
    }

    /**
     * Remove the edited feature and the split parts, and deactivate the tools
     */
    clear() {
        this.setTool(EditionTool.None);
        this._source.clear();
        this._splitSource.clear();
        this.setPreview(null);
    }

    /**
     * Activate a tool
     * @param {string} tool - The tool, see EditionTool
     */
    setTool(tool) {
        this._removeKeyListener?.();
        this._removeKeyListener = null;
        const feature = this.feature;
        let interactions = [];
        if (tool === EditionTool.Draw && this._geometryType) {
            this._source.clear();
            interactions = [this._createDraw()];
        } else if ((tool === EditionTool.Split || tool === EditionTool.Reshape) && feature) {
            interactions = [this._createSplitDraw()];
        } else if (tool === EditionTool.Node && feature) {
            const modify = new Modify({
                source: this._source,
                style: () => this._vertexStyle(),
                deleteCondition: (evt) => altKeyOnly(evt) && singleClick(evt),
            });
            // The snap indicator is shown on the vertex being moved
            modify.on('modifystart', () => {
                this._modifying = true;
                modify.getOverlay().changed();
            });
            modify.on('modifyend', () => {
                this._modifying = false;
                modify.getOverlay().changed();
                mainEventDispatcher.dispatch('edition.feature.modified');
            });
            // Delete or 'd' removes the hovered vertex, as with OpenLayers 2
            let pointer = null;
            const onPointerMove = (evt) => { pointer = evt.coordinate; };
            const onKeyDown = (evt) => {
                if ((evt.key === 'Delete' || evt.key.toLowerCase() === 'd')
                    && !evt.ctrlKey && !evt.metaKey && !evt.altKey
                    && !evt.target.closest?.('input, textarea, select, [contenteditable]')
                    && pointer && modify.getOverlay().getSource().getFeatures().length) {
                    modify.removePoint(pointer);
                }
            };
            this._map.on('pointermove', onPointerMove);
            document.addEventListener('keydown', onKeyDown);
            this._removeKeyListener = () => {
                this._map.un('pointermove', onPointerMove);
                document.removeEventListener('keydown', onKeyDown);
            };
            interactions = [modify];
        } else if (tool === EditionTool.Drag && feature) {
            const translate = new Translate({ layers: [this._layer] });
            translate.on('translateend', () => mainEventDispatcher.dispatch('edition.feature.modified'));
            interactions = [translate];
        } else if (tool === EditionTool.Rotate && feature) {
            const transform = new Transform({
                layers: [this._layer],
                rotate: true,
                scale: false,
                stretch: false,
                translate: false,
                translateFeature: false,
            });
            transform.on('rotateend', () => mainEventDispatcher.dispatch('edition.feature.modified'));
            interactions = [transform];
        } else {
            tool = EditionTool.None;
        }

        for (const interaction of this._interactions) {
            this._map.removeInteraction(interaction);
        }
        this._interactions = interactions;
        this._tool = tool;
        this._draw = tool === EditionTool.Draw ? interactions[0] : null;
        this._sketch = null;
        this._fixedCount = 0;
        for (const interaction of this._interactions) {
            this._map.addInteraction(interaction);
        }
        if (tool === EditionTool.Rotate) {
            interactions[0].select(feature, true);
        }
        this._doubleClickZoom?.setActive(![EditionTool.Draw, EditionTool.Split, EditionTool.Reshape].includes(tool));
        this._snapIndicator = null;
        this._modifying = false;
        // The vertices are displayed with the node tool
        this._layer.changed();

        mainEventDispatcher.dispatch({ type: 'edition.interactions.changed', tool: tool });
    }

    /**
     * Is the user drawing a new geometry
     * @type {boolean}
     */
    get isDrawing() {
        return this._tool === EditionTool.Draw;
    }

    /**
     * The vertices fixed in the geometry being drawn, without the cursor position
     * @type {Array<number[]>}
     */
    get sketchVertices() {
        return this._sketch ? this._sketch.slice(0, -1) : [];
    }

    /**
     * The cursor position in the geometry being drawn, null if the drawing has not started
     * @type {number[]|null}
     */
    get sketchCoordinate() {
        if (this._sketch?.length) {
            return this._sketch[this._sketch.length - 1];
        }
        const sketchPoint = this._draw?.getOverlay().getSource().getFeatures()
            .find(feature => feature.getGeometry().getType() === 'Point');
        return sketchPoint ? sketchPoint.getGeometry().getCoordinates() : null;
    }

    /**
     * Add a vertex to the geometry being drawn.
     * Adding a point to a point layer finishes the drawing.
     * @param {number[]} coordinate - The vertex
     */
    appendVertex(coordinate) {
        if (!this._draw) {
            return;
        }
        if (this._geometryType === 'point') {
            this.setGeometry(new Point(coordinate));
            return;
        }
        this._silently(() => this._draw.appendCoordinates([coordinate.slice()]));
        mainEventDispatcher.dispatch({ type: 'edition.sketch.vertexAdded', byClick: false });
    }

    /**
     * Replace the vertices fixed in the geometry being drawn
     * @param {Array<number[]>} coordinates - The vertices
     */
    replaceSketchVertices(coordinates) {
        if (!this._draw || this._geometryType === 'point') {
            return;
        }
        this._silently(() => {
            this._draw.abortDrawing();
            if (coordinates.length) {
                this._draw.appendCoordinates(coordinates.map(coordinate => coordinate.slice()));
            }
        });
    }

    /**
     * Finish the geometry being drawn.
     * For a point layer, the point is added at the given coordinate or at the cursor position.
     * @param {number[]} [coordinate] - The point, for a point layer
     */
    finishSketch(coordinate) {
        if (!this._draw) {
            return;
        }
        if (this._geometryType === 'point') {
            const pointCoordinate = coordinate ?? this.sketchCoordinate;
            if (pointCoordinate) {
                this.setGeometry(new Point(pointCoordinate));
            }
            return;
        }
        this._draw.finishDrawing();
    }

    /**
     * Is a map event snapped by the snapping.
     * The drawing tools snap every event. The node tool picks the vertex under the cursor,
     * then snaps it while it is moved. The other tools do not snap.
     * @param {MapBrowserEvent} evt - The map event
     * @returns {boolean} The event is snapped
     */
    snapsEvent(evt) {
        if ([EditionTool.Draw, EditionTool.Split, EditionTool.Reshape].includes(this._tool)) {
            return true;
        }
        if (this._tool === EditionTool.Node) {
            return evt.type === 'pointerdrag' || evt.type === 'pointerup';
        }
        return false;
    }

    /**
     * Display the geometry being drawn again, after a change of the sketch transform
     */
    refreshSketch() {
        if (!this._draw || !this._sketch || this._geometryType === 'point') {
            return;
        }
        const type = DRAW_TYPES[this._geometryType];
        const sketchFeature = this._draw.getOverlay().getSource().getFeatures()
            .find(feature => feature.getGeometry()?.getType() === type);
        if (!sketchFeature) {
            return;
        }
        const coordinates = this._geometryType === 'polygon' ? [this._sketch] : this._sketch;
        this._silently(() => this._sketchGeometry(coordinates, sketchFeature.getGeometry()));
    }

    /**
     * Display a point at a coordinate typed by the user, null to remove it
     * @param {number[]|null} coordinate - The point
     */
    setPreview(coordinate) {
        this._previewSource.clear();
        if (coordinate) {
            this._previewSource.addFeature(new Feature(new Point(coordinate)));
        }
    }

    /**
     * The kind of snap shown on the cursor: while drawing, or while a vertex is moved by the node tool
     * @type {string|null}
     */
    get snapIndicator() {
        if (this._tool === EditionTool.Node && !this._modifying) {
            return null;
        }
        return this._snapIndicator;
    }

    /**
     * Show which kind of snap the cursor is on
     * @param {string|null} snapIndicator - vertex, edge, intersection or null
     */
    setSnapIndicator(snapIndicator) {
        if (this._snapIndicator === snapIndicator) {
            return;
        }
        this._snapIndicator = snapIndicator;
        // Restyle the cursor of the drawing or of the vertex modification
        for (const interaction of this._interactions) {
            interaction.getOverlay?.()?.changed();
        }
    }

    /**
     * The parts created by the splits, kept until the form is saved
     * @type {Array<Geometry>}
     */
    get splitParts() {
        return this._splitSource.getFeatures().map(feature => feature.getGeometry());
    }

    /**
     * Replace the parts created by the splits
     * @param {Array<Geometry>} geometries - The parts
     */
    setSplitParts(geometries) {
        this._splitSource.clear();
        this._splitSource.addFeatures(geometries.map(geometry => new Feature(geometry)));
    }

    /**
     * The parts of the edited geometry cut by the last split line
     * @type {Array<Geometry>}
     */
    get lastSplit() {
        return this._lastSplit;
    }

    /**
     * Run a change of the geometry being drawn without telling it as a vertex added by a click
     * @param {function(): void} change - The change
     * @private
     */
    _silently(change) {
        this._silent = true;
        try {
            change();
        } finally {
            this._silent = false;
        }
        this._fixedCount = this._sketch ? Math.max(this._sketch.length - 1, 0) : 0;
    }

    /**
     * Create the draw interaction for the geometry type
     * @returns {Draw} The draw interaction
     * @private
     */
    _createDraw() {
        const draw = new Draw({
            type: DRAW_TYPES[this._geometryType],
            style: (feature) => this._sketchStyle(feature),
            stopClick: true,
            condition: noModifierKeys,
            geometryFunction: (coordinates, geometry) => this._sketchGeometry(coordinates, geometry),
        });
        if (this._geometryType === 'point') {
            // The geometry function is not called while the cursor moves: follow the sketch point
            draw.getOverlay().getSource().on(['addfeature', 'changefeature'], () => {
                if (!this._silent) {
                    mainEventDispatcher.dispatch({ type: 'edition.sketch.changed' });
                }
            });
        }
        draw.on('drawend', (evt) => {
            this._sketch = null;
            // The draw interaction has no source: the drawn feature is added here
            this._source.clear();
            this._source.addFeature(new Feature(evt.feature.getGeometry()));
            // Remove the draw interaction once the map has handled the event,
            // before the next user input
            queueMicrotask(() => {
                if (this._draw === draw) {
                    this.setTool(EditionTool.None);
                }
                mainEventDispatcher.dispatch({ type: 'edition.geometry.drawn', byDrawing: true });
            });
        });
        draw.on('drawabort', () => {
            this._sketch = null;
            if (!this._silent) {
                this._fixedCount = 0;
            }
        });
        return draw;
    }

    /**
     * The geometry function of the draw interaction: builds the sketch geometry,
     * applies the forced vertex and the sketch transform, and tells what changed
     * @param {Array} coordinates - The coordinates of the sketch, see ol/interaction/Draw
     * @param {SimpleGeometry} [geometry] - The sketch geometry to update
     * @returns {SimpleGeometry} The sketch geometry
     * @private
     */
    _sketchGeometry(coordinates, geometry) {
        const forced = this._forcedVertex?.() ?? null;
        if (this._geometryType === 'point') {
            const coordinate = forced ?? coordinates;
            if (geometry) {
                geometry.setCoordinates(coordinate);
                return geometry;
            }
            return new Point(coordinate);
        }

        // The vertices followed by the cursor position.
        // It is the coordinates array of the draw interaction: the forced vertex is applied in place.
        const open = this._geometryType === 'polygon' ? coordinates[0] : coordinates;
        // The sketch shrinks when the drawing finishes, the cursor position is removed:
        // the last coordinate is then a fixed vertex, not moved by the forced vertex
        const shrinking = open.length - 1 < this._fixedCount;
        if (forced && open.length && !this._silent && !shrinking) {
            open[open.length - 1] = forced.slice();
            if (open.length === 2 && this._fixedCount === 0) {
                open[0] = forced.slice();
            }
        }
        this._sketch = open;

        const fixedCount = Math.max(open.length - 1, 0);
        if (fixedCount !== this._fixedCount) {
            const added = fixedCount > this._fixedCount;
            this._fixedCount = fixedCount;
            if (added && !this._silent) {
                // Tell once the draw interaction has handled the click
                queueMicrotask(() => mainEventDispatcher.dispatch({ type: 'edition.sketch.vertexAdded', byClick: true }));
            }
        }
        if (!this._silent && open.length) {
            mainEventDispatcher.dispatch({ type: 'edition.sketch.changed' });
        }

        const shown = this._sketchTransform?.(open) ?? open;
        if (this._geometryType === 'polygon') {
            const ring = shown.length ? shown.concat([shown[0]]) : [];
            if (geometry) {
                geometry.setCoordinates([ring]);
                return geometry;
            }
            return new Polygon([ring]);
        }
        if (geometry) {
            geometry.setCoordinates(shown);
            return geometry;
        }
        return new LineString(shown);
    }

    /**
     * Create the draw interaction of the split line
     * @returns {Draw} The draw interaction
     * @private
     */
    _createSplitDraw() {
        const draw = new Draw({
            type: 'LineString',
            stopClick: true,
            style: new Style({
                stroke: new Stroke({ color: SNAP_COLOR, width: 2, lineDash: [6, 6] }),
                image: new Circle({ radius: 4, fill: new Fill({ color: SNAP_COLOR }) }),
            }),
        });
        draw.on('drawend', async (evt) => {
            const geometry = this.geometry;
            if (!geometry) {
                return;
            }
            const parts = await splitGeometry(geometry, evt.feature.getGeometry());
            if (parts.length > 1) {
                this._lastSplit = parts;
                mainEventDispatcher.dispatch({ type: 'edition.geometry.split', count: parts.length, tool: this._tool });
            }
        });
        return draw;
    }

    /**
     * The style of the edited features
     * @param {string} color - The stroke color
     * @returns {function(Feature): Style} The style function
     * @private
     */
    _featureStyle(color) {
        const fill = new Fill({ color: EDIT_FILL });
        const styles = {
            Point: new Style({
                image: new Circle({ radius: 6, fill: fill, stroke: new Stroke({ color: color, width: 1 }) }),
            }),
            LineString: new Style({ stroke: new Stroke({ color: color, width: 4 }) }),
            Polygon: new Style({ fill: fill, stroke: new Stroke({ color: color, width: 2 }) }),
        };
        return (feature) => {
            const type = feature.getGeometry()?.getType().replace('Multi', '');
            return styles[type] ?? styles.Polygon;
        };
    }

    /**
     * The style of the edited feature: with the node tool, its vertices and the middle of its segments,
     * where a vertex can be added, are displayed
     * @returns {function(Feature, number): (Style|Style[])} The style function
     * @private
     */
    _editStyle() {
        const featureStyle = this._featureStyle(EDIT_COLOR);
        const vertices = new Style({
            image: new Circle({
                radius: 6,
                fill: new Fill({ color: EDIT_FILL }),
                stroke: new Stroke({ color: EDIT_COLOR, width: 1 }),
            }),
            geometry: feature => new MultiPoint(
                lineStrings(feature.getGeometry()).flatMap(({ coordinates, closed }) => closed ? coordinates.slice(0, -1) : coordinates)
            ),
        });
        const midpoints = new Style({
            image: new Circle({
                radius: 5,
                fill: new Fill({ color: MIDPOINT_FILL }),
                stroke: new Stroke({ color: MIDPOINT_COLOR, width: 1 }),
            }),
            geometry: feature => new MultiPoint(
                lineStrings(feature.getGeometry()).flatMap(({ coordinates }) => coordinates.slice(1).map((coordinate, index) => [
                    (coordinates[index][0] + coordinate[0]) / 2,
                    (coordinates[index][1] + coordinate[1]) / 2,
                ]))
            ),
        });
        return (feature, resolution) => {
            const style = featureStyle(feature, resolution);
            if (this._tool !== EditionTool.Node || feature.getGeometry()?.getType().endsWith('Point')) {
                return style;
            }
            return [style, vertices, midpoints];
        };
    }

    /**
     * The style of the snapped cursor
     * @returns {Style|null} The snap indicator style, null if the cursor is not snapped
     * @private
     */
    _snapIndicatorStyle() {
        const stroke = new Stroke({ color: SNAP_COLOR, width: 3 });
        switch (this.snapIndicator) {
            case 'vertex':
                return new Style({ image: new RegularShape({ points: 4, radius: 8, angle: Math.PI / 4, stroke: stroke }) });
            case 'edge':
                return new Style({ image: new Circle({ radius: 6, stroke: stroke }) });
            case 'intersection':
                return new Style({
                    image: new RegularShape({
                        points: 4,
                        radius: 8,
                        radius2: 0,
                        angle: Math.PI / 4,
                        stroke: new Stroke({ color: SNAP_COLOR, width: 2 }),
                    }),
                });
            default:
                return null;
        }
    }

    /**
     * The style of the geometry being drawn
     * @param {Feature} feature - The sketch feature
     * @returns {Style|Style[]} The style
     * @private
     */
    _sketchStyle(feature) {
        if (feature.getGeometry().getType() === 'Point') {
            return this._snapIndicatorStyle() ?? new Style({
                image: new Circle({
                    radius: 5,
                    fill: new Fill({ color: EDIT_FILL }),
                    stroke: new Stroke({ color: EDIT_COLOR, width: 1 }),
                }),
            });
        }
        return this._featureStyle(EDIT_COLOR)(feature);
    }

    /**
     * The style of the vertex under the cursor while modifying
     * @returns {Style} The style
     * @private
     */
    _vertexStyle() {
        return this._snapIndicatorStyle() ?? new Style({
            image: new Circle({
                radius: 6,
                fill: new Fill({ color: 'rgba(255, 255, 255, 0.6)' }),
                stroke: new Stroke({ color: EDIT_COLOR, width: 2 }),
            }),
        });
    }
}
