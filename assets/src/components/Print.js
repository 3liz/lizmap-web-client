/**
 * @module components/Print.js
 * @name Print
 * @copyright 2023 3Liz
 * @author BOISTEAULT Nicolas
 * @license MPL-2.0
 */
import { mainLizmap } from '../modules/Globals.js';
import { ADJUSTED_DPI } from '../utils/Constants.js';
import { html, render } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';

import MaskLayer from '../modules/Mask.js';
import { Utils } from '../modules/Utils.js';
import { getPrintLayersParameters } from '../modules/PrintLayers.js';

import WKT from 'ol/format/WKT.js';
import { transformExtent, get as getProjection } from 'ol/proj.js';

const INCHES_PER_METER = 39.37;
const DOTS_PER_INCH = 72;

/**
 * Build an SLD 1.1.0 symbolizer matching the map highlight layer style.
 * @param {string} geomType - OpenLayers geometry type
 * @returns {string} SLD XML string
 */
export function getHighlightFeatureSLD(geomType) {
    const stroke = '#ffff00';
    const strokeOpacity = '0.8';
    const strokeWidth = '3';

    let symbolizer;
    if (geomType.includes('Point')) {
        symbolizer = `
            <PointSymbolizer>
                <Graphic>
                    <Mark>
                        <WellKnownName>circle</WellKnownName>
                        <Stroke>
                            <SvgParameter name="stroke">${stroke}</SvgParameter>
                            <SvgParameter name="stroke-opacity">${strokeOpacity}</SvgParameter>
                            <SvgParameter name="stroke-width">${strokeWidth}</SvgParameter>
                        </Stroke>
                    </Mark>
                    <Size>12</Size>
                </Graphic>
            </PointSymbolizer>`;
    } else if (geomType.includes('LineString')) {
        symbolizer = `
            <LineSymbolizer>
                <Stroke>
                    <SvgParameter name="stroke">${stroke}</SvgParameter>
                    <SvgParameter name="stroke-opacity">${strokeOpacity}</SvgParameter>
                    <SvgParameter name="stroke-width">${strokeWidth}</SvgParameter>
                </Stroke>
            </LineSymbolizer>`;
    } else {
        symbolizer = `
            <PolygonSymbolizer>
                <Stroke>
                    <SvgParameter name="stroke">${stroke}</SvgParameter>
                    <SvgParameter name="stroke-opacity">${strokeOpacity}</SvgParameter>
                    <SvgParameter name="stroke-width">${strokeWidth}</SvgParameter>
                </Stroke>
            </PolygonSymbolizer>`;
    }

    const ogcBase = 'http://' + 'www.' + 'opengis.net';
    const w3Base = 'http://' + 'www.' + 'w3.org';
    const sldNs = ogcBase + '/sld';
    const sldSchema = 'http://' + 'schemas.' + 'opengis.net/sld/1.1.0/StyledLayerDescriptor.xsd';

    return `<?xml version="1.0" encoding="UTF-8"?>
    <StyledLayerDescriptor xmlns="${sldNs}" xmlns:ogc="${ogcBase}/ogc" xmlns:xsi="${w3Base}/2001/XMLSchema-instance" version="1.1.0" xmlns:xlink="${w3Base}/1999/xlink" xsi:schemaLocation="${sldNs} ${sldSchema}" xmlns:se="${ogcBase}/se">
        <UserStyle>
            <FeatureTypeStyle>
                <Rule>${symbolizer}</Rule>
            </FeatureTypeStyle>
        </UserStyle>
    </StyledLayerDescriptor>`;
    }

/**
 * @class
 * @name Print
 * @augments HTMLElement
 */
export default class Print extends HTMLElement {
    constructor() {
        super();
        this._includeMapHighlight = false;
    }

