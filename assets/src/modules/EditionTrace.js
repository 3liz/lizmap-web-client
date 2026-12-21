/**
 * @module modules/EditionTrace.js
 * @name EditionTrace
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { mainEventDispatcher } from './Globals.js';
import Edition from './Edition.js';
import Snapping from './Snapping.js';
import {
    intersectLines,
    offsetPolyline,
    TraceGraph,
} from './utils/Tracing.js';

import { Feature } from 'ol';
import { LineString } from 'ol/geom.js';
import { Vector as VectorSource } from 'ol/source.js';
import { Vector as VectorLayer } from 'ol/layer.js';
import { Stroke, Style } from 'ol/style.js';
import { getLength } from 'ol/sphere.js';

/**
 * Default pixel tolerance to find the traced feature, when snapping has none
 * @type {number}
 */
const DEFAULT_TOLERANCE_PX = 10;

/**
 * Tracing for the edition, as the QGIS tracing digitizing tool.
 *
 * While drawing a line or a polygon, a vertex added on a feature loaded for
 * snapping becomes the trace start. Moving the cursor over the snapping features
 * previews the shortest route to it through their network, across the junctions
 * where they meet or cross, and the next click adds the traced vertices.
 * An offset distance in meters shifts the traced route: positive to the left
 * of the drawing direction, negative to the right.
 *
 * The preview is a sketch transform of the edition engine: the geometry being drawn
 * is displayed with the traced route between the trace start and the cursor.
 * When a vertex is added by a click, the trace start and the clicked vertex are
 * replaced by the traced route.
 * @class
 * @name EditionTrace
 */
export default class EditionTrace {

    /**
     * Create an edition trace instance
     * @param {object}   map      - The Lizmap map, an OpenLayers 10 map
     * @param {Edition}  edition  - The edition module
     * @param {Snapping} snapping - The snapping module, providing the traced features
     * @param {object}   lizmap3  - The old lizmap object
     */
    constructor(map, edition, snapping, lizmap3) {
        this._map = map;
        this._edition = edition;
        this._snapping = snapping;
        this._lizmap3 = lizmap3;

        this._active = false;
        this._offset = 0;
        // Last fixed vertex the trace starts from, see _createAnchor
        this._anchor = null;
        // Traced path previewed between the anchor and the cursor
        this._preview = null;
        // Paths of the snapping features and their network, built on demand
        this._paths = null;
        this._graph = null;
        // The missing snapping features message is displayed once per activation
        this._noFeatureNotified = false;

        this._guideFeature = new Feature();
        this._guideLayer = new VectorLayer({
            source: new VectorSource({ features: [this._guideFeature] }),
            visible: false,
            style: new Style({
                stroke: new Stroke({
                    color: 'rgba(255, 111, 0, 0.9)',
                    width: 3,
                    lineDash: [10, 10],
                }),
            }),
            properties: { name: 'editiontracelayer' },
        });
        map.addToolLayer(this._guideLayer);

        // Rebuild the paths and their network when the snapping features change
        const resetPaths = () => {
            this._paths = null;
            this._graph = null;
        };
        const snapSource = this._snapping.snapSource;
        snapSource.on('addfeature', resetPaths);
        snapSource.on('removefeature', resetPaths);
        snapSource.on('clear', resetPaths);

        // Preview the traced route in the geometry being drawn
        this._edition.engine.sketchTransform = (coordinates) => this._previewTransform(coordinates);

        mainEventDispatcher.addListener(
            (evt) => this._onVertexAdded(evt.byClick),
            'edition.sketch.vertexAdded'
        );

        mainEventDispatcher.addListener(
            () => {
                if (this._edition.drawFeatureActivated) {
                    this._dropAnchor();
                } else {
                    this.active = false;
                }
                this._dispatchChange();
            },
            'edition.drawFeatureActivated'
        );

        // Snapping is stopped and its configuration removed when the edition form is closed
        mainEventDispatcher.addListener(
            () => {
                if (!this._snapping.active) {
                    this.active = false;
                }
            },
            'snapping.active'
        );
        mainEventDispatcher.addListener(
            () => {
                if (this._active && !this.available) {
                    this.active = false;
                }
            },
            'snapping.config'
        );
    }

    /**
     * Can tracing be used: a line or polygon is being drawn and snapping is configured
     * @type {boolean}
     */
    get available() {
        return this.unavailableReason === null;
    }

