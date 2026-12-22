/**
 * @module modules/Snapping.js
 * @name Snapping
 * @copyright 2023 3Liz
 * @license MPL-2.0
 */

import { Utils } from './Utils.js';
import { mainEventDispatcher } from '../modules/Globals.js';
import Edition, { SnapTarget } from './Edition.js';
import { DrawingSnapMode } from '../components/SnapSelector.js';
import { MapLayerLoadStatus, MapRootState } from './state/MapLayer.js';
import { TreeRootState } from './state/LayerTree.js';
import WFS from './WFS.js';
import { GeoJSON } from 'ol/format.js';
import { Vector as VectorSource } from 'ol/source.js';
import { Feature } from 'ol';
import { fromCircle } from 'ol/geom/Polygon.js';
import { Snap } from 'ol/interaction.js';
import {
    Circle as CircleGeom,
} from 'ol/geom.js';
import Digitizing from './Digitizing.js';

/**
 * The end points of a line
 * @param {LineString} line - The line
 * @returns {Array<Array<number[]>>} One segment of one coordinate per end point
 */
const lineEndPoints = (line) => {
    const coordinates = line.getCoordinates();
    return coordinates.length ? [[coordinates[0]], [coordinates[coordinates.length - 1]]] : [];
};

/**
 * Segmenters of the snap interaction keeping the points and the end points of the lines,
 * the nodes snapped by the OpenLayers 2 snapping control
 * @type {object}
 */
const END_POINT_SEGMENTERS = {
    Point: (geometry) => [[geometry.getCoordinates()]],
    MultiPoint: (geometry) => geometry.getCoordinates().map(coordinate => [coordinate]),
    LineString: (geometry) => lineEndPoints(geometry),
    MultiLineString: (geometry) => geometry.getLineStrings().flatMap(lineEndPoints),
    Polygon: () => [],
    MultiPolygon: () => [],
    Circle: () => [],
    GeometryCollection: (geometry) => geometry.getGeometries().flatMap(
        part => END_POINT_SEGMENTERS[part.getType()]?.(part) ?? []
    ),
};

/**
 * Snap interaction applied to the map events selected by a filter
 */
class FilteredSnap extends Snap {
    /**
     * Create the snap interaction
     * @param {object} options - The snap options
     * @param {function(MapBrowserEvent): boolean} filter - Is a map event snapped
     */
    constructor(options, filter) {
        super(options);
        this._filter = filter;
    }

    /**
     * Snap the map event if the filter selects it
     * @param {MapBrowserEvent} evt - The map event
     * @returns {boolean} The event propagates to the other interactions
     */
    handleEvent(evt) {
        if (!this._filter(evt)) {
            return true;
        }
        return super.handleEvent(evt);
    }
}

/**
 * @class
 * @name Snapping
 */
export default class Snapping {