    connectedCallback() {
        document.querySelector('.btn-print-clear').addEventListener('click',
            () => mainLizmap.docks.close('print')
        );

        this._onChangeResolution = () => {
            this._updateScaleFromResolution();
            render(this._template(), this);
        };

        lizMap.events.on({
            minidockopened: (e) => {
                if ( e.id == 'print' ) {
                    this._projectionUnit = getProjection(mainLizmap.qgisProjectProjection).getUnits();

                    if (this._projectionUnit === 'degrees') {
                        this._projectionUnit = '°';
                    }

                    // Lizmap >= 3.7
                    const layouts = mainLizmap.config?.layouts;
                    this._layouts = [];

                    this._printTemplates = [];

                    // Filtering printTemplates by atlas enabled
                    // and since 3.7 by layout enabled
                    mainLizmap.config?.printTemplates.map((template, index) => {
                        if (template?.atlas?.enabled === '0' || template?.atlas?.enabled === false){
                            // Lizmap >= 3.7
                            if (layouts?.list) {
                                if(layouts.list?.[index]?.enabled){
                                    this._layouts.push(layouts.list[index]);
                                    this._printTemplates.push(template);
                                }
                                // Lizmap < 3.7
                            } else {
                                this._printTemplates.push(template);
                            }
                        }
                    });

                    const dpi = ADJUSTED_DPI;
                    const inchesPerMeter = 1000 / 25.4;
                    const metersPerUnit = mainLizmap.map.getView().getProjection().getMetersPerUnit();
                    this._printScales = mainLizmap.map.getView().getResolutions().map(
                        r => {return Math.round(r * metersPerUnit * inchesPerMeter * dpi);}
                    );
                    this._printScale = this._printScales[0];

                    //this._printScales = Array.from(mainLizmap.config.options.mapScales);
                    //this._printScales.reverse();
                    //this._printScale = 50000;

                    this._updateScaleFromResolution();

                    this._mainMapID = 'map0';
                    this._overviewMapId;

                    this._maskWidth = 0;
                    this._maskHeight = 0;

                    this.printTemplate = 0;
                    this._printFormat = this.defaultFormat;
                    this._printDPI = this.defaultDPI;
                    this._useCustomScale = false;

                    // Create a mask layer to display the extent for the main map
                    this._maskLayer = new MaskLayer();
                    this._maskLayer.getSize = () => [this._maskWidth, this._maskHeight];
                    this._maskLayer.getScale = () => {
                        return this._printScale
                    };

                    mainLizmap.map.addToolLayer(this._maskLayer);
                    this._maskLayer.setProperties({
                        name: 'LizmapPrintMaskLayer'
                    });

                    mainLizmap.map.getView().on('change:resolution', this._onChangeResolution);

                    render(this._template(), this);

                    const highlightTooltipEl = this.querySelector('#print-map-highlight')?.closest('[data-bs-toggle="tooltip"]');
                    if (highlightTooltipEl && window.bootstrap?.Tooltip) {
                        window.bootstrap.Tooltip.getOrCreateInstance(highlightTooltipEl, {
                            trigger: 'hover'
                        });
                    }
                } else {
                    mainLizmap.map.removeToolLayer(this._maskLayer);
                    mainLizmap.map.getView().un('change:resolution', this._onChangeResolution);
                }
            },
            minidockclosed: (e) => {
                if ( e.id == 'print' ) {
                    mainLizmap.map.removeToolLayer(this._maskLayer);
                    mainLizmap.map.getView().un('change:resolution', this._onChangeResolution);
                }
            }
        });
    }

    disconnectedCallback() {}