    /**
     * Why tracing can not be used now
     * @type {string|null} the locale key of the reason, null if tracing can be used
     */
    get unavailableReason() {
        const config = this._snapping.config;
        if (config === undefined) {
            return 'edition.trace.unavailable.snapping';
        }
        if (!['line', 'polygon'].includes(this._editedGeometryType())) {
            return 'edition.trace.unavailable.geometry';
        }
        if (!this._edition.drawFeatureActivated) {
            return 'edition.trace.unavailable.drawing';
        }
        const enabledLayers = (config.snap_layers ?? []).filter(
            layerId => config.snap_enabled?.[layerId] && config.snap_on_layers?.[layerId]
        );
        if (enabledLayers.length === 0) {
            return 'edition.trace.unavailable.nolayer';
        }
        return null;
    }

    /**
     * Toggle tracing, or explain why it can not be used
     */
    toggle() {
        const reason = this.unavailableReason;
        if (reason !== null && !this._active) {
            this._lizmap3.addMessage(EditionTrace.translate(reason), 'info', true, 7000);
            return;
        }
        this.active = !this._active;
    }

    /**
     * Translate a tracing locale key, with the English text as fallback
     * for the languages not translated yet
     * @param {string} key - the locale key
     * @returns {string} the translated text
     */
    static translate(key) {
        const fallbacks = {
            'edition.geom.trace': 'Trace along the snapping features',
            'edition.trace.offset': 'Trace offset in meters',
            'edition.trace.offset.help': 'Offset in meters: positive to the left of the drawing direction, negative to the right',
            'edition.trace.unavailable.snapping': 'Tracing follows the snapping features: no snapping layer is configured for this layer.',
            'edition.trace.unavailable.geometry': 'Tracing is available for line and polygon layers.',
            'edition.trace.unavailable.drawing': 'Tracing is available while drawing a new geometry. Use "Restart drawing" to draw the geometry again.',
            'edition.trace.unavailable.nolayer': 'Tracing follows the snapping features: enable at least one visible snapping layer.',
            'edition.trace.nofeature': 'No snapping feature is loaded to trace: show a snapping layer or refresh the snapping data.',
        };
        return globalThis.lizDict?.[key] || fallbacks[key] || key;
    }

    /**
     * Geometry type of the edited layer, also known when no geometry is drawn
     * @returns {string|undefined} point, line, polygon or undefined
     * @private
     */
    _editedGeometryType() {
        if (this._edition.layerGeometry) {
            return this._edition.layerGeometry;
        }
        const editionLayers = this._lizmap3.config?.editionLayers ?? {};
        for (const editionLayer of Object.values(editionLayers)) {
            if (editionLayer.layerId === this._edition.layerId) {
                return editionLayer.geometryType;
            }
        }
        return undefined;
    }

    /**
     * Is tracing active
     * @type {boolean}
     */
    get active() {
        return this._active;
    }

    /**
     * Activate or deactivate tracing. Activating it starts snapping, which loads the traced features.
     * @type {boolean}
     */
    set active(active) {
        active = !!active && this.available;
        if (active === this._active) {
            return;
        }
        this._active = active;
        this._dropAnchor();
        if (active) {
            this._noFeatureNotified = false;
            if (!this._snapping.active) {
                this._snapping.active = true;
            }
        }
        this._edition.engine.refreshSketch();
        this._dispatchChange();
    }

    /**
     * The offset distance in meters: positive to the left of the drawing direction, negative to the right
     * @type {number}
     */
    get offset() {
        return this._offset;
    }

    /**
     * Set the offset distance in meters
     * @type {number}
     */
    set offset(offset) {
        const value = parseFloat(offset);
        this._offset = isNaN(value) ? 0 : value;
        this._edition.engine.refreshSketch();
        this._dispatchChange();
    }

