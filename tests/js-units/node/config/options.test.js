import { expect } from 'chai';

import { ValidationError, ConversionError } from 'assets/src/modules/Errors.js';
import { Extent } from 'assets/src/modules/utils/Extent.js';
import { OptionsConfig } from 'assets/src/modules/config/Options.js';

describe('OptionsConfig', function () {
    it('Valid', function () {
        const opt = new OptionsConfig({
            "projection": {
                "proj4": "+proj=longlat +datum=WGS84 +no_defs",
                "ref": "EPSG:4326"
            },
            "bbox": [
                "-3.5",
                "-1.0",
                "3.5",
                "1.0"
            ],
            "mapScales": [
                10000,
                25000,
                50000,
                100000,
                250000,
                500000
            ],
            "minScale": 10000,
            "maxScale": 500000,
            "initialExtent": [
                -3.5,
                -1.0,
                3.5,
                1.0
            ],
            "popupLocation": "dock",
            "pointTolerance": 25,
            "lineTolerance": 10,
            "polygonTolerance": 5,
            "hideProject": "True",
            "tmTimeFrameSize": 10,
            "tmTimeFrameType": "seconds",
            "tmAnimationFrameLength": 1000,
            "datavizLocation": "dock",
            "theme": "light",
            //"wmsMaxHeight": 3000,
            //"wmsMaxWidth": 3000,
            //"fixed_scale_overview_map": true,
            //"use_native_zoom_levels": false,
            //"hide_numeric_scale_value": false,
            //"hideGroupCheckbox": false,
            //"activateFirstMapTheme": false,
        })
        expect(opt.hideProject).to.be.eq(true)

        expect(opt.bbox).to.be.instanceOf(Extent)
        expect(opt.bbox.length).to.be.eq(4)
        expect(opt.bbox[0]).to.be.eq(-3.5)
        expect(opt.bbox[1]).to.be.eq(-1)
        expect(opt.bbox[2]).to.be.eq(3.5)
        expect(opt.bbox[3]).to.be.eq(1)

        expect(opt.initialExtent).to.be.instanceOf(Extent)
        expect(opt.initialExtent.length).to.be.eq(4)
        expect(opt.initialExtent[0]).to.be.eq(-3.5)
        expect(opt.initialExtent[1]).to.be.eq(-1)
        expect(opt.initialExtent[2]).to.be.eq(3.5)
        expect(opt.initialExtent[3]).to.be.eq(1)

        // default value
        expect(opt.wmsMaxHeight).to.be.eq(3000)
        expect(opt.wmsMaxWidth).to.be.eq(3000)
        expect(opt.exportLayers).to.be.eq(false);
        expect(opt.fixed_scale_overview_map).to.be.eq(true)
        expect(opt.hide_numeric_scale_value).to.be.eq(false)
        expect(opt.hideGroupCheckbox).to.be.eq(false)
        expect(opt.activateFirstMapTheme).to.be.eq(false)
        expect(opt.automatic_permalink).to.be.eq(false)
        // Default value for multiple mapScales without use_native_zoom_levels defined
        expect(opt.use_native_zoom_levels).to.be.eq(false)
        // Default value for singleWMS option is false (option wms_single_request_for_all_layers not defined)
        expect(opt.wms_single_request_for_all_layers).to.be.eq(false)
        // Default value for basemaps excluded from the single WMS request
        expect(opt.exclude_basemaps_from_single_wms).to.be.eq(false)
        // Default value for short permalink mode option
        expect(opt.short_link_permalink).to.be.eq(false)
    })

    it('use_native_zoom_levels', function () {
        let opt = new OptionsConfig({
            "projection": {
                "proj4": "+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs",
                "ref": "EPSG:3857"
            },
            "bbox": [
                "-3.5",
                "-1.0",
                "3.5",
                "1.0"
            ],
            "mapScales": [
                10000,
                25000,
                50000,
                100000,
                250000,
                500000
            ],
            "minScale": 10000,
            "maxScale": 500000,
            "initialExtent": [
                -3.5,
                -1.0,
                3.5,
                1.0
            ],
            "popupLocation": "dock",
            "pointTolerance": 25,
            "lineTolerance": 10,
            "polygonTolerance": 5,
            "hideProject": "True",
            "tmTimeFrameSize": 10,
            "tmTimeFrameType": "seconds",
            "tmAnimationFrameLength": 1000,
            "datavizLocation": "dock",
            "theme": "light",
            //"wmsMaxHeight": 3000,
            //"wmsMaxWidth": 3000,
            //"fixed_scale_overview_map": true,
            //"use_native_zoom_levels": true,
            //"hide_numeric_scale_value": false,
            //"hideGroupCheckbox": false,
        })

        // Default value for EPSG:3857 without use_native_zoom_levels defined
        expect(opt.use_native_zoom_levels).to.be.eq(true)

        opt = new OptionsConfig({
            "projection": {
                "proj4": "+proj=longlat +datum=WGS84 +no_defs",
                "ref": "EPSG:4326"
            },
            "bbox": [
                "-3.5",
                "-1.0",
                "3.5",
                "1.0"
            ],
            "mapScales": [
                10000,
                500000
            ],
            "minScale": 10000,
            "maxScale": 500000,
            "initialExtent": [
                -3.5,
                -1.0,
                3.5,
                1.0
            ],
            "popupLocation": "dock",
            "pointTolerance": 25,
            "lineTolerance": 10,
            "polygonTolerance": 5,
            "hideProject": "True",
            "tmTimeFrameSize": 10,
            "tmTimeFrameType": "seconds",
            "tmAnimationFrameLength": 1000,
            "datavizLocation": "dock",
            "theme": "light",
            //"wmsMaxHeight": 3000,
            //"wmsMaxWidth": 3000,
            //"fixed_scale_overview_map": true,
            //"use_native_zoom_levels": true,
        })

        expect(opt.fixed_scale_overview_map).to.be.eq(true)
        expect(opt.hide_numeric_scale_value).to.be.eq(false)
        expect(opt.hideGroupCheckbox).to.be.eq(false)
        // Default value for 2 mapScales without use_native_zoom_levels defined
        expect(opt.use_native_zoom_levels).to.be.eq(true)
    })

    it('wms_single_request_for_all_layers', function () {
        let opt = new OptionsConfig({
            "projection": {
                "proj4": "+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs",
                "ref": "EPSG:3857"
            },
            "bbox": [
                "414463.27939999999944121",
                "5394742.82330000028014183",
                "452853.33649999997578561",
                "5416679.9988000001758337"
            ],
            "mapScales": [
                1,
                1000000000
            ],
            "minScale": 1,
            "maxScale": 1000000000,
            "use_native_zoom_levels": true,
            "hide_numeric_scale_value": true,
            "initialExtent": [
                414463.2794,
                5394742.8233,
                452853.3365,
                5416679.9988
            ],
            "popupLocation": "dock",
            "draw": "True",
            "measure": "True",
            "zoomHistory": "True",
            "pointTolerance": 25,
            "lineTolerance": 10,
            "polygonTolerance": 5,
            "wms_single_request_for_all_layers": "True",
            "tmTimeFrameSize": 10,
            "tmTimeFrameType": "seconds",
            "tmAnimationFrameLength": 1000,
            "datavizLocation": "dock",
            "theme": "dark",
            "fixed_scale_overview_map": true,
            "dataviz_drag_drop": []
        })

        // Load layers as a single WMS image
        expect(opt.wms_single_request_for_all_layers).to.be.eq(true)
    })

    it('startup panels', function () {
        const baseOptions = {
            "projection": {
                "proj4": "+proj=longlat +datum=WGS84 +no_defs",
                "ref": "EPSG:4326"
            },
            "bbox": ["-3.5", "-1.0", "3.5", "1.0"],
            "mapScales": [10000, 500000],
            "minScale": 10000,
            "maxScale": 500000,
            "initialExtent": [-3.5, -1.0, 3.5, 1.0],
            "popupLocation": "dock",
            "pointTolerance": 25,
            "lineTolerance": 10,
            "polygonTolerance": 5,
            "datavizLocation": "dock",
        };

        // Not set: default behaviour
        let opt = new OptionsConfig(baseOptions);
        expect(opt.startupDock).to.be.null
        expect(opt.startupMiniDock).to.be.eq('locate')
        expect(opt.startupRightDock).to.be.null
        expect(opt.startupBottomDock).to.be.null
        expect(opt.startupMainDock).to.be.null

        // A panel ID, or an empty string to keep the location closed
        opt = new OptionsConfig({
            ...baseOptions,
            "startupDock": "filter",
            "startupMiniDock": "",
            "startupRightDock": "dataviz",
            "startupBottomDock": null,
            "startupMainDock": "myreport",
        });
        expect(opt.startupDock).to.be.eq('filter')
        expect(opt.startupMiniDock).to.be.eq('')
        expect(opt.startupRightDock).to.be.eq('dataviz')
        expect(opt.startupBottomDock).to.be.null
        expect(opt.startupMainDock).to.be.eq('myreport')
    })

    it('layerCompare', function () {
        const baseOptions = {
            "projection": {
                "proj4": "+proj=longlat +datum=WGS84 +no_defs",
                "ref": "EPSG:4326"
            },
            "bbox": ["-3.5", "-1.0", "3.5", "1.0"],
            "mapScales": [10000, 500000],
            "minScale": 10000,
            "maxScale": 500000,
            "initialExtent": [-3.5, -1.0, 3.5, 1.0],
            "popupLocation": "dock",
            "pointTolerance": 25,
            "lineTolerance": 10,
            "polygonTolerance": 5,
            "datavizLocation": "dock",
        };

        // Not set: the tool is disabled
        let opt = new OptionsConfig(baseOptions);
        expect(opt.layerCompare).to.be.eq(false)

        // Enabled by the Lizmap plugin
        opt = new OptionsConfig({...baseOptions, "layerCompare": "True"});
        expect(opt.layerCompare).to.be.eq(true)

        opt = new OptionsConfig({...baseOptions, "layerCompare": false});
        expect(opt.layerCompare).to.be.eq(false)
    })

    it('ValidationError', function () {
        try {
            new OptionsConfig()
        } catch (error) {
            expect(error.name).to.be.eq('ValidationError')
            expect(error.message).to.be.eq('The `options` in the config is not an Object!')
            expect(error).to.be.instanceOf(ValidationError)
        }

        try {
            new OptionsConfig({})
        } catch (error) {
            expect(error.name).to.be.eq('ValidationError')
            expect(error.message).to.be.eq('The `options` in the config is empty!')
            expect(error).to.be.instanceOf(ValidationError)
        }

        try {
            new OptionsConfig({hideProject: 'not hide'})
        } catch (error) {
            expect(error.name).to.be.eq('ValidationError')
            expect(error.message).to.be.eq('The cfg object has not enough properties compared to required!\n- The cfg properties: hideProject\n- The required properties: bbox,initialExtent,mapScales,minScale,maxScale,projection,pointTolerance,lineTolerance,polygonTolerance,popupLocation,datavizLocation')
            expect(error).to.be.instanceOf(ValidationError)
        }
    })

    it('ConversionError', function () {
        try {
            new OptionsConfig({
                "hideProject": "True",
                "bbox": [
                    "-3.5",
                    "-1.0",
                    "3.5",
                    "1.0"
                ],
                "initialExtent": [
                    -3.5,
                    -1.0,
                    3.5,
                    1.0
                ],
                "mapScales": [
                    10000,
                    25000,
                    50000,
                    100000,
                    250000,
                    500000
                ],
                "minScale": 'error',
                "maxScale": 500000,
                "projection": {
                    "proj4": "+proj=longlat +datum=WGS84 +no_defs",
                    "ref": "EPSG:4326"
                },
                "pointTolerance": 25,
                "lineTolerance": 10,
                "polygonTolerance": 5,
                "popupLocation": "dock",
                "datavizLocation": "dock"
            })
        } catch (error) {
            expect(error.name).to.be.eq('ConversionError')
            expect(error.message).to.be.eq('`error` is not a number!')
            expect(error).to.be.instanceOf(ConversionError)
        }
    })
})
