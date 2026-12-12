import { mainLizmap } from './Globals.js'
import map from './map.js'
import { MapLayerLoadStatus, MapLayerState } from '../modules/state/MapLayer.js';
import ImageWMS from 'ol/source/ImageWMS.js';
import {Image as ImageLayer, Tile as TileLayer} from 'ol/layer.js';
import TileWMS from 'ol/source/TileWMS.js';
import TileState from 'ol/TileState.js';
import { BaseLayerState } from './state/BaseLayer.js';
import { StaticWmsGetMapParamList } from './WMS.js';
import { ValidationError } from './Errors.js';

/**
 * Class for manage the load/display selected layers as a single OpenLayers ImageWMS layer
 * @class
 */
export default class SingleWMSLayer {
    /**
     * Initialize the ImageWMS layer
     * @param {map} mainMapInstance the main map instance
     * @param {Map<string,MapLayerState|BaseLayerState>} [singleWMSLayerList] the layers to load in this image,
     *  ordered from bottom to top. All the layers to load as single WMS when not provided.
     * @param {number} [zIndex] the zIndex of the image layer
     */
    constructor(mainMapInstance, singleWMSLayerList = mainMapInstance?.statesSingleWMSLayers, zIndex = 0) {
        if (!mainLizmap.state.map.singleWMSLayer || !mainMapInstance || !(mainMapInstance instanceof map) || !singleWMSLayerList || singleWMSLayerList.size == 0) {
            throw new ValidationError('The Configuration is not valid, could not load the map as single WMS Layer');
        }

        /**
         * the zIndex of the image layer
         * @type {number}
         */
        this._zIndex = zIndex;

        /**
         * the map instance
         * @type {map}
         */
        this._mainMapInstance = mainMapInstance;

        /**
         * all the layers that should be inluded in the single ImageWMS. Contains layers names with their states sorted by layerOrder (https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map)
         * @type {Map<string,MapLayerState|BaseLayerState>}
         */
        this._singleWMSLayerList = singleWMSLayerList;

        /**
         * list of base layers names
         * @type {string[]}
         */
        this._baseLayers = [];

        /**
         * list of all map layers names
         * @type {string[]}
         */
        this._mapLayers = [];

        /**
         * list of layers names on the current single layer displayed on map
         * @type {string[]}
         */
        this._layersName = [];
        /**
         * list of layers wms names on the current single layer displayed on map
         * @type {string[]}
         */
        this._layersWmsName = [];

        /**
         * list of layers styles on the current single layer displayed on map
         * @type {string[]}
         */
        this._layerStyles = [];

        /**
         * list of selection token parameter on the current single layer displayed on map
         * @type {string[]}
         */
        this._selectionTokens = [];

        /**
         * list of filter token parameter on the current single layer displayed on map
         * @type {string[]}
         */
        this._filterTokens = [];

        /**
         * list of legendOn parameter on the current single layer displayed on map
         * @type {string[]}
         */
        this._legendOn = [];

        /**
         * list of legendOff parameter on the current single layer displayed on map
         * @type {string[]}
         */
        this._legendOff = [];

        /**
         * list of layer opacities (0-255) on the current single layer displayed on map
         * @type {number[]}
         */
        this._layerOpacities = [];

        /**
         * the single WMS layer instance
         * @type {?ImageLayer<ImageWMS>}
         */
        this._layer = null;

        /**
         * timeout function to manage the image layer reload
         * @type {?Function}
         */
        this._timeout = null

        /**
         * the WMS Ratio.
         * @type {number}
         */
        this._WMSRatio = mainMapInstance._WMSRatio;

        /**
         * the image format
         * @type {string}
         * @todo could the format be readed from project config too?
         */
        this._format = "image/png";

        /**
         * minimun map scale
         * @type {number}
         */
        this._minScale = 1;

        /**
         * maximum map scale
         * @type {number}
         */
        this._maxScale = 1000000000000;

        /**
         * meters per units
         * @type {number}
         */
        this._metersPerUnit = mainMapInstance.getView().getProjection().getMetersPerUnit();

        /**
         * ordered layers
         * @type {string[]}
         */
        this._orderedLayers = [];

        // construct base and map layers array
        // Also ensure visibility is calculated for each layer before first render
        this._singleWMSLayerList.forEach((m,k) => {
            if (m instanceof BaseLayerState) {
                this._baseLayers.push(k);
            } else if (m instanceof MapLayerState){
                // Force visibility calculation in case it hasn't been computed yet
                m.calculateVisibility();
                this._mapLayers.push(k);
            }
        });

        this._orderedLayers = this._baseLayers.concat(this._mapLayers);
        // initialize single Image layer
        this.initializeLayer();

        // register listener for map layers
        mainLizmap.state.rootMapGroup.addListener(
            evt => {
                // For opacity events on groups, always update since child layers may be affected
                const isOpacityEvent = evt.type === 'layer.opacity.changed' || evt.type === 'group.opacity.changed';
                if (this._mapLayers.includes(evt.name) || isOpacityEvent) {
                    // the layer is included in the single WMS request

                    // wait a bit in order to reduce the amount of requests
                    // e.g. when user turn on/off layers quickly
                    clearTimeout(this._timeout);
                    this._timeout = setTimeout(()=>{
                        this.updateMap();
                    },600)
                }
            },
            ['layer.visibility.changed','group.visibility.changed','layer.symbol.checked.changed', 'layer.style.changed', 'layer.selection.token.changed', 'layer.filter.token.changed', 'layer.opacity.changed', 'group.opacity.changed']
        );

        // register listener for base layers, only the image containing them has to be updated
        if (this._baseLayers.length > 0) {
            mainLizmap.state.baseLayers.addListener(
                () => {
                    this.updateMap();
                },
                ['baselayers.selection.changed']
            );
        }

    }
    /**
     * Get the single WMS layer instance
     * @type {ImageLayer<ImageWMS>}
     */
    get layer(){
        return this._layer;
    }
    /**
     * creates the layer instance and get the startup single image
     * @memberof SingleWMSLayer
     */
    initializeLayer(){
        let minResolution =  undefined; //Utils.getResolutionFromScale(this._minScale, this._metersPerUnit);
        let maxResolution =  undefined; //Utils.getResolutionFromScale(this._maxScale, this._metersPerUnit);

        if(this._mainMapInstance.useTileWms){
            this._layer = new TileLayer({
                // extent: extent,
                minResolution: minResolution,
                maxResolution: maxResolution,
                source: new TileWMS({
                    url: mainLizmap.serviceURL,
                    serverType: 'qgis',
                    tileGrid: this._mainMapInstance.customTileGrid,
                    params: {
                        LAYERS: null,
                        FORMAT: this._format,
                        STYLES: null,
                        DPI: 96,
                        TILED: 'true'
                    },
                    wrapX: false, // do not reused across the 180° meridian.
                    hidpi: this._mainMapInstance.hidpi, // pixelRatio is used in useTileWms and customTileGrid definition
                })
            });
        } else {
            this._layer = new ImageLayer({
                minResolution: minResolution,
                maxResolution: maxResolution,
                source: new ImageWMS({
                    url: mainLizmap.serviceURL,
                    serverType: 'qgis',
                    ratio: this._WMSRatio,
                    hidpi: this._mainMapInstance.hidpi,
                    params: {
                        LAYERS: null,
                        FORMAT: this._format,
                        STYLES: null,
                        DPI: 96
                    }
                })
            });
            // Force no cache w/ Firefox
            if(navigator.userAgent.includes("Firefox")){
                this._layer.getSource().setImageLoadFunction((image, src) => {
                    (image.getImage()).src = src + '&ts=' + Date.now();
                });
            }
        }

        this._layer.setVisible(false);

        this._layer.setProperties({
            name: "singleWMSLayer"
        });

        // put the layer at its place in the layers order, on top of the base layers
        this._layer.setZIndex(this._zIndex);

        // manage the spinners
        const source = this._layer.getSource();
        const setLoading = () => {
            // add spinners on visible layers
            for (const name of this._layersName) {
                const mapLayer = mainLizmap.state.rootMapGroup.getMapLayerByName(name);
                mapLayer.loadStatus = MapLayerLoadStatus.Loading;
            }
        };
        const setLoaded = (status) => {
            // remove spinners
            for (const name of this._mapLayers) {
                const mapLayer = mainLizmap.state.rootMapGroup.getMapLayerByName(name);
                mapLayer.loadStatus = status;
            }
        };

        if (source instanceof TileWMS) {
            // A TileWMS source fires one tileload* event per tile, never imageload*.
            // Without these listeners the layers keep an undefined load status and
            // the modules waiting for the first loaded layer (popup, legend,
            // overview map, scale line...) are never initialized.
            const loadingTiles = new Set();
            let hasErrors = false;
            const onTileDone = (event, failed) => {
                hasErrors = hasErrors || failed;
                loadingTiles.delete(event.tile);
                // OpenLayers fires no end event for a tile released while loading
                // (LOADING -> EMPTY or ABORT), drop those tiles instead of waiting forever
                for (const tile of loadingTiles) {
                    if (tile.getState() !== TileState.LOADING) {
                        loadingTiles.delete(tile);
                    }
                }
                if (loadingTiles.size === 0) {
                    setLoaded(hasErrors ? MapLayerLoadStatus.Error : MapLayerLoadStatus.Ready);
                    hasErrors = false;
                }
            };
            source.on('tileloadstart', event => {
                loadingTiles.add(event.tile);
                setLoading();
            });
            source.on('tileloadend', event => onTileDone(event, false));
            source.on('tileloaderror', event => onTileDone(event, true));
        } else {
            source.on('imageloadstart', setLoading);
            source.on('imageloadend', () => setLoaded(MapLayerLoadStatus.Ready));
            source.on('imageloaderror', () => setLoaded(MapLayerLoadStatus.Error));
        }

        // get the first image to display
        this.updateMap();
    }