    /**
     * Create a snapping instance
     * @param {object}        map          - The Lizmap map, an OpenLayers 10 map
     * @param {Edition}       edition      - The edition module
     * @param {MapRootState}  rootMapGroup - Root map group
     * @param {TreeRootState} layerTree    - Root tree layer group
     * @param {object}        lizmap3      - The old lizmap object
     * @param {Digitizing}    digitizing   - The digitizing module
     */
    constructor(map, edition, rootMapGroup, layerTree, lizmap3, digitizing) {

        this._map = map;
        this._edition = edition;
        this._rootMapGroup = rootMapGroup;
        this._layerTree = layerTree;
        this._lizmap3 = lizmap3;

        this._active = false;
        this._snapLayersRefreshable = false;

        this._maxFeatures = 1000;
        this._restrictToMapExtent = true;
        this._config = undefined;
        this._snapEnabled = {};
        this._snapToggled = {};
        this._snapLayers = [];
        this._snapOnStart = false;
        this._pendingMapReadyListener = null;
        this._wfsErrorNotified = false;
        // Delay before reloading the snap data after the map has moved
        this._refreshDelay = 500;
        this._refreshTimeout = null;

        this._digitizing = digitizing;
        this._snapOnDrawings = false;
        this._drawingSnapMode = null;

        // The features to snap on are stored in OpenLayers 10 sources:
        // the features of the snap layers, and the drawings (or their intersections)
        this._snapSource = new VectorSource();
        this._drawingsSnapSource = new VectorSource();

        // Snap interactions with the target they snap to, from the lowest priority to the highest,
        // see _createSnapInteractions
        this._snapInteractions = [];
        // Targets of the snapped interactions
        this._snapped = new Map();

        // The edition replaces its interactions: the snap interactions must stay
        // on top of them, to move the cursor before they handle it
        mainEventDispatcher.addListener(
            () => this._reorderSnapInteractions(),
            'edition.interactions.changed'
        );

        this._setSnapLayersRefreshable = () => {
            if(this._active){
                this.snapLayersRefreshable = true;
                // The snap data is restricted to the map extent and to a maximum
                // number of features: reload it for the new extent, otherwise
                // a snap activated on a wide extent (e.g. with snap_on_start)
                // keeps features far from the area the user zoomed to.
                clearTimeout(this._refreshTimeout);
                this._refreshTimeout = setTimeout(() => {
                    this._refreshTimeout = null;
                    if (this._active) {
                        this.getSnappingData();
                    }
                }, this._refreshDelay);
            }
        }

        this._setSnapLayersVisibility = () => {
            if(this._active){
                this._snapLayers.forEach((layer)=>{
                    this._snapEnabled[layer] = this.getLayerTreeVisibility(layer);
                })

                this._sortSnapLayers();
                const config = structuredClone(this._config);
                config.snap_layers = this._snapLayers;
                config.snap_enabled = this._snapEnabled;

                this.config = config;
                this.snapLayersRefreshable = true;

                // dispatch an event, it might be useful to know when the list of visible layer for snap changed
                mainEventDispatcher.dispatch('snapping.layer.visibility.changed');
            }
        }

        this._sortSnapLayers = () => {
            let snapLayers = [...this._snapLayers];
            let visibleLayers = [];
            for (let id in this._snapEnabled) {
                if(this._snapEnabled[id]){
                    let visibileLayer = snapLayers.splice(snapLayers.indexOf(id),1)
                    visibleLayers = visibleLayers.concat(visibileLayer)
                }
            }
            visibleLayers.sort();
            snapLayers.sort();
            this._snapLayers = visibleLayers.concat(snapLayers);
        }

        // Activate snap when a layer is edited
        mainEventDispatcher.addListener(
            () => {
                // Get snapping configuration for edited layer
                for (const editionLayer in this._lizmap3.config.editionLayers) {
                    if (this._lizmap3.config.editionLayers.hasOwnProperty(editionLayer)) {
                        if (this._lizmap3.config.editionLayers[editionLayer].layerId === this._edition.layerId){
                            const editionLayerConfig = this._lizmap3.config.editionLayers[editionLayer];
                            if (editionLayerConfig.hasOwnProperty('snap_layers') && editionLayerConfig.snap_layers.length > 0){

                                this._snapLayers = [...editionLayerConfig.snap_layers];
                                this._snapLayers.forEach((layer)=>{
                                    this._snapEnabled[layer] = this.getLayerTreeVisibility(layer);
                                })
                                this._snapLayers.forEach((layer)=>{
                                    // on init enable snap by default on visible layers
                                    this._snapToggled[layer] = this.getLayerTreeVisibility(layer);
                                })

                                // sorting of layers by name and put disabled layers on bottom of the list
                                this._sortSnapLayers();

                                this.config = {
                                    'snap_layers': this._snapLayers,
                                    'snap_enabled': this._snapEnabled,
                                    'snap_on_layers':this._snapToggled,
                                    'snap_vertices': (editionLayerConfig.hasOwnProperty('snap_vertices') && editionLayerConfig.snap_vertices === 'True') ? true : false,
                                    'snap_segments': (editionLayerConfig.hasOwnProperty('snap_segments') && editionLayerConfig.snap_segments === 'True') ? true : false,
                                    'snap_intersections': (editionLayerConfig.hasOwnProperty('snap_intersections') && editionLayerConfig.snap_intersections === 'True') ? true : false,
                                    'snap_vertices_tolerance': editionLayerConfig.hasOwnProperty('snap_vertices_tolerance') ? editionLayerConfig.snap_vertices_tolerance : 10,
                                    'snap_segments_tolerance': editionLayerConfig.hasOwnProperty('snap_segments_tolerance') ? editionLayerConfig.snap_segments_tolerance : 10,
                                    'snap_intersections_tolerance': editionLayerConfig.hasOwnProperty('snap_intersections_tolerance') ? editionLayerConfig.snap_intersections_tolerance : 10
                                };

                                this._snapOnStart = editionLayerConfig.hasOwnProperty('snap_on_start')
                                    && editionLayerConfig.snap_on_start === 'True';
                            }
                        }
                    }
                }

                if (this._config !== undefined){
                    // Configure snapping
                    this._createSnapInteractions();

                    // Listen to moveend event and to layers visibility changes to able data refreshing
                    this._map.on('moveend', this._setSnapLayersRefreshable);
                    this._rootMapGroup.addListener(
                        this._setSnapLayersVisibility,
                        ['layer.visibility.changed','group.visibility.changed']
                    );

                    // Auto-activate snapping if configured (snap_on_start).
                    // Legacy configs without the key do not auto-activate.
                    if (this._snapOnStart) {
                        this._activateWhenMapReady();
                    }
                }
            },
            'edition.formDisplayed'
        );

        // Clean snap when edition ends
        mainEventDispatcher.addListener(
            () => {
                // Remove pending map-ready listener if still waiting
                if (this._pendingMapReadyListener) {
                    this._rootMapGroup.removeListener(
                        this._pendingMapReadyListener, 'layer.load.status.changed'
                    );
                    this._pendingMapReadyListener = null;
                }
                clearTimeout(this._refreshTimeout);
                this._refreshTimeout = null;
                this.active = false;
                this._snapOnDrawings = false;
                this._snapSource.clear();
                this._drawingsSnapSource.clear();
                this.config = undefined;

                // Remove listener to moveend event to layers visibility event
                this._map.un('moveend', this._setSnapLayersRefreshable);
                this._rootMapGroup.removeListener(
                    this._setSnapLayersVisibility,
                    ['layer.visibility.changed','group.visibility.changed']
                )
            },
            'edition.formClosed'
        );
    }