    _template() {
        return html`
            <div id="print-parameters">
                <div class="print-param-col">
                    <div>${lizDict['print.toolbar.layout']}</div>
                    <select id="print-template" class="form-select" @change=${(event) => { this.printTemplate = event.target.value }}>
                        ${this._printTemplates.map((template, index) => html`<option value=${index}>${template.title}</option>`)}
                    </select>
                </div>
                <div class="print-param-col">
                    <div>${lizDict['print.toolbar.scale']}</div>
                    <div class="print-scale-container">
                        ${!this._useCustomScale
                            ? html`<select id="print-scale" class="btn-print-scales form-select" .value=${this._printScale} @change=${(event) => { this.printScale = parseInt(event.target.value) }}>
                                    ${this._printScales.map( scale => html`<option .selected=${scale === this._printScale} value=${scale}>${scale.toLocaleString()}</option>`)}
                                </select>`
                            : html`<input id="print-scale-custom" type="number" class="form-control" .value=${this._printScale} @change=${(event) => { this.printScale = parseInt(event.target.value) }} min="1">`
                        }
                        <button class="btn btn-sm btn-outline-secondary" title="${lizDict['print.toolbar.scale.toggle']}" @click=${() => { this._useCustomScale = !this._useCustomScale; render(this._template(), this); }}>
                            ${this._useCustomScale ? html`<span>📋</span>` : html`<span>✏️</span>`}
                        </button>
                    </div>
                </div>
            </div>
            ${this._printTemplates?.[this.printTemplate]?.labels?.length
                ? html`
                <div class="print-labels">
                    <p>${lizDict['print.labels']}</p>

                    ${this._printTemplates[this.printTemplate].labels.slice().reverse().map((label) =>
                    label?.htmlState ?
                        html`<textarea name=${label.id} class="print-label form-control" placeholder=${label.text} .value=${label.text}></textarea><br>`
                        : html`<input  name=${label.id} class="print-label form-control" placeholder=${label.text} value=${label.text} type="text"><br>`
                        )}
                </div>`
            : ''}
            <details class='print-advanced'>
                <summary>${lizDict['print.advanced']}</summary>
                ${this.printDPIs.length > 1 ? keyed(this.defaultDPI, html`
                <div class="print-dpi">
                    <span>${lizDict['print.toolbar.dpi']}</span>
                    <select class="btn-print-dpis form-select" .value=${this.defaultDPI} @change=${(event) => { this._printDPI = event.target.value }}>
                        ${this.printDPIs.map( dpi => html`<option ?selected=${dpi === this.defaultDPI} value=${dpi}>${dpi}</option>`)}
                    </select>
                </div>`) : ''}
                <div class='print-grid'>
                    <span>${lizDict['print.gridIntervals']}</span>
                    <div class="d-flex gap-2">
                        <div class="input-group input-group-sm">
                            <input type="number" class="form-control" min="0" placeholder="X" @change=${(event) => { this._gridX = parseInt(event.target.value) }}>
                            <span class="input-group-text">${this._projectionUnit}</span>
                        </div>
                        <div class="input-group input-group-sm">
                            <input type="number" class="form-control" min="0" placeholder="Y" @change=${(event) => { this._gridY = parseInt(event.target.value) }}>
                            <span class="input-group-text">${this._projectionUnit}</span>
                        </div>
                    </div>
                </div>
                <div class='print-rotation' style="display:none;">
                    <span>${lizDict['print.rotation']}</span>
                    <div class="input-group input-group-sm">
                        <input type="number" class="form-control" @change=${(event) => { this._rotation = parseInt(event.target.value) }}>
                        <span class="input-group-text">°</span>
                    </div>
                </div>
                <div
                    class="form-check mt-2"
                    data-bs-toggle="tooltip"
                    data-bs-placement="top"
                    data-bs-title="${lizDict['print.highlight.include.tooltip'] || 'Temporary yellow features from search, Locate by Layer, tables, popups, or startup'}"
                >
                    <input
                        class="form-check-input"
                        type="checkbox"
                        id="print-map-highlight"
                        .checked=${this._includeMapHighlight}
                        @change=${(e) => {
                            this._includeMapHighlight = e.target.checked;
                        }}
                    >
                    <label class="form-check-label" for="print-map-highlight">
                        ${lizDict['print.highlight.include'] || 'Include map highlight'}
                    </label>
                </div>
            </details>
            <div class="flex">
                ${this.printFormats.length > 1 ? keyed(this.defaultFormat, html`
                <select id="print-format" title="${lizDict['print.toolbar.format']}" class="btn-print-format form-select" .value=${this.defaultFormat} @change=${(event) => { this._printFormat = event.target.value }}>
                    ${this.printFormats.map( format => html`<option ?selected=${format === this.defaultFormat} value="${format}">${format.toUpperCase()}</option>`)}
                </select>`) : ''}
                <button id="print-launch" class="btn-print-launch btn btn-primary flex-grow-1" @click=${() => { this._launch() }}>${lizDict['print.launch']}</button>
            </div>`;
    }

