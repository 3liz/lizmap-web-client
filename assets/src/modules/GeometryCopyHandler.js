/**
 * @module modules/GeometryCopyHandler.js
 * @name GeometryCopyHandler
 * @copyright 2024 3Liz
 * @license MPL-2.0
 */

import { mainLizmap, mainEventDispatcher } from './Globals.js';
import FeaturePickerPopup from './FeaturePickerPopup.js';
import { Utils } from './Utils.js';
import Edition from './Edition.js';
import { Feature } from 'ol';
import { Circle as CircleGeom } from 'ol/geom.js';
import { WKT } from 'ol/format.js';
import { fromCircle } from 'ol/geom/Polygon.js';

/**
 * Handles geometry copy workflow
 * @class
 */
export default class GeometryCopyHandler {
    /**
     * Create the geometry copy handler
     * @param {object}  map     - The Lizmap map, an OpenLayers 10 map
     * @param {object}  ol2Map  - The OpenLayers 2 map, receiving the clicks while editing
     * @param {Edition} edition - The Lizmap edition instance
     */
    constructor(map, ol2Map, edition) {
        this._map = ol2Map;
        this._edition = edition;
        this._active = false;
        this._featurePickerPopup = new FeaturePickerPopup(map);

        // Deactivate copy mode when the edition form is closed:
        // the edition does not resume a paused drawing once the form is closed
        mainEventDispatcher.addListener(() => {
            if (this._active) {
                this.deactivate();
            }
        }, 'edition.formClosed');

        // Deactivate copy mode when the drawing restarts:
        // the drawing is active again, so it is not resumed
        mainEventDispatcher.addListener(()=>{
            this.deactivate();
        },'lizmap-edition-restart-drawing');
    }

    /**
     * Activate copy mode
     */
    activate() {
        if (this._active) {
            return;
        }

        this._active = true;

        // Pause drawing to prevent creating vertices on map click
        this._edition.pauseDrawing();

        // Change cursor
        $('#map').css('cursor', 'crosshair');
        $('#newOlMap').css('cursor', 'crosshair');

        // Register click handler
        this._map.events.register('click', this, this._onMapClick);

        // Dispatch event
        mainEventDispatcher.dispatch({
            type: 'geometryCopy.activated'
        });
    }

    /**
     * Deactivate copy mode
     */
    deactivate() {
        if (!this._active) return;

        this._active = false;

        // Resume drawing if it was paused and no geometry has been copied
        this._edition.resumeDrawing();

        // Reset cursor
        $('#map').css('cursor', 'default');
        $('#newOlMap').css('cursor', '');

        this._map.events.unregister('click', this, this._onMapClick);

        // Hide popup if open
        this._featurePickerPopup.hide();

        // Dispatch event
        mainEventDispatcher.dispatch({
            type: 'geometryCopy.deactivated'
        });
    }

    /**
     * Handle map click
     * @param {object} event - Map click event
     */
    _onMapClick(event) {
        const position = event.xy;
        const coordinate = this._map.getLonLatFromPixel(position);

        // Query features at this position
        this._queryFeaturesAtPosition(coordinate, position);
    }

    /**
     * Query all visible map layers and the digitizing layer
     * to retrieve features suitable for copying.
     * Show feature selection popup accordingly or inform the user
     * if no suitable feature has been identified.
     * @param {object} coordinate - Lon/lat coordinate
     * @param {object} pixelPosition - Pixel position
     * @returns {Promise<void>}
     */
    async _queryFeaturesAtPosition(coordinate, pixelPosition) {
        // Close any existing popup before opening a new one
        this._featurePickerPopup.hide();

        // get digitizing features
        const digitizingFeatures = this._getDigitizingFeatures(pixelPosition);

        // Get all visible layers from mainLizmap state
        let candidateLayers = mainLizmap.state.rootMapGroup.findMapLayers()
            .toSorted((a, b) => b.layerOrder - a.layerOrder);

        // Only request visible layers
        candidateLayers = candidateLayers.filter(layer => layer.visibility);

        // Only request layers with 'popup' checked (queryable layers)
        candidateLayers = candidateLayers.filter(layer => {
            const layerCfg = layer.layerConfig;
            return layerCfg && layerCfg.popup;
        });

        // QGIS Server only returns geometries in GetFeatureInfo when the layer
        // is published as WFS. Layers that are popup-enabled but not WFS-
        // published return popup HTML without the geometry hidden input, so we
        // would silently skip every feature. Filter them out up front.
        const wfsLayerNames = this._getWfsLayerNames();
        candidateLayers = candidateLayers.filter(layer => {
            const layerName = layer.wmsName || layer.name;
            return wfsLayerNames.has(layerName);
        });
        // if no candidate layers or digitized elements are present, notify the user
        if(!candidateLayers.length && !digitizingFeatures.length) {
            this._notify(
                lizDict['edition.geom.copyPaste.noCopyableLayers']
                || 'No copyable digitizing features or map layers found. Map layers must be visible, popup-enabled and published as WFS to copy their geometries.',
                'info'
            );

            return;
        }
        const mapFeatures = await this._getMapFeatures(candidateLayers, pixelPosition);
        if (!digitizingFeatures.length && !mapFeatures.length) {
            this._notify(
                lizDict['edition.geom.copyPaste.noCompatibleFeatures']
                || 'No compatible features found at this location',
                'info'
            );

            return;
        } else {
            this._showFeaturePicker([...mapFeatures,...digitizingFeatures], pixelPosition);
        }
    }

