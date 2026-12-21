/**
 * @module modules/Edition.js
 * @name Edition
 * @copyright 2023 3Liz
 * @author DHONT René-Luc
 * @license MPL-2.0
 */

import { mainEventDispatcher } from '../modules/Globals.js';
import { createEnum } from './utils/Enums.js';
import EditionEngine, { EditionTool } from './edition/EditionEngine.js';
import WKT from 'ol/format/WKT.js';
import { get as getProjection, transform } from 'ol/proj.js';
import { register } from 'ol/proj/proj4.js';
import { getLength } from 'ol/sphere.js';
import { LineString } from 'ol/geom.js';
import { proj4 } from 'proj4rs/proj4.js';

export { EditionTool };

/**
 * The kind of snap shown on the cursor
 * @enum {string}
 * @property {string} Vertex       - snapped to a vertex or a point
 * @property {string} Edge         - snapped to a segment
 * @property {string} Intersection - snapped to an intersection
 */
export const SnapIndicator = createEnum({
    'Vertex': 'vertex',
    'Edge': 'edge',
    'Intersection': 'intersection',
});

/**
 * The edition of the geometry of a feature, on the OpenLayers 10 map.
 * Geometries are in the map projection, the methods with a srid parameter convert them
 * from or to the projection of the edited layer.
 * @class
 * @name Edition
 */
export default class Edition {

    /**
     * Create an edition instance
     * @param {object}      lizmap3     - The old lizmap object
     * @param {object}      map         - The Lizmap map, an OpenLayers 10 map
     * @param {import('./Geolocation.js').default} geolocation - The geolocation module, vertices can be added at its position
     */
    constructor(lizmap3, map, geolocation) {
        this._lizmap3 = lizmap3;
        this._map = map;
        this._geolocation = geolocation;

        this.drawFeatureActivated = false;
        this._layerId = undefined;
        this.layerGeometry = undefined;
        this._lastSegmentLength = undefined;
        this._drawingPaused = false;
        this._wkt = new WKT();

        this._engine = new EditionEngine(map);
        // When the edition is linked to the geolocation, the vertices are added at its position
        this._engine.forcedVertex = () => this._geolocationVertex();
        // Styles set by custom JavaScript before this module was created, see lizmapeditionfeatureinit
        for (const [layer, style] of Object.entries(lizmap3.editionLayerStyles ?? {})) {
            this.setLayerStyle(layer, style);
        }

        // drawFeatureActivated and layerGeometry follow the draw tool
        mainEventDispatcher.addListener(
            (evt) => {
                const drawing = evt.tool === EditionTool.Draw;
                if (drawing === this.drawFeatureActivated) {
                    return;
                }
                this.drawFeatureActivated = drawing;
                this.layerGeometry = drawing ? this._engine.geometryType : undefined;
                if (!drawing) {
                    this.lastSegmentLength = undefined;
                }
                mainEventDispatcher.dispatch('edition.drawFeatureActivated');
            },
            'edition.interactions.changed'
        );

        lizmap3.events.on({
            lizmapeditionformdisplayed: (evt) => {
                this._layerId = (evt['layerId']);
                mainEventDispatcher.dispatch('edition.formDisplayed');
            },
            lizmapeditionformclosed: () => {
                // A paused drawing can not be resumed once the form is closed
                this._drawingPaused = false;
                mainEventDispatcher.dispatch('edition.formClosed');
            }
        });
    }

    get layerId() {
        return this._layerId;
    }

    /**
     * The engine editing the geometry on the map
     * @type {EditionEngine}
     */
    get engine() {
        return this._engine;
    }

    /**
     * Start the edition of a feature: the map is cleared
     * @param {string|undefined} geometryType - point, line, polygon or undefined for a layer without geometry
     */
    startEdition(geometryType) {
        this._drawingPaused = false;
        this._engine.clear();
        this._engine.geometryType = geometryType;
    }

    /**
     * Remove the edited geometry and the split parts from the map
     */
    clear() {
        this._drawingPaused = false;
        this._engine.clear();
    }