    _updateScaleFromResolution() {
        const metersPerUnit = mainLizmap.map.getView().getProjection().getMetersPerUnit();
        const mapScale = mainLizmap.map.getView().getResolution() * metersPerUnit * (1000 / 25.4) * ADJUSTED_DPI;
        for (const printScale of this._printScales) {
            if (mapScale > printScale) {
                this._printScale = printScale;
                return;
            }
        }
    }

    _launch(){
        const center = mainLizmap.map.getView().getCenter();

        const metersPerUnit = mainLizmap.map.getView().getProjection().getMetersPerUnit();
        const deltaX = (this._maskWidth * this._printScale) / 2 / INCHES_PER_METER / DOTS_PER_INCH / metersPerUnit;
        const deltaY = (this._maskHeight * this._printScale) / 2 / INCHES_PER_METER / DOTS_PER_INCH / metersPerUnit;

        let extent = [center[0] - deltaX, center[1] - deltaY, center[0] + deltaX, center[1] + deltaY];
        const axisOrientation = mainLizmap.map.getView().getProjection().getAxisOrientation();
        if (axisOrientation === 'neu') {
            // invert extent axis
            extent = [extent[1], extent[0], extent[3], extent[2]];
        }
        const mapProjection = mainLizmap.config.options.projection.ref;
        const projectProjection = mainLizmap.config.options.qgisProjectProjection.ref ? mainLizmap.config.options.qgisProjectProjection.ref : mapProjection;

        if(projectProjection != mapProjection){
            extent = transformExtent(extent, mapProjection, projectProjection);
        }

        const wmsParams = {
            SERVICE: 'WMS',
            REQUEST: 'GetPrint',
            VERSION: '1.3.0',
            FORMAT: this._printFormat,
            TRANSPARENT: true,
            CRS: projectProjection,
            DPI: this._printDPI,
            TEMPLATE: this._printTemplates[this._printTemplate].title
        };
        if (this._printFormat == 'pdf') {
            // Sets the text render format to always text to be able to select text in the PDF
            // https://docs.qgis.org/3.34/en/docs/server_manual/services/wms.html#wms-getprint-formatoptions
            wmsParams['FORMAT_OPTIONS'] = 'TEXT_RENDER_FORMAT:AlwaysText';
        }

        wmsParams[this._mainMapID + ':EXTENT'] = extent.join(',');
        wmsParams[this._mainMapID + ':SCALE'] = this._printScale;

        Object.assign(wmsParams, getPrintLayersParameters(
            this._mainMapID,
            mainLizmap.state.baseLayers.selectedBaseLayer,
            mainLizmap.state.rootMapGroup,
        ));

        // If user has made a draw, print it with redlining
        const formatWKT = new WKT();
        const highlightGeom = [];
        const highlightSymbol = [];
        const highlightLabelString = [];
        const highlightLabelSize = [];
        const highlightLabelBufferColor = [];
        const highlightLabelBufferSize = [];
        const highlightLabelRotation = [];
        const highlightLabelHorizontal = [];
        const highlightLabelVertical = [];

        mainLizmap.digitizing.featureDrawn?.forEach((featureDrawn, index) => {

            // Translate circle coords to WKT
            if (featureDrawn.getGeometry().getType() === 'Circle') {
                const geomReproj = featureDrawn.getGeometry().clone().transform(mainLizmap.projection, projectProjection);
                const center = geomReproj.getCenter();
                const radius = geomReproj.getRadius();

                const circleWKT = `CURVEPOLYGON(CIRCULARSTRING(
                    ${center[0] - radius} ${center[1]},
                    ${center[0]} ${center[1] + radius},
                    ${center[0] + radius} ${center[1]},
                    ${center[0]} ${center[1] - radius},
                    ${center[0] - radius} ${center[1]}))`;

                highlightGeom.push(circleWKT);
            } else {
                highlightGeom.push(formatWKT.writeFeature(featureDrawn, {
                    featureProjection: mainLizmap.projection,
                    dataProjection: projectProjection
                }));
            }

            highlightSymbol.push(mainLizmap.digitizing.getFeatureDrawnSLD(index));

            // Labels: the text of the feature and its measures when the measure tool is visible
            const label = [
                featureDrawn.get('text'),
                mainLizmap.digitizing.getFeatureDrawnMeasureLabel(index),
            ].filter(text => text).join('\n');
            highlightLabelString.push(label || ' ');
            // Font size is 10px by default (https://github.com/openlayers/openlayers/blob/v8.1.0/src/ol/style/Text.js#L30)
            let scale = featureDrawn.get('scale') ?? 1;
            if (scale) {
                scale = scale * 10;
            }
            highlightLabelSize.push(scale);

            highlightLabelBufferColor.push('#FFFFFF');
            highlightLabelBufferSize.push(1.5);

            highlightLabelRotation.push(featureDrawn.get('rotation') ?? 0);
            highlightLabelHorizontal.push('center');
            highlightLabelVertical.push('half');
        });

        if (this._includeMapHighlight) {
            mainLizmap.map.highlightFeatures.forEach((feature) => {
                const geom = feature.getGeometry();
                if (!geom) {
                    return;
                }

                const geomType = geom.getType();
                if (geomType === 'GeometryCollection') {
                    return;
                }

                highlightGeom.push(formatWKT.writeFeature(feature, {
                    featureProjection: mainLizmap.projection,
                    dataProjection: projectProjection
                }));
                highlightSymbol.push(getHighlightFeatureSLD(geomType));

                highlightLabelString.push(' ');
                highlightLabelSize.push(10);
                highlightLabelBufferColor.push('#FFFFFF');
                highlightLabelBufferSize.push(1.5);
                highlightLabelRotation.push(0);
                highlightLabelHorizontal.push('center');
                highlightLabelVertical.push('half');
            });
        }

        if (highlightGeom.length && highlightSymbol.length) {
            wmsParams[this._mainMapID + ':HIGHLIGHT_GEOM'] = highlightGeom.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_SYMBOL'] = highlightSymbol.join(';');
        }

        if (!highlightLabelString.every(label => label === ' ')){
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABELSTRING'] = highlightLabelString.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABELSIZE'] = highlightLabelSize.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABELBUFFERCOLOR'] = highlightLabelBufferColor.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABELBUFFERSIZE'] = highlightLabelBufferSize.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABEL_ROTATION'] = highlightLabelRotation.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABEL_HORIZONTAL_ALIGNMENT'] = highlightLabelHorizontal.join(';');
            wmsParams[this._mainMapID + ':HIGHLIGHT_LABEL_VERTICAL_ALIGNMENT'] = highlightLabelVertical.join(';');
        }

        // Grid
        if(this._gridX){
            wmsParams[this._mainMapID + ':GRID_INTERVAL_X'] = this._gridX;
        }
        if(this._gridY){
            wmsParams[this._mainMapID + ':GRID_INTERVAL_Y'] = this._gridY;
        }

        // Rotation
        if(this._rotation){
            wmsParams[this._mainMapID + ':ROTATION'] = this._rotation;
        }

        // Custom labels
        this.querySelectorAll('.print-label').forEach(label => {
            wmsParams[label.name] = label.value;
        });

        // Overview map
        if (this._overviewMapId) {
            // Use the extent defined in the layout, it is in the map item CRS
            let extent = this._overviewMapExtent;

            if (!extent) {
                extent = mainLizmap.config.options.bbox.map(Number);

                if(projectProjection != mapProjection){
                    extent = transformExtent(extent, mapProjection, projectProjection);
                }
            }

            // Expand the extent to the overview map item ratio
            // QGIS Server resizes the map item to fit the extent ratio otherwise
            if (this._overviewMapRatio) {
                const [minX, minY, maxX, maxY] = extent;
                const width = maxX - minX;
                const height = maxY - minY;
                if (width / height > this._overviewMapRatio) {
                    const delta = (width / this._overviewMapRatio - height) / 2;
                    extent = [minX, minY - delta, maxX, maxY + delta];
                } else {
                    const delta = (height * this._overviewMapRatio - width) / 2;
                    extent = [minX - delta, minY, maxX + delta, maxY];
                }
            }
            if (axisOrientation === 'neu') {
                // invert extent axis
                extent = [extent[1], extent[0], extent[3], extent[2]];
            }
            wmsParams[this._overviewMapId + ':EXTENT'] = extent.join(',');
        }

        // Display spinner and message while waiting for print
        const printLaunch = this.querySelector('#print-launch');
        printLaunch.disabled = true;
        printLaunch.classList.add('spinner');

        mainLizmap._lizmap3.addMessage(lizDict['print.started'], 'info', true).addClass('print-in-progress');

        Utils.downloadFile(mainLizmap.serviceURL, wmsParams, () => {
            const printLaunch = this.querySelector('#print-launch');
            printLaunch.disabled = false;
            printLaunch.classList.remove('spinner');

            document.querySelector('#message .print-in-progress button').click();
        }, (errorEvent) => {
            console.error(errorEvent);
            // Reset the launch button, so that the user can print again
            const printLaunch = this.querySelector('#print-launch');
            printLaunch.disabled = false;
            printLaunch.classList.remove('spinner');

            // Close the "print in progress" message before displaying the error
            document.querySelector('#message .print-in-progress button')?.click();
            mainLizmap._lizmap3.addMessage(lizDict['print.error'], 'danger', true).addClass('print-error');
        });
    }

    get printTemplate() {
        return this._printTemplate;
    }

    get printFormats() {
        let formats = this._layouts?.[this._printTemplate]?.formats_available;
        const defaultFormat = this._layouts?.[this._printTemplate]?.default_format;

        // Put default format on top
        if (formats && defaultFormat) {
            formats = formats.filter(item => item !== defaultFormat);
            formats.unshift(defaultFormat);
        }

        return formats || ['pdf', 'jpg', 'png', 'svg'];
    }

    get defaultFormat() {
        const defaultFormat = this._layouts?.[this._printTemplate]?.default_format;
        return defaultFormat || 'pdf';
    }

    get printDPIs() {
        let DPIs = this._layouts?.[this._printTemplate]?.dpi_available;
        return DPIs || ['100', '200', '300'];
    }

    get defaultDPI() {
        const defaultDPI = this._layouts?.[this._printTemplate]?.default_dpi;
        return defaultDPI || '100';
    }

    /**
     * Update print template
     * @param {string | number} index - Index of the print template
     */
    set printTemplate(index){
        // No print templates defined do nothing
        if (this._printTemplates.length == 0) {
            return;
        }

        this._printTemplate = index;

        this._printFormat = this.defaultFormat;
        this._printDPI = this.defaultDPI;

        this._mainMapID = 'map0';
        this._overviewMapId = undefined;

        // Get maps id
        // Currently we only support one main map with an optional overview map
        const templateMaps = this._printTemplates[index].maps;
        if(templateMaps.length === 2){
            if(templateMaps[0]?.overviewMap){
                this._mainMapID = templateMaps[1].id;
                this._overviewMapId = templateMaps[0].id;
            }
            if(templateMaps[1]?.overviewMap){
                this._mainMapID = templateMaps[0].id;
                this._overviewMapId = templateMaps[1].id;
            }
        }

        // Change mask size. Only main map mask is shown
        // Width/height are in mm by default. Convert to pixels
        const templateMap = templateMaps.filter(map => map.id == this._mainMapID)?.[0]
        this._maskWidth = templateMap?.width / 1000 * INCHES_PER_METER * DOTS_PER_INCH;
        this._maskHeight = templateMap?.height / 1000 * INCHES_PER_METER * DOTS_PER_INCH;

        // Keep overview map extent and ratio to request it as defined in the layout
        const overviewMap = templateMaps.filter(map => map.id == this._overviewMapId)?.[0];
        this._overviewMapExtent = overviewMap?.extent;
        this._overviewMapRatio = overviewMap?.height ? overviewMap.width / overviewMap.height : undefined;

        mainLizmap.map.getView().changed();

        render(this._template(), this);
    }

    set printScale(scale){
        this._printScale = scale;
        // When user manually enters a value, switch to custom mode if not already in it
        if (!this._useCustomScale && !this._printScales.includes(this._printScale)) {
            this._useCustomScale = true;
        }
        mainLizmap.map.getView().changed();
    }
}