    /**
     * Activate snapping only after all visible map layers have finished loading.
     * This prevents snap WFS requests from competing with map tile rendering
     * on QGIS Server, which can significantly slow down large projects.
     * @private
     */
    _activateWhenMapReady() {
        const visibleLayers = this._rootMapGroup.findMapLayers().filter(l => l.visibility);
        const stillLoading = visibleLayers.filter(
            l => l.loadStatus === MapLayerLoadStatus.Loading
              || l.loadStatus === MapLayerLoadStatus.Undefined
        );

        if (stillLoading.length === 0) {
            this.active = true;
            let previousMessage = document.getElementById('lizmap-snapping-message');
            if (previousMessage) previousMessage.remove();
            this._lizmap3.addMessage(lizDict['snapping.message.activated'] || 'Snapping has been automatically activated.', 'info', true, 7000).attr('id', 'lizmap-snapping-message');
        } else {
            const listener = () => {
                const remaining = this._rootMapGroup.findMapLayers().filter(
                    l => l.visibility
                      && (l.loadStatus === MapLayerLoadStatus.Loading
                       || l.loadStatus === MapLayerLoadStatus.Undefined)
                );
                if (remaining.length === 0) {
                    this._rootMapGroup.removeListener(listener, 'layer.load.status.changed');
                    this._pendingMapReadyListener = null;
                    this.active = true;
                    let previousMessage = document.getElementById('lizmap-snapping-message');
                    if (previousMessage) previousMessage.remove();
                    this._lizmap3.addMessage(lizDict['snapping.message.activated'] || 'Snapping has been automatically activated.', 'info', true, 7000).attr('id', 'lizmap-snapping-message');
                }
            };
            this._pendingMapReadyListener = listener;
            this._rootMapGroup.addListener(listener, 'layer.load.status.changed');
        }
    }