    /**
     * Query all visible layers for features at position via WMS GetFeatureInfo
     * @param {Array<any>} candidateLayers - list of candidate layers
     * @param {object} pixelPosition - Pixel position
     * @returns {Promise<Array>} - Array of informations for popup display
     */
    async _getMapFeatures(candidateLayers, pixelPosition) {

        if(!candidateLayers.length) return [];

        const layersNames = [];
        const layersStyles = [];
        const filterTokens = [];
        const legendOn = [];
        const legendOff = [];

        for (const layer of candidateLayers) {
            const layerWmsParams = layer.wmsParameters;
            layersNames.push(layerWmsParams['LAYERS']);
            layersStyles.push(layerWmsParams['STYLES']);
            if ('FILTERTOKEN' in layerWmsParams) {
                filterTokens.push(layerWmsParams['FILTERTOKEN']);
            }
            if ('LEGEND_ON' in layerWmsParams) {
                legendOn.push(layerWmsParams['LEGEND_ON']);
            }
            if ('LEGEND_OFF' in layerWmsParams) {
                legendOff.push(layerWmsParams['LEGEND_OFF']);
            }
        }

        // Get map dimensions and extent from OL2 map
        const mapSize = this._map.getSize();
        const extent = this._map.getExtent();
        const projection = this._map.getProjection();

        // consider axis orientation for WMS getFeatureInfo request
        // assumes that the old ol2 map is rendered with the same crs of the new ol map
        const axisOrientation = mainLizmap.map.getView().getProjection().getAxisOrientation();

        // get bbox parameter
        const bbox = axisOrientation == 'neu' ?
            [extent.bottom, extent.left, extent.top, extent.right] : [extent.left, extent.bottom, extent.right, extent.top];

        const wmsParams = {
            QUERY_LAYERS: layersNames.join(','),
            LAYERS: layersNames.join(','),
            STYLE: layersStyles.join(','),
            INFO_FORMAT: 'text/html',
            CRS: projection,
            BBOX: bbox,
            WIDTH: mapSize.w,
            HEIGHT: mapSize.h,
            FEATURE_COUNT: 100,
            I: Math.round(pixelPosition.x),
            J: Math.round(pixelPosition.y),
            FI_POINT_TOLERANCE: 25,
            FI_LINE_TOLERANCE: 10,
            FI_POLYGON_TOLERANCE: 5,
            WITH_DISPLAY_NAME: 'true'
        };

        if (filterTokens.length) {
            wmsParams.FILTERTOKEN = filterTokens.join(';');
        }
        if (legendOn.length) {
            wmsParams.LEGEND_ON = legendOn.join(';');
        }
        if (legendOff.length) {
            wmsParams.LEGEND_OFF = legendOff.join(';');
        }

        $('#newOlMap').css('cursor', 'wait');

        try {
            // Use fetchHTML to get the standard Lizmap popup HTML response
            const response = await Utils.fetchHTML(globalThis['lizUrls'].wms, {
                method: "POST",
                body: new URLSearchParams({
                    repository: globalThis['lizUrls'].params.repository,
                    project: globalThis['lizUrls'].params.project,
                    SERVICE: 'WMS',
                    REQUEST: 'GetFeatureInfo',
                    VERSION: '1.3.0',
                    ...wmsParams
                })
            })
            $('#newOlMap').css('cursor', 'crosshair');

            return this._handleWMSResponse(response)
        } catch {
            $('#newOlMap').css('cursor', 'crosshair');
            this._notify(
                lizDict['edition.geom.copyPaste.queryError']
                || 'Error querying features',
                'error'
            );
            return [];
        }
    }