    /**
     * The active tool, see EditionTool
     * @type {string}
     */
    get tool() {
        return this._engine.tool;
    }

    /**
     * Activate a tool
     * @param {string} tool - The tool, see EditionTool
     */
    setTool(tool) {
        this._drawingPaused = false;
        this._engine.setTool(tool);
    }

    /**
     * The geometry being edited, null if there is none
     * @type {import('ol/geom/Geometry.js').default|null}
     */
    get geometry() {
        return this._engine.geometry?.clone() ?? null;
    }

    /**
     * Replace the geometry being edited.
     * If the user is drawing, the drawing ends and the new geometry can be modified.
     * @param {import('ol/geom/Geometry.js').default} geometry - The new geometry
     */
    setGeometry(geometry) {
        this._drawingPaused = false;
        this._engine.setGeometry(geometry);
    }

    /**
     * Is the user drawing a new geometry
     * @type {boolean}
     */
    get isDrawing() {
        return this._engine.isDrawing;
    }

    /**
     * Can the user modify the geometry being edited
     * @type {boolean}
     */
    get isModifying() {
        return ![EditionTool.None, EditionTool.Draw].includes(this._engine.tool);
    }

    /**
     * Has the drawing been paused with pauseDrawing
     * @type {boolean}
     */
    get drawingPaused() {
        return this._drawingPaused;
    }

    /**
     * Pause the drawing, so that clicks on the map do not add vertices.
     * The sketch is lost.
     * @returns {boolean} True if the drawing is paused
     */
    pauseDrawing() {
        if (!this._drawingPaused && this.isDrawing) {
            this._engine.setTool(EditionTool.None);
            this._drawingPaused = true;
        }
        return this._drawingPaused;
    }

    /**
     * Resume a drawing paused with pauseDrawing.
     * Nothing happens if a geometry has been set or the drawing has been restarted meanwhile.
     */
    resumeDrawing() {
        if (!this._drawingPaused) {
            return;
        }
        this._drawingPaused = false;
        if (!this.isDrawing && this._engine.geometry === null) {
            this._engine.setTool(EditionTool.Draw);
        }
    }

    /**
     * Add a vertex to the geometry being drawn
     * @param {number[]} [coordinate] - The vertex, the geolocation position when the edition
     *                                  is linked to it, or the cursor position if not given
     */
    appendVertex(coordinate) {
        if (!this.isDrawing) {
            return;
        }
        const vertex = coordinate ?? this._geolocationVertex() ?? this._engine.sketchCoordinate;
        if (vertex) {
            this._engine.appendVertex(vertex);
        }
    }

    /**
     * Finish the geometry being drawn
     * @param {number[]} [coordinate] - The point, for a point layer: the geolocation position when
     *                                  the edition is linked to it, or the cursor position if not given
     */
    finishSketch(coordinate) {
        this._engine.finishSketch(coordinate ?? this._geolocationVertex() ?? undefined);
    }

    /**
     * The geolocation position when the edition is linked to it
     * @returns {number[]|null} The position in the map projection, null if the edition is not linked
     * @private
     */
    _geolocationVertex() {
        if (!this._geolocation?.isLinkedToEdition || !this._geolocation.isTracking) {
            return null;
        }
        const position = this._geolocation.getPositionInCRS(this.mapProjection);
        return position && position[0] && position[1] ? [position[0], position[1]] : null;
    }

    /**
     * The code of the map projection
     * @type {string}
     */
    get mapProjection() {
        return this._map.getView().getProjection().getCode();
    }

    /**
     * Register the projection of the edited layer
     * @param {string} srid      - The SRID
     * @param {string} proj4Def - The proj4 definition
     */
    registerProjection(srid, proj4Def) {
        const code = 'EPSG:' + srid;
        if (srid && proj4Def && !proj4.defs(code)) {
            proj4.defs(code, proj4Def);
            register(proj4);
        }
    }