    /**
     * Log a WFS snap failure and surface a user-visible message, once per refresh batch.
     * Called from both the rejection and the "no valid FeatureCollection" path.
     * @param {string}              layerName - the layer whose WFS request failed
     * @param {Error|object|string}  detail    - the error or payload that triggered the notice
     * @private
     */
    _notifySnapWfsError(layerName, detail) {
        console.warn('Snapping: WFS request failed for layer', layerName, detail);
        if (this._wfsErrorNotified) return;
        this._wfsErrorNotified = true;
        const msg = lizDict['snapping.message.wfs_error']
            || 'Snapping: failed to load data for some layers — snap may be incomplete.';
        this._lizmap3.addMessage(msg, 'error', true, 7000);
    }

    getSnappingData () {
        // Empty snapping source first
        this._snapSource.clear();

        // Reset the once-per-refresh error notification flag so a new batch of
        // requests can re-surface a user-visible message if WFS still fails.
        this._wfsErrorNotified = false;

        // filter only visible layers and toggled layers on the the snap list
        const currentSnapLayers = this._snapLayers.filter(
            (layerId) => this._snapEnabled[layerId] && this._snapToggled[layerId]
        );

        // Request the map projection so QGIS Server reprojects server-side with full
        // PROJ accuracy (including datum grid shifts). This prevents the ~cm coordinate
        // drift that occurs when OL2 performs a client-side EPSG:4326 → map-projection
        // transform using a simplified Helmert approximation instead of an NTv2 grid.
        const mapProjection = this._map.getView().getProjection().getCode();
        const mapExtent = this._restrictToMapExtent ? this._map.getView().calculateExtent(this._map.getSize()) : null;
        const wfs = new WFS();
        const gFormat = new GeoJSON();

        for (const snapLayer of currentSnapLayers) {
            const layerConfigById = this._lizmap3.getLayerConfigById(snapLayer);
            if (!layerConfigById || !layerConfigById[0]) continue;

            const layerName = layerConfigById[0];
            const layerConf = this._lizmap3.config.layers[layerName];
            if (!layerConf) continue;

            // Resolve typename (same logic as getVectorLayerWfsUrl)
            let typeName = layerName.split(' ').join('_');
            if (layerConf.hasOwnProperty('shortname') && layerConf['shortname']) typeName = layerConf['shortname'];
            else if (layerConf.hasOwnProperty('typename') && layerConf['typename']) typeName = layerConf['typename'];

            const wfsOptions = {
                VERSION: '1.1.0',
                TYPENAME: typeName,
                SRSNAME: mapProjection,
                MAXFEATURES: this._maxFeatures,
            };

            // Apply existing layer filter if present (e.g. login-based filter)
            if (layerConf.hasOwnProperty('request_params') && layerConf['request_params'].hasOwnProperty('filter')) {
                const layerFilter = layerConf['request_params']['filter'];
                if (layerFilter) {
                    wfsOptions['EXP_FILTER'] = layerFilter.replace(layerName + ':', '');
                }
            }

            // Append CRS code so the server interprets the extent in the map projection
            if (mapExtent) {
                wfsOptions['BBOX'] = mapExtent.join(',') + ',' + mapProjection;
            }

            wfs.getFeature(wfsOptions).then(data => {
                if (!data || !Array.isArray(data.features)) {
                    // The WFS endpoint returned something (no rejection) but not a
                    // FeatureCollection — most likely an OGC ExceptionReport wrapped as
                    // JSON. Treat as a failure so the user sees that snap may be incomplete.
                    this._notifySnapWfsError(layerName, data);
                    return;
                }
                // Features are already in map projection — no client-side reprojection needed.
                const tfeatures = gFormat.readFeatures({
                    type: 'FeatureCollection',
                    features: data.features
                });
                this._snapSource.addFeatures(tfeatures);
            }).catch(err => {
                this._notifySnapWfsError(layerName, err);
            });
        }

        this.snapLayersRefreshable = false;
    }

    toggle(){
        this.active = !this._active;
    }
    /**
     * Getting the layer visibility from the layer tree state
     * @param   {string} layerId - the layer id
     * @returns {boolean} the layer visibility
     */
    getLayerTreeVisibility(layerId){
        let visible = false;
        let layerConfig = this._lizmap3.getLayerConfigById(layerId);

        if(layerConfig && layerConfig[0]) {
            try {
                visible = this._layerTree.getTreeLayerByName(layerConfig[0]).visibility
            } catch {
                visible = false
            }
        }
        return visible;
    }
    /**
     * Getting the layer tile or the layer name for snap layers list
     * @param   {string} layerId - the layer id
     * @returns {string} the layer title or layer name
     */
    getLayerTitle(layerId){
        let layerConfig = this._lizmap3.getLayerConfigById(layerId);
        if (layerConfig) {
            return layerConfig[1].title || layerConfig[1].name;
        }
        return "";
    }