    /**
     * Gets the digitized features at pixelPosition and
     * filters them according to the current edition geometry type.
     * Circles are converted to polygons.
     * @param {object} pixelPosition - Pixel position
     * @returns {Array<any>} - Array of informations for popup display
     */
    _getDigitizingFeatures(pixelPosition){
        let digitizingFeatures = [];

        if(mainLizmap.digitizing?.featureDrawn) {
            const editingGeometryType = this._getEditingGeometryType();
            const features = mainLizmap.map.getFeaturesAtPixel([pixelPosition.x,pixelPosition.y],{
                // set proper hit tolerance
                hitTolerance: 10,
                // filter only digitizing features
                layerFilter: (layer)=> {
                    return layer === mainLizmap.digitizing.drawLayer;
                }
            })

            if (features) {
                digitizingFeatures = features.filter((digitizingFeature) => {
                    // filter geometry to match the edition geometry
                    const geometryType = digitizingFeature.getGeometry().getType();
                    return editingGeometryType &&
                        this._geometryTypesMatch(geometryType == 'Circle' ? 'Polygon' : geometryType, editingGeometryType);
                }).map((digitizingFeature) => {
                    const geometry = digitizingFeature.getGeometry();
                    // transform circles into polygons
                    if (geometry instanceof CircleGeom) {
                        return fromCircle(geometry, 128);
                    }
                    // Copy the coordinates only: the digitizing keeps its measure overlay,
                    // attached to the map, in the geometry properties
                    const copy = geometry.clone();
                    copy.getKeys().forEach(key => copy.unset(key, true));
                    return copy;
                }).map((geometry, i) => {
                    const geometryType = geometry.getType();
                    const name = geometryType == 'LineString' ? 'Line' : geometryType;
                    return {
                        layerName: lizDict['edition.geom.copyPaste.digitizinLayerName'],
                        layerId: `drawings`,
                        featureLabel: `${name} ${i + 1}`,
                        geometryType: geometryType,
                        geometry: geometry,
                    }
                });
            }
        }

        return digitizingFeatures;
    }

    /**
     * Get WFS-published layer names from the project configuration.
     * @returns {Set<string>} Set of WFS layer names
     */
    _getWfsLayerNames() {
        const wfsFeatureTypes = mainLizmap.initialConfig?.vectorLayerFeatureTypeList || [];
        return new Set(wfsFeatureTypes.map(ft => ft.Name));
    }

    /**
     * Show a status message for the copy workflow. Replaces any previous
     * copy-workflow message so they do not stack up across clicks, and
     * auto-dismisses after a short delay.
     * @param {string} message - Message to display
     * @param {string} type - Message type (info, error, success)
     */
    _notify(message, type) {
        $('#lizmap-copy-geometry-message').remove();
        const $msg = lizMap.addMessage(message, type, true);
        $msg.attr('id', 'lizmap-copy-geometry-message');
        window.setTimeout(() => {
            $msg.remove();
        }, 5000);
    }