    /**
     * Display the geometry being drawn with the traced route between the trace start and the cursor
     * @param {Array<number[]>} coordinates - The fixed vertices followed by the cursor position
     * @returns {Array<number[]>} The coordinates to display
     * @private
     */
    _previewTransform(coordinates) {
        const anchor = this._anchor;
        if (!this._active || !anchor) {
            return coordinates;
        }
        if (anchor.index > coordinates.length - 1) {
            // The trace start has been removed
            this._dropAnchor();
            return coordinates;
        }
        if (anchor.index !== coordinates.length - 2) {
            // The trace start is not followed by the cursor: a vertex is being added
            // or the drawing finishes, the preview is kept for the added vertex
            return coordinates;
        }

        this._preview = null;
        const cursor = coordinates[coordinates.length - 1];
        const graph = this._getGraph();
        const tolerance = this._tolerance();
        if (anchor.graph !== graph) {
            // The snapping features changed: locate the trace start on their new network
            anchor.graph = graph;
            anchor.location = graph.locate(anchor.raw, tolerance);
            anchor.tree = null;
        }
        const target = anchor.location ? graph.locate([cursor[0], cursor[1]], tolerance) : null;
        if (target) {
            // One shortest path search per trace start, the routes to the cursor are read from it
            anchor.tree ??= graph.shortestPathTree(anchor.location);
        }
        const traced = target ? graph.route(anchor.tree, target) : null;
        if (!traced || traced.coords.length < 2) {
            this._drawGuide(null);
            return coordinates;
        }

        const offsetPath = this._offsetPath(traced);

        // Join with the previous traced part
        if (anchor.lastSegment) {
            const corner = intersectLines(anchor.lastSegment, [offsetPath[0], offsetPath[1]]);
            const first = traced.segments[0];
            const maxJoin = 5 * Math.abs(this._offset * this._mapUnitsPerMeter(first.path, first.segment));
            if (corner && Math.hypot(corner[0] - anchor.original[0], corner[1] - anchor.original[1]) <= maxJoin) {
                offsetPath[0] = corner;
            } else {
                offsetPath[0] = anchor.original;
            }
        }

        this._preview = {
            graph: graph,
            location: target,
            offsetPath: offsetPath,
        };
        this._drawGuide(offsetPath);
        return coordinates.slice(0, anchor.index).concat(offsetPath);
    }

    /**
     * A vertex has been added: by a click, the previewed traced route replaces the trace start
     * and the clicked vertex, then the last vertex becomes the next trace start
     * @param {boolean} byClick - The vertex has been added by a click, not from its coordinates
     * @private
     */
    _onVertexAdded(byClick) {
        if (!this._active) {
            return;
        }
        const vertices = this._edition.sketchVertices;
        const fixedIndex = vertices.length - 1;
        const preview = this._preview;
        const anchor = this._anchor;
        this._preview = null;
        this._drawGuide(null);
        if (fixedIndex < 0) {
            this._anchor = null;
            return;
        }

        if (byClick && preview && anchor && anchor.index === fixedIndex - 1) {
            const offsetPath = preview.offsetPath;
            const coordinates = vertices.slice(0, anchor.index).concat(offsetPath);
            // No preview while the vertices are replaced
            this._anchor = null;
            this._edition.engine.replaceSketchVertices(coordinates);

            // The next trace starts where this one ends on the network
            const end = offsetPath[offsetPath.length - 1];
            this._anchor = {
                index: coordinates.length - 1,
                original: end,
                raw: preview.location.coord,
                graph: preview.graph,
                location: preview.location,
                tree: null,
                lastSegment: [offsetPath[offsetPath.length - 2], end],
            };
        } else {
            this._anchor = this._createAnchor(fixedIndex, vertices[fixedIndex]);
            if (!this._anchor && byClick) {
                this._notifyMissingFeatures();
            }
        }
    }

    /**
     * Tell once per activation that no snapping feature is loaded to trace
     * @private
     */
    _notifyMissingFeatures() {
        if (this._noFeatureNotified || this._getPaths().length > 0) {
            return;
        }
        this._noFeatureNotified = true;
        this._lizmap3.addMessage(EditionTrace.translate('edition.trace.nofeature'), 'info', true, 7000);
    }

    /**
     * Create a trace start from a fixed vertex lying on snapping features
     * @param {number}   index  - The index of the vertex in the geometry being drawn
     * @param {number[]} vertex - The vertex
     * @returns {object|null} the trace start, null if the vertex is not on a feature
     * @private
     */
    _createAnchor(index, vertex) {
        if (!vertex) {
            return null;
        }
        const coord = [vertex[0], vertex[1]];
        const graph = this._getGraph();
        const location = graph.locate(coord, this._tolerance());
        if (!location) {
            return null;
        }
        return {
            index: index,
            original: coord,
            raw: location.coord,
            graph: graph,
            location: location,
            tree: null,
            lastSegment: null,
        };
    }

    /**
     * Get the network of the snapping feature paths
     * @returns {TraceGraph} the network
     * @private
     */
    _getGraph() {
        if (this._graph === null) {
            this._graph = new TraceGraph(this._getPaths());
        }
        return this._graph;
    }

    /**
     * Forget the trace start and the preview
     * @private
     */
    _dropAnchor() {
        this._anchor = null;
        this._preview = null;
        this._drawGuide(null);
    }