    /**
     * Write a geometry as WKT in a projection
     * @param {import('ol/geom/Geometry.js').default|null} geometry - The geometry, the edited one if null
     * @param {string} srid - The SRID of the projection
     * @returns {string} The WKT, empty if there is no geometry
     */
    geometryToWKT(geometry, srid) {
        geometry ??= this._engine.geometry;
        if (!geometry) {
            return '';
        }
        return this._wkt.writeGeometry(geometry, {
            dataProjection: 'EPSG:' + srid,
            featureProjection: this.mapProjection,
        });
    }

    /**
     * Read a geometry from WKT in a projection
     * @param {string} wkt  - The WKT
     * @param {string} srid - The SRID of the projection
     * @returns {import('ol/geom/Geometry.js').default|null} The geometry in the map projection, null if the WKT is empty
     */
    geometryFromWKT(wkt, srid) {
        if (!wkt || !wkt.trim()) {
            return null;
        }
        return this._wkt.readGeometry(wkt, {
            dataProjection: 'EPSG:' + srid,
            featureProjection: this.mapProjection,
        });
    }

    /**
     * Transform a coordinate from the map projection
     * @param {number[]} coordinate - The coordinate in the map projection
     * @param {string}   srid       - The SRID of the target projection
     * @returns {number[]} The coordinate
     */
    toProjection(coordinate, srid) {
        return transform(coordinate, this.mapProjection, 'EPSG:' + srid);
    }

    /**
     * Transform a coordinate to the map projection
     * @param {number[]} coordinate - The coordinate
     * @param {string}   srid       - The SRID of its projection
     * @returns {number[]} The coordinate in the map projection
     */
    fromProjection(coordinate, srid) {
        return transform(coordinate, 'EPSG:' + srid, this.mapProjection);
    }

    /**
     * Is a projection in degrees
     * @param {string} srid - The SRID
     * @returns {boolean} True for a geographic projection
     */
    isGeographic(srid) {
        return getProjection('EPSG:' + srid)?.getUnits() === 'degrees';
    }

    /**
     * Display a point at a coordinate typed by the user
     * @param {number[]|null} coordinate - The point in the map projection, null to remove it
     */
    setPreview(coordinate) {
        this._engine.setPreview(coordinate);
    }

    /**
     * The vertices fixed in the geometry being drawn, without the cursor position
     * @type {Array<number[]>}
     */
    get sketchVertices() {
        return this._engine.sketchVertices;
    }

    /**
     * The cursor position in the geometry being drawn, null if the drawing has not started
     * @type {number[]|null}
     */
    get sketchCoordinate() {
        return this._engine.sketchCoordinate;
    }

    /**
     * Measure the geometry being drawn: the geodesic length of the segment ending at the cursor,
     * the length of all the segments for a line, and the angle between the two last segments.
     * The segment length is stored in lastSegmentLength.
     * @param {number[]} [cursor] - The cursor position, the one of the sketch if not given
     * @returns {{segment: number, total: number|null, angle: number|null}|null} The measures,
     *          null if there is no segment
     */
    measureSketch(cursor) {
        const coordinates = this._engine.sketchVertices.slice();
        const last = cursor ?? this._engine.sketchCoordinate;
        if (last) {
            coordinates.push(last);
        }
        if (coordinates.length < 2) {
            return null;
        }
        const options = { projection: this._map.getView().getProjection() };
        const count = coordinates.length;
        const segment = getLength(new LineString(coordinates.slice(-2)), options);
        const total = this._engine.geometryType === 'line' ? getLength(new LineString(coordinates), options) : null;
        let angle = null;
        if (count > 2) {
            const [a, b, c] = coordinates.slice(-3);
            const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const bc = Math.hypot(b[0] - c[0], b[1] - c[1]);
            const ac = Math.hypot(c[0] - a[0], c[1] - a[1]);
            angle = (Math.acos((bc * bc + ab * ab - ac * ac) / (2 * bc * ab)) * 180) / Math.PI;
            if (isNaN(angle)) {
                angle = 0;
            }
        }
        this.lastSegmentLength = segment.toFixed(3);
        return { segment: segment, total: total, angle: angle };
    }