    /**
     * update layer content
     * @memberof SingleWMSLayer
     */
    updateMap(){

        this.prepareWMSParams()

        const source = this._layer.getSource();
        const wmsParams = source.getParams();
        let params = {
            LAYERS: this._layersWmsName.join(","),
            STYLES: this._layerStyles.join(","),
        }
        // Only send OPACITIES when at least one layer has non-full opacity
        if (this._layerOpacities.some(o => o !== 255))
            params["OPACITIES"] = this._layerOpacities.join(",");
        if (this._selectionTokens.join("").split("").length > 0)
            params["SELECTIONTOKEN"] = this._selectionTokens.join(";");
        if (this._filterTokens.join("").split("").length > 0)
            params["FILTERTOKEN"] = this._filterTokens.join(";");
        if  (this._legendOn.join("").split("").length > 0)
            params["LEGEND_ON"] = this._legendOn.join(";");
        if  (this._legendOff.join("").split("").length > 0)
            params["LEGEND_OFF"] = this._legendOff.join(";");

        // updateParams merges the object, need to manually remove object keys
        // that aren't in the current param object
        for (const key of Object.keys(wmsParams)) {
            // Do not removed static WMS GetMap parameters from the list of parameters
            if(StaticWmsGetMapParamList.indexOf(key.toLowerCase()) !== -1) continue;
            if(!Object.hasOwn(params, key)){
                delete wmsParams[key];
            }
        }
        Object.assign(wmsParams, params);

        // update the map
        if (this._layersWmsName.length == 0) {
            // don't want to perform WMS request if the layer list is empty
            this._layer.setVisible(false)
        } else {
            this._layer.getSource().updateParams(wmsParams);
            this._layer.setVisible(true)
        }
    }