    /**
     * Offset a traced route with the offset distance
     * @param {{coords: number[][], segments: Array<{path: object, segment: number}>}} traced - the traced
     *        coordinates and the path segment of each traced segment
     * @returns {number[][]} the offset route
     * @private
     */
    _offsetPath(traced) {
        if (this._offset === 0) {
            return traced.coords.map(coord => [coord[0], coord[1]]);
        }
        const distances = traced.segments.map(
            ({ path, segment }) => this._offset * this._mapUnitsPerMeter(path, segment)
        );
        return offsetPolyline(traced.coords, distances);
    }

    /**
     * Map units per meter in the offset direction of a path segment,
     * consistent with the geodesic segment length displayed by the edition.
     * The scale is measured perpendicular to the segment, the offset direction,
     * because it differs from the scale along the segment in a geographic projection
     * and, slightly, in EPSG:3857.
     * The probe is centered on the middle of the segment and spans about 100 pixels.
     * The scale is cached on the path, rebuilt when the snapping features change.
     * @param {object} path    - the path
     * @param {number} segment - the segment index
     * @returns {number} the map units per meter
     * @private
     */
    _mapUnitsPerMeter(path, segment) {
        path.scales ??= [];
        if (path.scales[segment] !== undefined) {
            return path.scales[segment];
        }
        const a = path.points[segment];
        const b = path.points[(segment + 1) % path.points.length];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const planar = Math.hypot(dx, dy);
        let scale = 1;
        if (planar > 0) {
            const view = this._map.getView();
            const halfProbe = 50 * view.getResolution();
            const nx = -dy / planar;
            const ny = dx / planar;
            const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            const geodesic = getLength(new LineString([
                [middle[0] - nx * halfProbe, middle[1] - ny * halfProbe],
                [middle[0] + nx * halfProbe, middle[1] + ny * halfProbe],
            ]), { projection: view.getProjection() });
            if (geodesic > 0) {
                scale = 2 * halfProbe / geodesic;
            }
        }
        path.scales[segment] = scale;
        return scale;
    }

    /**
     * Tolerance in map units to find the traced feature
     * @returns {number} the tolerance
     * @private
     */
    _tolerance() {
        const pixels = parseFloat(this._snapping.config?.snap_segments_tolerance) || DEFAULT_TOLERANCE_PX;
        return pixels * this._map.getView().getResolution();
    }

    /**
     * Get the paths (lines and rings) of the snapping features
     * @returns {Array<{points: number[][], closed: boolean}>} the paths
     * @private
     */
    _getPaths() {
        if (this._paths === null) {
            this._paths = [];
            for (const feature of this._snapping.snapSource.getFeatures()) {
                const geometry = feature.getGeometry();
                if (geometry) {
                    this._collectPaths(geometry, this._paths);
                }
            }
        }
        return this._paths;
    }

    /**
     * Collect the paths of a geometry
     * @param {import('ol/geom/Geometry.js').default} geometry - The geometry
     * @param {Array} paths - The array to fill
     * @private
     */
    _collectPaths(geometry, paths) {
        switch (geometry.getType()) {
            case 'LineString':
            case 'LinearRing': {
                const points = geometry.getCoordinates().map(c => [c[0], c[1]]);
                let closed = geometry.getType() === 'LinearRing';
                const first = points[0];
                const last = points[points.length - 1];
                if (points.length > 2 && first[0] === last[0] && first[1] === last[1]) {
                    closed = true;
                    points.pop();
                }
                if (points.length > 1) {
                    paths.push({ points: points, closed: closed });
                }
                break;
            }
            case 'Polygon':
                for (const ring of geometry.getLinearRings()) {
                    this._collectPaths(ring, paths);
                }
                break;
            case 'MultiLineString':
                for (const line of geometry.getLineStrings()) {
                    this._collectPaths(line, paths);
                }
                break;
            case 'MultiPolygon':
                for (const polygon of geometry.getPolygons()) {
                    this._collectPaths(polygon, paths);
                }
                break;
            case 'GeometryCollection':
                for (const part of geometry.getGeometries()) {
                    this._collectPaths(part, paths);
                }
                break;
        }
    }

    /**
     * Draw the previewed traced path
     * @param {number[][]|null} coords - the path to draw, null to hide it
     * @private
     */
    _drawGuide(coords) {
        if (!coords || coords.length < 2) {
            this._guideLayer.setVisible(false);
            return;
        }
        this._guideFeature.setGeometry(new LineString(coords));
        this._guideLayer.setVisible(true);
    }

    /**
     * Dispatch the change event
     * @private
     */
    _dispatchChange() {
        /**
         * @event editionTraceChanged
         * @type {object}
         * @property {string} type - edition.trace.changed
         */
        mainEventDispatcher.dispatch('edition.trace.changed');
    }
}