    /**
     * Enable/disable snap on drawings and set
     * snap features accordingly
     * @param {Event} e - snap selection event
     * @returns {void}
     */
    setSnapOnDrawings(e){
        this.removeSnapDigitizingFeatures();
        this._snapOnDrawings = false;
        this._drawingSnapMode = null;
        if (e.active) {
            this._snapOnDrawings = true;
            this._drawingSnapMode = e.snapSelected;
            this.addSnapDigitizingFeatures();
        }
    }

    /**
     * Add features to digitizing snap layer
     * @fires Snapping#snappingDigitizingFeaturesAdded
     * @returns {void}
     */
    addSnapDigitizingFeatures(){
        this._drawingsSnapSource.clear();
        if (this._digitizing.featureDrawn?.length && this._snapOnDrawings) {
            // transfrom Circe gometry in Polygon
            const transformedFeatures = this._digitizing.featureDrawn.map((f)=>{
                if(f.getGeometry() instanceof CircleGeom) {
                    const polygonFromCircleGeom = fromCircle(f.getGeometry(), 128);
                    return new Feature(polygonFromCircleGeom);
                }

                return f;
            })

            // get snap features accordingly to snap type
            const featuresForSnap = this._drawingSnapMode === DrawingSnapMode.Intersections ?
                Utils.calculateGeometriesIntersections(transformedFeatures) : transformedFeatures;

            // add calculated features to snap on drawings source,
            // digitizing features are in map projection
            this._drawingsSnapSource.addFeatures(featuresForSnap);

            // dispatch event for external js customization purpose
            /**
             * @event snappingDigitizingFeaturesAdded
             */
            mainEventDispatcher.dispatch('snapping.digitizingFeatures.added');
        }
    }

    /**
     * Empty snap on drawings source
     * @returns {void}
     */
    removeSnapDigitizingFeatures(){
        this._drawingsSnapSource.clear();
    }

    /**
     * The features of the snap layers, in the map projection
     * @type {VectorSource}
     */
    get snapSource() {
        return this._snapSource;
    }

    /**
     * The drawings, or their intersections, to snap on, in the map projection
     * @type {VectorSource}
     */
    get drawingsSnapSource() {
        return this._drawingsSnapSource;
    }

    get snapEnabled(){
        return this._snapEnabled;
    }

    /**
     * Turn the snapping on a layer on or off
     * @param {string} layerId - The layer id
     */
    toggleSnapLayer(layerId){
        this._snapToggled[layerId] = !this._snapToggled[layerId];

        const config = structuredClone(this._config);
        config.snap_on_layers = this._snapToggled;

        this.config = config;
        this.snapLayersRefreshable = true;
    }

    get snapLayersRefreshable(){
        return this._snapLayersRefreshable;
    }

    set snapLayersRefreshable(refreshable) {
        this._snapLayersRefreshable = refreshable;
        mainEventDispatcher.dispatch('snapping.refreshable');
    }

    get active() {
        return this._active;
    }

    set active(active) {
        if (active === this._active) {
            return;
        }
        this._active = active;

        // (de)activate snap control
        if (this._active) {
            this.getSnappingData();
            this._addSnapInteractions();
            this.addSnapDigitizingFeatures();
        } else {
            // Disable refresh button when snapping is inactive
            this.snapLayersRefreshable = false;
            this._removeSnapInteractions();
        }

        mainEventDispatcher.dispatch('snapping.active');
    }

    get config() {
        return this._config;
    }

    set config(config) {
        this._config = config;

        mainEventDispatcher.dispatch('snapping.config');
    }

    /**
     * The snap interactions, from the highest priority to the lowest
     * @type {Snap[]}
     */
    get snapInteractions() {
        return this._snapInteractions.map(snap => snap.interaction).reverse();
    }

