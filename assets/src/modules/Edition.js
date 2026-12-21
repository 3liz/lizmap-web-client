/**
 * @module modules/Edition.js
 * @name Edition
 * @copyright 2023 3Liz
 * @author DHONT René-Luc
 * @license MPL-2.0
 */

import { mainEventDispatcher } from '../modules/Globals.js';
import { createEnum } from './utils/Enums.js';
import WKT from 'ol/format/WKT.js';

/**
 * The kind of snap shown on the sketch geometry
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
 * The engine editing the geometry on the map.
 * Geometries are exchanged as WKT, in the map projection.
 * @typedef {object} EditionEngine
 * @property {function(): string|null} getGeometryWKT - The geometry being edited, null if there is none
 * @property {function(string): void} setGeometryWKT - Replace the geometry being edited
 * @property {function(): boolean} isDrawing - Is the user drawing a new geometry
 * @property {function(): boolean} isModifying - Can the user modify the geometry being edited
 * @property {function(): void} startDrawing - Start drawing a new geometry
 * @property {function(): void} stopDrawing - Stop drawing, the sketch is lost
 * @property {function(number=, number=): void} appendVertex - Add a vertex to the geometry being drawn
 */

/**
 * @class
 * @name Edition
 */
export default class Edition {

    /**
     * Create an edition instance
     * @param {object}   lizmap3   - The old lizmap object
     */
    constructor(lizmap3) {
        this._lizmap3 = lizmap3;

        this.drawFeatureActivated = false;
        this._layerId = undefined;
        this.layerGeometry = undefined;
        this.drawControl = undefined;
        this._lastSegmentLength = undefined;
        this._lastActiveVertex = null;
        this._drawingPaused = false;
        this._wkt = new WKT();

        /** @type {EditionEngine|null} */
        this._engine = null;
        // The engine may have been registered before this module was created
        if (lizmap3.editionEngine) {
            this.setEngine(lizmap3.editionEngine);
        }

        // OpenLayers 2 sketch geometry styles of the snap indicators
        this._snapIndicatorStyles = {
            // snapping to vertices/points
            [SnapIndicator.Vertex]: {
                graphicName: "square",
                pointRadius: 6,
                fill:false,
                strokeColor: "#FF7F00",
                strokeWidth: 3
            },
            // snapping to segments edges
            [SnapIndicator.Edge]: {
                graphicName: "circle",
                pointRadius: 6,
                fill:false,
                strokeColor: "#FF7F00",
                strokeWidth: 3
            },
            // snapping to intersections
            [SnapIndicator.Intersection]: {
                graphicName: "cross",
                pointRadius: 8,
                rotation: 45,
                fillColor: "#FF7F00",
                strokeColor: "#FF7F00",
                strokeWidth: 1,
                strokeOpacity: 1
            },
        };

        lizmap3.events.on({
            lizmapeditiondrawfeatureactivated: (properties) => {
                this.drawFeatureActivated = true;
                this.layerGeometry = properties.editionConfig.geometryType;
                this.drawControl = properties.drawControl;
                mainEventDispatcher.dispatch('edition.drawFeatureActivated');
            },
            lizmapeditiondrawfeaturedeactivated: () => {
                this.drawFeatureActivated = false;
                this.layerGeometry = undefined;
                this.lastSegmentLength = undefined;
                mainEventDispatcher.dispatch('edition.drawFeatureActivated');
            },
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

        mainEventDispatcher.addListener(()=>{
            if (this._lastActiveVertex) {
                this._lastActiveVertex.style = null;
                if (this._lastActiveVertex.layer) {
                    this._lastActiveVertex.layer.drawFeature(this._lastActiveVertex);
                }
                this._lastActiveVertex = null;
            }
        }, 'edition.feature.modified')
    }

    get layerId() {
        return this._layerId;
    }

    /**
     * Register the engine editing the geometry on the map
     * @param {EditionEngine} engine - The edition engine
     */
    setEngine(engine) {
        this._engine = engine;
    }

    /**
     * The geometry being edited, in the map projection, null if there is none
     * @type {Geometry|null}
     */
    get geometry() {
        const wkt = this._engine?.getGeometryWKT();
        return wkt ? this._wkt.readGeometry(wkt) : null;
    }

    /**
     * Replace the geometry being edited and update the form.
     * If the user is drawing, the drawing ends and the new geometry can be modified.
     * @param {Geometry} geometry - The new geometry, in the map projection
     */
    setGeometry(geometry) {
        this._drawingPaused = false;
        this._engine?.setGeometryWKT(this._wkt.writeGeometry(geometry));
    }

    /**
     * Is the user drawing a new geometry
     * @type {boolean}
     */
    get isDrawing() {
        return this._engine?.isDrawing() ?? false;
    }

    /**
     * Can the user modify the geometry being edited
     * @type {boolean}
     */
    get isModifying() {
        return this._engine?.isModifying() ?? false;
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
            this._engine.stopDrawing();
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
        if (!this.isDrawing && this.geometry === null) {
            this._engine.startDrawing();
        }
    }

    /**
     * Add a vertex to the geometry being drawn
     * @param {number[]} [coordinate] - The vertex in the map projection, the sketch point if not given
     */
    appendVertex(coordinate) {
        if (!this.isDrawing) {
            return;
        }
        if (coordinate) {
            this._engine.appendVertex(coordinate[0], coordinate[1]);
        } else {
            this._engine.appendVertex();
        }
    }

    get hasEditionLayers() {
        return 'editionLayers' in this._lizmap3.config;
    }

    get editLayer() {
        const editLayer = this._lizmap3.map.getLayersByName('editLayer');
        if (editLayer.length === 1) {
            return editLayer[0];
        } else {
            return undefined;
        }
    }

    get modifyFeatureControl(){
        const modifyFeatureCtrls = this._lizmap3.map.getControlsByClass('OpenLayers.Control.ModifyFeature');
        return (modifyFeatureCtrls.filter(ctrl => ctrl.layer.name === "editLayer"))[0];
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
     * The last modified vertex geometry
     * @type {object|null} - OpenLayers 2 feature representing the last modified vertex
     */
    get lastActiveVertex(){
        return this._lastActiveVertex;
    }

    /**
     * Shows the kind of snap on the sketch geometry, in both drawing mode and edit mode.
     * @param {SnapIndicator|null} snapIndicator - the kind of snap, null when nothing is snapped
     * @returns {void}
     */
    setSnapIndicator(snapIndicator) {
        this.setOL2SketchGeometryStyle(snapIndicator ? this._snapIndicatorStyles[snapIndicator] : null);
    }

    /**
     * Sets the style for sketch geometry, in both drawing mode and edit mode.
     * Setting an empty object restores the default style.
     * @param {object|null} style
     * @returns {void}
     */
    setOL2SketchGeometryStyle(style = {}){
        // draw mode
        if(this.drawControl?.active) {
            this.drawControl.handler.point.style = style;
        } else if (this.modifyFeatureControl?.active) {
            // edition mode
            // gets the current vertex, so that the geometry is modified only for the vertex being edited
            // while leaving all others in the default style
            const currentVertex = this.modifyFeatureControl.vertex;
            if( this._lastActiveVertex && this._lastActiveVertex != currentVertex) {
                // reset the style of the drawn vertex, since it has changed
                // (for example, the user has selected a different vertex to edit)
                this._lastActiveVertex.style = null
                if (this._lastActiveVertex.layer) {
                    this._lastActiveVertex.layer.drawFeature(this._lastActiveVertex);
                }
                this._lastActiveVertex = null;
            }

            // set the style of the current vertex and redraw it
            if (currentVertex){
                if (style) {
                    currentVertex.style = OpenLayers.Util.applyDefaults(
                        { ...style },
                        OpenLayers.Feature.Vector.style["default"]
                    );
                    // kep trace of the last vertex selected
                    this._lastActiveVertex = currentVertex;
                } else {
                    // Case where the user is still dragging, but the snap has disengaged
                    currentVertex.style = null;
                    this._lastActiveVertex = null;
                }
                // redraw vertex
                this.modifyFeatureControl.layer.drawFeature(currentVertex);
            }
        }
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