    /**
     * update class properties to construct the wms parameters used to get the single image
     * @memberof SingleWMSLayer
     */
    prepareWMSParams(){

        const baseLayersState = mainLizmap.state.baseLayers;
        this._layersName = [];
        this._layersWmsName = [];
        this._layerStyles = [];
        this._selectionTokens =[];
        this._filterTokens = [];
        this._legendOn = [];
        this._legendOff = [];
        this._layerOpacities = [];

        this._orderedLayers.forEach((layerName) => {
            //since _orderedLayers property respect the layerOrder, if there is a baselayer in the list, then it will be put
            //at the bottom of the image
            const currentLayerState = this._singleWMSLayerList.get(layerName);
            // detect baseLayer, if any
            if (currentLayerState instanceof BaseLayerState) {
                if (this._baseLayers.includes(baseLayersState.selectedBaseLayerName)
                    && currentLayerState.itemState.wmsName == baseLayersState.selectedBaseLayer.itemState.wmsName) {
                    // get item state
                    const selectedBaseLayer = baseLayersState.selectedBaseLayer;
                    const selectedBaseLayerState = selectedBaseLayer.itemState;
                    this._layersWmsName.push(selectedBaseLayerState.wmsName);
                    this._layerStyles.push(selectedBaseLayerState.wmsSelectedStyleName || "");
                    // Compute opacity: user-set opacity * QGIS project opacity
                    const baseOpacity = selectedBaseLayerState.opacity;
                    const qgisOpacity = selectedBaseLayer.layerConfig?.opacity ?? 1;
                    this._layerOpacities.push(Math.round(255 * baseOpacity * qgisOpacity));
                }
            } else if (currentLayerState instanceof MapLayerState){
                // Check if layer should be rendered using visibility
                // visibility considers both the layer's checked state and parent group visibility
                if(currentLayerState.visibility) {
                    this._layersName.push(currentLayerState.name);
                    this._layersWmsName.push(currentLayerState.wmsName);
                    this._layerStyles.push(currentLayerState.wmsSelectedStyleName || "");
                    // Compute opacity: total opacity (incl. parent groups) * QGIS project opacity
                    const totalOpacity = currentLayerState.itemState.calculateTotalOpacity();
                    const qgisOpacity = currentLayerState.layerConfig?.opacity ?? 1;
                    this._layerOpacities.push(Math.round(255 * totalOpacity * qgisOpacity));
                    let wmsParam = {...currentLayerState.wmsParameters};
                    // consider also symbology initializazion parameters
                    if (currentLayerState.symbologyInitParameters) {
                        if(!wmsParam.LEGEND_ON && currentLayerState.symbologyInitParameters.LEGEND_ON) wmsParam.LEGEND_ON = currentLayerState.symbologyInitParameters.LEGEND_ON;
                        if(!wmsParam.LEGEND_OFF && currentLayerState.symbologyInitParameters.LEGEND_OFF) wmsParam.LEGEND_OFF = currentLayerState.symbologyInitParameters.LEGEND_OFF;

                    }
                    if (wmsParam){
                        if(wmsParam.SELECTIONTOKEN)
                            this._selectionTokens.push(wmsParam.SELECTIONTOKEN);
                        if(wmsParam.FILTERTOKEN)
                            this._filterTokens.push(wmsParam.FILTERTOKEN);
                        if(wmsParam.LEGEND_ON)
                            this._legendOn.push(wmsParam.LEGEND_ON);
                        if(wmsParam.LEGEND_OFF)
                            this._legendOff.push(wmsParam.LEGEND_OFF);
                    }
                }
            }
        })
    }
}