    /**
     * Create the snap interactions from the configuration of the edited layer.
     * The options keep the meaning they had with OpenLayers 2:
     * - snap_vertices snaps to the points and to the end points of the lines
     * - snap_intersections snaps to all the vertices, and to the intersections of the segments,
     *   of one feature or of two features
     * - snap_segments snaps to the segments
     * each one with its own tolerance. The drawings are snapped with a fixed tolerance.
     * The priority follows this order: when a snap interaction moves the cursor,
     * the next ones snap at the same place.
     * @private
     */
    _createSnapInteractions() {
        const active = this._active;
        this._removeSnapInteractions();

        const config = this._config;
        const tolerance = (value) => parseInt(value) || 10;
        // The snapping follows the edition tool
        const snapsEvent = (evt) => this._edition.snapsEvent(evt);
        // From the highest priority to the lowest
        const snaps = [];
        if (config.snap_vertices) {
            snaps.push({
                interaction: new FilteredSnap({
                    source: this._snapSource,
                    vertex: true,
                    edge: false,
                    pixelTolerance: tolerance(config.snap_vertices_tolerance),
                    segmenters: END_POINT_SEGMENTERS,
                }, snapsEvent),
                target: () => SnapTarget.Vertex,
            });
        }
        if (config.snap_intersections) {
            snaps.push({
                interaction: new FilteredSnap({
                    source: this._snapSource,
                    vertex: true,
                    edge: false,
                    pixelTolerance: tolerance(config.snap_intersections_tolerance),
                }, snapsEvent),
                target: () => SnapTarget.Vertex,
            });
            snaps.push({
                interaction: new FilteredSnap({
                    source: this._snapSource,
                    vertex: false,
                    edge: false,
                    intersection: true,
                    pixelTolerance: tolerance(config.snap_intersections_tolerance),
                }, snapsEvent),
                target: () => SnapTarget.Intersection,
            });
        }
        if (config.snap_segments) {
            snaps.push({
                interaction: new FilteredSnap({
                    source: this._snapSource,
                    vertex: false,
                    edge: true,
                    pixelTolerance: tolerance(config.snap_segments_tolerance),
                }, snapsEvent),
                target: () => SnapTarget.Segment,
            });
        }
        // The drawings, or their intersections when chosen in the snap selector
        snaps.push({
            interaction: new FilteredSnap({
                source: this._drawingsSnapSource,
                pixelTolerance: 10,
            }, snapsEvent),
            target: (evt) => {
                if (this._drawingSnapMode === DrawingSnapMode.Intersections) {
                    return SnapTarget.Intersection;
                }
                return evt.segment ? SnapTarget.Segment : SnapTarget.Vertex;
            },
        });

        // The interactions are added to the map from the lowest priority to the highest
        this._snapInteractions = snaps.reverse();
        for (const snap of this._snapInteractions) {
            snap.interaction.on('snap', (evt) => {
                this._snapped.set(snap, snap.target(evt));
                this._updateSnapTarget();
            });
            snap.interaction.on('unsnap', () => {
                this._snapped.delete(snap);
                this._updateSnapTarget();
            });
        }

        if (active) {
            this._addSnapInteractions();
        }
    }

    /**
     * Show the target of the snapped interaction with the highest priority
     * @private
     */
    _updateSnapTarget() {
        let target = null;
        for (const snap of this._snapInteractions) {
            if (this._snapped.has(snap)) {
                target = this._snapped.get(snap);
            }
        }
        this._edition.setSnapTarget(target);
    }

    /**
     * Add the snap interactions on top of the map interactions
     * @private
     */
    _addSnapInteractions() {
        for (const snap of this._snapInteractions) {
            this._map.addInteraction(snap.interaction);
        }
    }

    /**
     * Remove the snap interactions from the map
     * @private
     */
    _removeSnapInteractions() {
        for (const snap of this._snapInteractions) {
            this._map.removeInteraction(snap.interaction);
        }
        this._snapped.clear();
        this._edition.setSnapTarget(null);
    }

    /**
     * Put the snap interactions back on top of the map interactions
     * @private
     */
    _reorderSnapInteractions() {
        if (!this._active) {
            return;
        }
        for (const snap of this._snapInteractions) {
            this._map.removeInteraction(snap.interaction);
        }
        this._addSnapInteractions();
    }
}