    /**
     * Handle WMS GetFeatureInfo HTML response
     * @param {string} htmlResponse - HTML response from WMS GetFeatureInfo
     * @returns {Array<any>} - Array of informations for popup display
     */
    _handleWMSResponse(htmlResponse) {
        const features = [];

        // Get current editing layer's geometry type for filtering
        const editingGeometryType = this._getEditingGeometryType();

        const wktFormat = new WKT();

        // Parse HTML response
        const $html = $('<div>').html(htmlResponse);
        const $featureDivs = $html.find('.lizmapPopupSingleFeature');

        $featureDivs.each((index, featureDiv) => {
            try {
                const $featureDiv = $(featureDiv);

                // Extract layer name from lizmapPopupTitle
                const layerName = $featureDiv.find('.lizmapPopupTitle').text().trim() || 'Unknown Layer';

                // Extract layer ID and feature ID from data attributes
                const layerId = $featureDiv.attr('data-layer-id') || '';
                const featureId = $featureDiv.attr('data-feature-id') || 'Unknown';
                // Feature display name, from the QGIS layer display expression
                const displayName = $featureDiv.attr('data-feature-display-name') || '';

                // Extract geometry WKT from hidden input
                const geometryWKT = $featureDiv.find('.lizmap-popup-layer-feature-geometry').val();

                if (!geometryWKT) {
                    return;
                }

                // The WKT is in the map projection, used by the GetFeatureInfo request
                const geometry = wktFormat.readGeometry(geometryWKT);

                if (!geometry) {
                    return;
                }

                const geometryType = geometry.getType();

                // Filter by geometry type - only add features that match the editing layer's geometry type
                if (editingGeometryType && !this._geometryTypesMatch(geometryType, editingGeometryType)) {
                    return;
                }

                features.push({
                    layerName: layerName,
                    layerId: layerId,
                    featureLabel: displayName || featureId,
                    geometryType: geometryType,
                    geometry: geometry,
                });
            } catch {
                // Silently skip features that fail to parse
            }
        });

        return features;
    }

    /**
     * Show feature picker popup
     * @param {Array} features - Array of features
     * @param {object} pixelPosition - Pixel position
     */
    _showFeaturePicker(features, pixelPosition) {
        this._featurePickerPopup.show(
            features,
            pixelPosition,
            (selectedFeature) => {
                this._onFeatureSelected(selectedFeature);
            }
        );
    }

    /**
     * Handle feature selection from popup
     * @param {object} featureData - Selected feature data
     */
    _onFeatureSelected(featureData) {
        // Store in FeatureStorage
        mainLizmap.featureStorage.copy([new Feature(featureData.geometry.clone())], {
            geometryType: featureData.geometryType,
            sourceLayer: featureData.layerName,
            sourceCRS: this._map.projection
        });

        // Apply to current editing feature
        this._applyGeometryToEditing(featureData.geometry);

        // Visual feedback
        this._notify(
            lizDict['edition.geom.copyPaste.copied']
            || 'Geometry copied successfully',
            'info'
        );

        // Deactivate copy mode
        this.deactivate();
    }

    /**
     * Apply copied geometry to current editing feature
     * @param {object} geometry - OpenLayers geometry to apply, in the map projection
     */
    _applyGeometryToEditing(geometry) {
        this._edition.setGeometry(geometry.clone());
    }

    /**
     * Check if copy mode is active
     * @returns {boolean} True if active
     */
    isActive() {
        return this._active;
    }

    /**
     * Get the geometry type of the current editing layer
     * @returns {string|null} Geometry type or null
     */
    _getEditingGeometryType() {
        // Try to get from the edition layerGeometry
        if (this._edition.layerGeometry) {
            // layerGeometry is equal to "line" for linestrings
            return this._edition.layerGeometry.toLowerCase() == 'line' ? 'LineString' : this._edition.layerGeometry;
        }

        // Try to get from layer config using layer ID
        if (this._edition.layerId && lizMap?.config?.editionLayers) {
            const layerId = this._edition.layerId;

            // editionLayers is an object with layer names as keys, but each has a layerId property
            // We need to find the config where layerId matches
            for (const config of Object.values(lizMap.config.editionLayers)) {
                if (config.layerId === layerId && config.geometryType) {
                    // config.geometryType is equal to "line" for linestrings
                    return config.geometryType.toLowerCase() == 'line' ? 'LineString' : config.geometryType;
                }
            }
        }

        // Try to get from legacy lizMap.edition
        if (lizMap?.edition?.layerConfig?.geometryType) {
            return lizMap.edition.layerConfig.geometryType;
        }

        // Try to get from the geometry being edited
        return this._edition.geometry?.getType() ?? null;
    }

    /**
     * Check if two geometry types are compatible
     * @param {string} geomType1 - First geometry type
     * @param {string} geomType2 - Second geometry type
     * @returns {boolean} True if compatible
     */
    _geometryTypesMatch(geomType1, geomType2) {
        if (!geomType1 || !geomType2) return true;

        // Normalize geometry type names (case insensitive)
        const type1 = geomType1.toLowerCase().replace('multi', '');
        const type2 = geomType2.toLowerCase().replace('multi', '');

        // Point matches Point and MultiPoint
        // LineString matches LineString and MultiLineString
        // Polygon matches Polygon and MultiPolygon
        return type1 === type2;
    }
}