    /**
     * Keep the largest part of the last split as the edited geometry
     * @param {boolean} keepOthers - The other parts become new features, displayed until
     *                               the form is saved, or they are dropped
     * @returns {Array<import('ol/geom/Geometry.js').default>} The geometries of the other parts
     */
    applySplit(keepOthers) {
        const size = (geometry) => geometry.getType().includes('Polygon') ? geometry.getArea() : geometry.getLength();
        const parts = this._engine.lastSplit.slice().sort((a, b) => size(b) - size(a));
        if (parts.length < 2) {
            return [];
        }
        const [kept, ...created] = parts;
        if (keepOthers) {
            this._engine.setSplitParts(this._engine.splitParts.concat(created));
        }
        this._engine.setGeometry(kept);
        return created;
    }

    /**
     * Display the parts created by the splits
     * @param {Array<import('ol/geom/Geometry.js').default>} geometries - The parts
     */
    setSplitParts(geometries) {
        this._engine.setSplitParts(geometries);
    }

    get hasEditionLayers() {
        return 'editionLayers' in this._lizmap3.config;
    }

    get lastSegmentLength() {
        return this._lastSegmentLength;
    }

    set lastSegmentLength(lastSegmentLength) {
        lastSegmentLength = parseFloat(lastSegmentLength);
        if (this._lastSegmentLength !== lastSegmentLength) {
            this._lastSegmentLength = lastSegmentLength;

            mainEventDispatcher.dispatch('edition.lastSegmentLength');
        }
    }

    /**
     * The kind of snap shown on the cursor
     * @type {SnapIndicator|null}
     */
    get snapIndicator() {
        return this._engine.snapIndicator;
    }

    /**
     * Is a map event snapped by the snapping, depending on the edition tool
     * @param {import('ol/MapBrowserEvent.js').default} evt - The map event
     * @returns {boolean} The event is snapped
     */
    snapsEvent(evt) {
        return this._engine.snapsEvent(evt);
    }

    /**
     * Shows the kind of snap on the cursor, in both drawing mode and edit mode.
     * @param {SnapIndicator|null} snapIndicator - the kind of snap, null when nothing is snapped
     * @returns {void}
     */
    setSnapIndicator(snapIndicator) {
        this._engine.setSnapIndicator(snapIndicator);
    }

    /**
     * Set the style of the edit layer or of the split layer
     * @param {string} layer - edit or split
     * @param {import('ol/style/Style.js').StyleLike|import('ol/style/flat.js').FlatStyleLike} style - The style
     */
    setLayerStyle(layer, style) {
        const olLayer = layer === 'split' ? this._engine.splitLayer : this._engine.layer;
        olLayer.setStyle(style);
    }

    /**
     * Fetch editable features for given array of layer IDs
     * @param {Array} layerIds - Array of layer IDs
     * @param {Array} layerFeatures - filter on features
     */
    fetchEditableFeatures(layerIds, layerFeatures = []){
        if (Array.isArray(layerIds)){
            const fetchers = [];
            let layerIndex = 0;
            const layersNames = [];
            for (const layerId of layerIds) {
                // take layer name from requests, not from response, since response could be an empty array
                layersNames.push(this._lizmap3.getLayerConfigById(layerId)[0]);
                fetchers.push(fetch(globalThis['lizUrls'].editableFeatures,{
                    "method": "POST",
                    "body": new URLSearchParams({
                        repository: globalThis['lizUrls'].params.repository,
                        project: globalThis['lizUrls'].params.project,
                        layerId: layerId,
                        features: layerFeatures[layerIndex] ?? ''
                    })
                }).then(response => {
                    return response.json();
                }));

                layerIndex++;
            }

            layerIndex = 0;
            Promise.all(fetchers).then(responses => {
                const editableFeatures = [];
                for (const response of responses) {
                    if (response?.['success'] && response?.['status'] === 'restricted') {
                        for (const feature of response.features) {
                            editableFeatures.push(feature);
                        }

                        // Dispatch event only if there is a restriction
                        mainEventDispatcher.dispatch({
                            type: 'edition.editableFeatures',
                            properties: {
                                editableFeatures: editableFeatures,
                                layerName:layersNames[layerIndex]
                            }
                        });
                    }

                    layerIndex++;
                }
            });
        }
    }
}
