/**
 * @module legacy/switch-layers-actions.js
 * @name Switch layer actions
 * @copyright 2023 3Liz
 * @license MPL-2.0
 */

import { getFilteredLayers } from '../modules/Utils.js';

var lizLayerActionButtons = function() {

    let initialConfig = null;
    let lizmapState = null;
    let lizmapMap = null;
    let lizmapAction = null;
    let lizmapPermalink = null;
    var featureTypes = null;

    /**
     *
     * @param html
     */
    function fillSubDock( html ){
        $('#sub-dock').html( html );

        // Style opacity button
        $('#sub-dock a.btn-opacity-layer').each(function(){
            var v = $(this).text();
            var op = parseInt(v) / 100 - 0.3;
            $(this).css('background-color', 'rgba(0,0,0,'+op+')' );
            $(this).css('background-image', 'none');
            $(this).css('text-shadow', 'none');
            if( parseInt(v) > 60 )
                $(this).css('color', 'lightgrey');
        });

        // activate link buttons
        $('div.sub-metadata button.link')
            .click(function(){
                var self = $(this);
                if (self.hasClass('disabled'))
                    return false;
                var windowLink = self.val();
                // Test if the link is internal
                if(lizMap.constants.MEDIA_REGEX.test(windowLink)){
                    var mediaLink = globalThis['lizUrls'].media + '?' + new URLSearchParams(globalThis['lizUrls'].params);
                    windowLink = mediaLink+'&path=/'+windowLink;
                }
                // Open link in a new window
                window.open(windowLink);
            });
        $('#hide-sub-dock').click(function(){
            var itemName = $(this).val();
            var itemConfig = lizMap.config.layers[itemName];
            var itemType = 'baselayer';
            if('type' in itemConfig)
                itemType = itemConfig.type;

            lizMap.events.triggerEvent("lizmapswitcheritemselected",
                { 'name': itemName, 'type': itemType, 'selected': false}
            );

            document.querySelector('lizmap-treeview').itemNameSelected = undefined;
        });
    }

    /**
     *
     * @param aName
     */
    function getLayerMetadataHtml( aName ){
        var html = '';
        var metadatas = {
            title: aName,
            type: 'layer',
            abstract: null,
            link: null,
            styles: null,
            isBaselayer: false,
            actions: null
        };
        if( aName in lizMap.config.layers ){
            var layerConfig = lizMap.config.layers[aName];
            metadatas.title = layerConfig.title;
            metadatas.type = layerConfig.type;
            if( layerConfig.abstract )
                metadatas.abstract = layerConfig.abstract;
            if( layerConfig.link  )
                metadatas.link = layerConfig.link;
            if( layerConfig.styles && layerConfig.styles.length > 1 )
                metadatas.styles = layerConfig.styles

            // Add actions
            if (lizmapAction === null) {
                lizmapAction = lizMap.mainLizmap.action;
            }
            let layerActions = lizmapAction.getActions('layer', layerConfig.id);
            if (layerActions.length) metadatas.actions = layerActions;

        }
        if( lizmapMap.getActiveBaseLayer()?.get("name") == aName ){
            metadatas.type = 'layer';
            metadatas.isBaselayer = true;
        }

        if( metadatas ){
            var layerConfig = lizMap.config.layers[aName];

            // Header
            html+= '<div class="sub-metadata">';
            html+= '<h3>';
            html+='    <span class="title">';
            html+='        <span class="icon"></span>';
            html+='        <span class="text">'+lizDict['layer.metadata.title']+'</span>';
            html+='    </span>';
            html+='</h3>';

            // Content
            html+= '<div class="menu-content">';

            // Metadata
            html+= '    <dl style="font-size:0.8em;">';
            html+= '        <dt>'+lizDict['layer.metadata.layer.name']+'</dt>';
            html+= '        <dd>'+metadatas.title+'</dd>';
            html+= '        <dt>'+lizDict['layer.metadata.layer.type']+'</dt>';
            html+= '        <dd>'+lizDict['layer.metadata.layer.type.' + metadatas.type]+'</dd>';

            // Zoom
            html+= '        <dt>'+lizDict['layer.metadata.zoomToExtent.title']+'</dt>';
            html+= '<dd><button class="btn btn-sm layerActionZoom" title="'+lizDict['layer.metadata.zoomToExtent.title']+'" value="'+aName+'"><i class="icon-zoom-in"></i></button></dd>';

            // Tools
            var isBaselayer = '';
            if(metadatas.isBaselayer){
                isBaselayer = 'baselayer';
            }

            let options = '';

            // Styles
            if( metadatas.styles ){
                const layer = lizmapState.rootMapGroup.getMapLayerByName(aName);
                options = '';
                for( var st in metadatas.styles ){
                    st = metadatas.styles[st];
                    if( st == layer.wmsSelectedStyleName )
                        options += '<option value="'+st+'" selected>'+st+'</option>';
                    else
                        options += '<option value="'+st+'">'+st+'</option>';
                }
                if( options != '' ){
                    html+= '        <dt>'+lizDict['layer.metadata.style.title']+'</dt>';
                    html+= '<dd>';
                    html+= '<input type="hidden" class="styleLayer '+isBaselayer+'" value="'+aName+'">';
                    html+= '<select class="styleLayer form-select '+isBaselayer+'">';
                    html+= options;
                    html+= '</select>';
                    html+= '</dd>';
                }
            }
            // Opacity
            html+= '        <dt>'+lizDict['layer.metadata.opacity.title']+'</dt>';
            html+= '<dd>';
            html+= '<input type="hidden" class="opacityLayer '+isBaselayer+'" value="'+aName+'">';

            const currentOpacity = metadatas.isBaselayer ?
                lizmapState.baseLayers.getBaseLayerByName(aName).opacity :
                lizmapState.layersAndGroupsCollection.getLayerOrGroupByName(aName).opacity;
            var opacities = lizMap.config.options.layersOpacities;
            if (typeof opacities === 'undefined') {
                opacities = [0.2, 0.4, 0.6, 0.8, 1];
            }
            for ( var i=0, len=opacities.length; i<len; i++ ) {
                var oactive = '';
                if(currentOpacity == opacities[i])
                    oactive = 'active';
                html+= '<a href="#" class="btn btn-sm btn-opacity-layer '+ oactive+' '+ opacities[i]*100+'">'+opacities[i]*100+'</a>';
            }
            html+= '</dd>';

            // Export
            if ( initialConfig.options.exportLayers
                && featureTypes != null
                && featureTypes.length != 0
                && layerConfig.typename != undefined) {
                options = '';
                // Check export enabled
                // By default, export is enabled for all layers with typename
                let exportEnabled = true;
                // If attribute layers is defined, we have to check if the publisher
                // has disabled export in attribute table config
                if (initialConfig.hasAttributeLayers) {
                    const attrLayersConfig = initialConfig.attributeLayers;
                    const attrLayerConfigs = attrLayersConfig.layerConfigs;
                    const attrLayerConfig = attrLayerConfigs.find(layer => layer.id === layerConfig.id);
                    const attrLayerConfigsWithExport = attrLayerConfigs.filter(attr => attr.exportEnabled);
                    // If some layers have export disabled, we have to check if the current layer is in the list
                    if (attrLayerConfigs.length != attrLayerConfigsWithExport.length) {
                        const attrLayerConfigWithExport = attrLayerConfigsWithExport.find(layer => layer.id === layerConfig.id);
                        // If the layer is not in the list, export is disabled
                        // else export is available as definde in attribute layer config
                        exportEnabled = (attrLayerConfigWithExport !== undefined);
                    }
                    // Build export options
                    if (exportEnabled && attrLayerConfig) {
                        attrLayerConfig.getEffectiveExportFormats(
                            initialConfig.vectorLayerResultFormat
                        ).forEach(format => {
                            options += `<option value="${format}">${format}</option>`;
                        });
                    }
                }
                if (exportEnabled && options == '') {
                    ['GeoJSON', 'GML'].concat(
                        initialConfig.vectorLayerResultFormat.filter(format => {
                            return ['gml2', 'gml3', 'geojson'].indexOf(format.toLowerCase()) == -1;
                        })
                    ).forEach(format => {
                        options += `<option value="${format}">${format}</option>`;
                    });
                }
                // Export layer
                if( options != '' && exportEnabled) {
                    html+= '        <dt>'+lizDict['layer.metadata.export.title']+'</dt>';
                    html+= '<dd class="d-flex exportLayer container">';
                    html+= '<select class="exportLayer form-select '+isBaselayer+'">';
                    html+= options;
                    html+= '</select>';
                    html+= '<button class="btn btn-sm exportLayer '+isBaselayer+'" title="'+lizDict['layer.metadata.export.title']+'" value="'+aName+'"><i class="icon-download"></i></button>';
                    html+= '</dd>';
                }
            }

            if( metadatas.abstract ){
                html+= '        <dt>'+lizDict['layer.metadata.layer.abstract']+'</dt>';
                html+= '        <dd>'+metadatas.abstract+'</dd>';
            }

            // Actions
            if (metadatas.actions) {
                html+= '        <dt>'+lizDict['action.title']+'</dt>';
                html += `
                <div class="layer-action-selector-container">
                    <lizmap-action-selector id="lizmap-layer-action-${layerConfig.id}" title="${lizDict['action.form.select.help']}"
                        no-selection-warning="${lizDict['action.form.select.warning']}"
                        action-scope="layer" action-layer-id="${layerConfig.id}"
                    ></lizmap-action-selector>
                <div>
                `;
            }

            html+= '    </dl>';

            // Link
            if( metadatas.link  ){
                html+= '    <button class="btn link layer-info" name="link" title="'+lizDict['layer.metadata.layer.info.see']+'" value="'+metadatas.link+'">'+lizDict['layer.metadata.layer.info.see']+'</button>';
            }

            // Style
            html+= '</div>';
            html+= '</div>';
            html+= '<button id="hide-sub-dock" class="btn btn-sm float-end" name="close" title="'+lizDict['generic.btn.close.title']+'" value="'+aName+'">'+lizDict['generic.btn.close.title']+'</button>';
        }

        return html;
    }

    /**
     *
     * @param layerName
     * @param selected
     */
    function toggleMetadataSubDock(layerName, selected){
        // Layer config
        const layerConfig = initialConfig.layers.getLayerConfigByLayerName(layerName);
        // Layer state
        const layerState = lizMap.mainLizmap.state.layersAndGroupsCollection.getLayerOrGroupByName(layerName);
        // Find the attribute layer config, can be undefined
        const attrLayerConfig = initialConfig.hasAttributeLayers ? initialConfig.attributeLayers.layerConfigs.find(
            layer => layer.id === layerConfig.id
        ) : null;

        /**
         * Listener for `layer.selection.changed` to enable/disable the export layer button
         * @param {LayerSelectionChanged} evt
         */
        const layerSelectionChanged = (evt) => {
            const exportButton = document.querySelector('#sub-dock button.exportLayer');
            // Check if the export is still here
            if (exportButton === null) {
                return;
            }
            if (evt.selectedFeatures.length > 0 && evt.selectedFeatures.length <= attrLayerConfig.exportMaxFeatures) {
                exportButton.disabled = false;
                document.querySelector('#sub-dock .container.exportLayer').title = '';
            } else {
                exportButton.disabled = true;
                if (evt.selectedFeatures.length == 0) {
                    document.querySelector('#sub-dock .container.exportLayer').title = lizDict['switcher.layer.export.warn.no.features'];
                } else {
                    document.querySelector('#sub-dock .container.exportLayer').title = lizDict['switcher.layer.export.warn.less.features'];
                }
            }
        }

        /**
         * Listener for `layer.filter.changed` to enable/disable not the export layer button
         * @param {LayerFilterChanged} evt
         */
        const layerFilterChanged = (evt) => {
            if (!layerState.isFiltered) {
                return;
            }
            const exportButton = document.querySelector('#sub-dock button.exportLayer');
            // Check if the export is still here
            if (exportButton === null) {
                return;
            }
            const filteredFeaturesLength = lizMap.config.layers[evt.name]['filteredFeatures'].length;
            if (filteredFeaturesLength > 0 && filteredFeaturesLength <= attrLayerConfig.exportMaxFeatures) {
                document.querySelector('#sub-dock button.exportLayer').disabled = false;
                document.querySelector('#sub-dock .container.exportLayer').title = '';
            } else {
                document.querySelector('#sub-dock button.exportLayer').disabled = true;
                document.querySelector('#sub-dock .container.exportLayer').title = lizDict['switcher.layer.export.warn.no.features'];
            }
        }

        if( selected ){
            // Build layer metadata HTML
            var html = getLayerMetadataHtml( layerName );
            // append HTML to DOM in sub-dock
            fillSubDock( html );

            // manage export layer button
            if (initialConfig.options.exportLayers && initialConfig.hasAttributeLayers) {
                // Check if layer has export limited
                if (attrLayerConfig && attrLayerConfig.exportLimited) {
                    // Disable by default the export layer button because export is limited to some features.
                    document.querySelector('#sub-dock button.exportLayer').disabled = true;
                    document.querySelector('#sub-dock .container.exportLayer').title = lizDict['switcher.layer.export.warn.no.features'];
                    // Check if there are already selected features to enable the export button
                    if (layerState.selectedFeatures.length > 0 && layerState.selectedFeatures.length <= attrLayerConfig.exportMaxFeatures) {
                        document.querySelector('#sub-dock button.exportLayer').disabled = false;
                        document.querySelector('#sub-dock .container.exportLayer').title = '';
                    } else if (layerState.selectedFeatures.length > attrLayerConfig.exportMaxFeatures) {
                        document.querySelector('#sub-dock .container.exportLayer').title = lizDict['switcher.layer.export.warn.less.features'];
                    }
                    // Check if there are already filtered features to enable the export button
                    if (layerState.isFiltered) {
                        const filteredFeaturesLength = lizMap.config.layers[layerName]['filteredFeatures'].length;
                        if (filteredFeaturesLength > 0 && filteredFeaturesLength <= attrLayerConfig.exportMaxFeatures) {
                            document.querySelector('#sub-dock button.exportLayer').disabled = false;
                            document.querySelector('#sub-dock .container.exportLayer').title = '';
                        }
                    }
                    // Add listeners
                    layerState.addListener(layerSelectionChanged, 'layer.selection.changed');
                    layerState.addListener(layerFilterChanged, 'layer.filter.changed');
                }
            }

        } else {
            // manage listeners added to enable/disable export layer button
            if (initialConfig.options.exportLayers && initialConfig.hasAttributeLayers) {
                // Check if layer has export limited
                if (attrLayerConfig && attrLayerConfig.exportLimited) {
                    // Remove listeners
                    layerState.removeListener(layerSelectionChanged, 'layer.selection.changed');
                    layerState.removeListener(layerFilterChanged, 'layer.filter.changed');
                }
            }
            $('#sub-dock').hide().html( '' );
            return;
        }

        var subDockVisible = ( $('#sub-dock').css('display') != 'none' );
        if( !subDockVisible ){
            $('#sub-dock').show();
        }
    }

    lizMap.events.on({

        'uicreated': function(){
            // When true, apply a map theme for its tree state only, keeping the
            // layers visibility that the automatic permalink restored from the URL.
            // See the activation below.
            let keepPermalinkVisibility = false;
            // When true, the theme is applied without being marked as active and
            // without firing mapthemechanged: the layers visibility restored by the
            // automatic permalink does not match any map theme.
            let treeStateOnly = false;
            initialConfig = lizMap.mainLizmap.initialConfig;
            lizmapState = lizMap.mainLizmap.state;
            lizmapMap = lizMap.mainLizmap.map;

            // Check if a group is in a theme nodes list (checked or expanded groups).
            // Groups and subgroups are separated by a '/'.
            const isInList = (nodeList, wmsName, name) => {
                // First check for exact matches (full path or simple name)
                if (nodeList.includes(wmsName) || nodeList.includes(name)) {
                    return true;
                }

                // For nested groups: check if this group matches the last component of a path
                // Example: if checkedGroupNodes has "ALKIS/Beschriftung",
                // then the "Beschriftung" subgroup should match, but "ALKIS" parent should NOT
                for (const nodePath of nodeList) {
                    // Skip paths without separator (already handled by exact match above)
                    if (!nodePath.includes('/')) {
                        continue;
                    }

                    // Get the last component of the path
                    const lastPart = nodePath.split('/').pop();

                    // Only match if wmsName or name equals the LAST part
                    if (wmsName === lastPart || name === lastPart) {
                        return true;
                    }
                }

                return false;
            };

            // Check if the current layers state (checked layers and groups, layer
            // styles, base layer) is the one the theme would apply. Used to find the
            // theme restored by the automatic permalink on a page reload.
            const themeMatchesLayersState = (theme) => {
                const themeLayers = theme?.layers || {};
                const checkedGroupNodes = theme?.checkedGroupNode || [];

                for (const item of lizmapState.layerTree.findTreeLayersAndGroups()) {
                    if (item.mapItemState.itemState.type === "group") {
                        if (item.checked !== isInList(checkedGroupNodes, item.wmsName, item.name)) {
                            return false;
                        }
                        continue;
                    }

                    const layerParams = themeLayers[item.layerConfig.id];
                    if (item.checked !== !!layerParams) {
                        return false;
                    }
                    // Compare the style only if the theme one is known by the layer
                    const style = layerParams?.style;
                    if (style
                        && item.wmsStyles?.some(wmsStyle => wmsStyle.wmsName === style)
                        && item.wmsSelectedStyleName !== style) {
                        return false;
                    }
                }

                // Base layer, as selected when the theme is applied
                if (checkedGroupNodes.includes("baselayers/project-background-color")) {
                    return lizmapState.baseLayers.selectedBaseLayerName === "project-background-color";
                }
                for (const baseLayer of lizmapState.baseLayers.getBaseLayers()) {
                    if (baseLayer.layerConfig && themeLayers[baseLayer.layerConfig.id]) {
                        return lizmapState.baseLayers.selectedBaseLayerName === baseLayer.name;
                    }
                }

                return true;
            };

            // Display theme switcher if any
            if ('themes' in lizMap.config){
                var themes = lizMap.config.themes;
                var themeSelector = '<div id="theme-selector" class="btn-group">';
                // data-bs-display="static": Popper shifts the menu off its button, see #7223
                themeSelector += '<button class="btn btn-sm dropdown-toggle" data-bs-toggle="dropdown" data-bs-display="static" type="button" aria-expanded="false" title="' + lizDict['switcherLayersActions.themeSelector.title'] +'"><i class="icon-none qgis_sprite mActionShowAllLayers"></i></button>';
                themeSelector += '<ul class="dropdown-menu dropdown-menu-end">';

                for (var themeName in themes) {
                    themeSelector += '<li><button class="dropdown-item" type="button" data-theme="' + themeName + '">' + themeName + '</button></li>';
                }

                themeSelector += '</ul>';
                themeSelector += '</div>';

                $('#switcher-layers-actions').prepend(themeSelector);

                // Handle theme switching
                $('#theme-selector .dropdown-menu').on('click', 'button', function () {
                    const preserveVisibility = keepPermalinkVisibility;
                    const silent = treeStateOnly;
                    // Set theme as active
                    $('#theme-selector button').removeClass('active');
                    if (!silent) {
                        $(this).addClass('active');
                    }

                    const themeNameSelected = $(this).text();

                    if (themeNameSelected in lizMap.config.themes){
                        const themeSelected = lizMap.config.themes[themeNameSelected];

                        // Groups and subgroups are separated by a '/'. Keep full paths for proper matching
                        const checkedGroupNodes = themeSelected?.checkedGroupNode || [];
                        const expandedGroupNodes = themeSelected?.expandedGroupNode || [];
                        const expandedLegendNodes = themeSelected?.expandedLegendNode || [];
                        const checkedLegendNodes = themeSelected?.checkedLegendNodes || {};

                        const allItems = lizmapState.layerTree.findTreeLayersAndGroups();

                        // Suspend permalink updates during theme application
                        // This prevents "Too many Location/History API calls" error
                        if (lizmapPermalink === null) {
                            lizmapPermalink = lizMap.mainLizmap.permalink;
                        }
                        if (lizmapPermalink) {
                            // Save original _writeURLFragment method
                            lizmapPermalink._originalWriteURLFragment = lizmapPermalink._writeURLFragment;
                            // Replace with no-op function during theme application
                            lizmapPermalink._writeURLFragment = () => {};
                        }

                        // STEP 1: Set ALL layers (ON if in theme, OFF if not)
                        for (const item of allItems) {
                            if (item.mapItemState.itemState.type === "group") {
                                continue; // Skip groups
                            }

                            const layerParams = themeSelected?.layers?.[item.layerConfig.id];
                            if (!layerParams) {
                                // Layer not in theme: uncheck it
                                if (!preserveVisibility) {
                                    item.checked = false;
                                }
                                item.expanded = false;
                                continue;
                            }

                            const style = layerParams?.style;
                            if (style && !preserveVisibility) {
                                item.wmsSelectedStyleName = style;
                            }

                            // Layer in theme: check it
                            if (!preserveVisibility) {
                                item.checked = true;
                            }
                            item.expanded = layerParams?.expanded === "1" || layerParams?.expanded === true;

                            // Handle legend node states (symbology categories)
                            const layerId = item.layerConfig.id;
                            const layerCheckedLegendNodes = checkedLegendNodes[layerId];
                            const hasCheckedLegendNodes = layerId in checkedLegendNodes;

                            // Define function to apply legend node states
                            const applyLegendNodeStates = () => {
                                const symbologyChildren = item.symbologyChildren;

                                if (symbologyChildren.length > 0) {
                                    // Handle checked state
                                    if (hasCheckedLegendNodes) {
                                        // Layer has checked-legend-nodes defined in theme:
                                        // Toggle rule checkbox based on layer configuration
                                        for (const symbol of symbologyChildren) {
                                            if (!preserveVisibility) {
                                                symbol.checked = layerCheckedLegendNodes.includes(symbol.ruleKey);
                                            }
                                        }
                                    } else {
                                        // Layer in theme but no checked-legend-nodes defined:
                                        // Check all symbology children (default/full state)
                                        for (const symbol of symbologyChildren) {
                                            if (!preserveVisibility) {
                                                symbol.checked = true;
                                            }
                                        }
                                    }

                                    // Handle expanded state
                                    for (const symbol of symbologyChildren) {
                                        symbol.expanded = expandedLegendNodes.includes(symbol.ruleKey);
                                    }
                                }
                            };

                            // Apply states either immediately or when symbology loads
                            if (item.symbology === null) {
                                // Symbology not loaded yet, listen for the change event
                                const onSymbologyChanged = (evt) => {
                                    applyLegendNodeStates();
                                    // Remove listener after applying states
                                    setTimeout(() => item.removeListener(onSymbologyChanged, 'layer.symbology.changed'), 10);
                                };
                                item.addListener(onSymbologyChanged, 'layer.symbology.changed');
                            } else {
                                // Symbology already loaded, apply immediately
                                applyLegendNodeStates();
                            }
                        }

                        // STEP 2: Set groups checked/expanded state based on theme configuration
                        // Use a two-pass approach to handle automatic parent checking:
                        // - Pass 1: Set all groups (child groups will auto-check parents)
                        // - Pass 2: Uncheck parent groups that shouldn't be checked

                        // Pass 2a: Set all groups checked/expanded state
                        // Note: Setting child groups to checked will auto-propagate to parents
                        for (const item of allItems) {
                            if (item.mapItemState.itemState.type !== "group") {
                                continue; // Skip layers
                            }

                            if (!preserveVisibility) {
                                item.checked = isInList(checkedGroupNodes, item.wmsName, item.name);
                            }
                            item.expanded = isInList(expandedGroupNodes, item.wmsName, item.name);
                        }

                        // Pass 2b: Fix parent groups that were auto-checked but shouldn't be
                        // When a child group is checked, it automatically checks the parent.
                        // This pass unchecks parents that aren't explicitly in the theme.
                        for (const item of allItems) {
                            if (item.mapItemState.itemState.type !== "group") {
                                continue; // Skip layers
                            }

                            // Only check groups that are currently checked
                            if (!item.checked) {
                                continue;
                            }

                            // Verify if this group should actually be checked per the theme
                            const shouldBeChecked = isInList(checkedGroupNodes, item.wmsName, item.name);

                            // If it's checked but not in the theme list, uncheck it
                            if (!shouldBeChecked && !preserveVisibility) {
                                item.checked = false;
                            }
                        }

                        // Resume permalink updates after theme application
                        if (lizmapPermalink && lizmapPermalink._originalWriteURLFragment) {
                            // Restore original _writeURLFragment method
                            lizmapPermalink._writeURLFragment = lizmapPermalink._originalWriteURLFragment;
                            delete lizmapPermalink._originalWriteURLFragment;
                            // Clear the suspend flag if this is the initial theme activation
                            if (lizmapPermalink._suspendInitialWrite) {
                                delete lizmapPermalink._suspendInitialWrite;
                            }
                            // Manually trigger one permalink update now that all changes are done
                            lizmapPermalink._writeURLFragment();
                        }

                        // Set baseLayers checked state
                        if (themeSelected?.checkedGroupNode?.includes("baselayers/project-background-color")) {
                            if (!preserveVisibility) {
                                lizmapState.baseLayers.selectedBaseLayerName = "project-background-color";
                            }
                        } else {
                            for (const baseLayer of lizmapState.baseLayers.getBaseLayers()) {
                                if (!baseLayer.layerConfig) {
                                    continue;
                                }
                                if (themeSelected?.layers?.[baseLayer.layerConfig.id]) {
                                    if (!preserveVisibility) {
                                        lizmapState.baseLayers.selectedBaseLayerName = baseLayer.name;
                                    }
                                    break;
                                }
                            }
                        }

                        // Trigger map theme event
                        if (!silent) {
                            lizMap.events.triggerEvent("mapthemechanged",
                                {
                                    'name': themeNameSelected,
                                    'config': themeSelected
                                }
                            );
                        }
                    }
                });

                // Trigger event with the list of mapThemes
                lizMap.events.triggerEvent("mapthemesadded",
                    {
                        'themes': themes
                    }
                );

                if (lizmapPermalink === null) {
                    lizmapPermalink = lizMap.mainLizmap.permalink;
                }
                const urlParameters = (new URL(document.location)).searchParams;
                // An explicitly shared permalink (or a mapTheme parameter) defines the
                // layers state and must fully win over the first map theme.
                const explicitPermalinkInUrl = window.location.hash !== ''
                    && !initialConfig.options.automatic_permalink
                    && (!initialConfig.options.short_link_permalink || !!lizmapPermalink?.currentPermalinkProperties);
                const explicitLayersStateInUrl = explicitPermalinkInUrl || urlParameters.has('mapTheme');
                // The automatic permalink restores the layers state on every (re)load. A
                // map theme is still applied, but only for its tree state (expanded nodes,
                // active theme, mapthemechanged event); it must not override the restored
                // layers visibility.
                const automaticPermalinkInUrl = !!initialConfig.options.automatic_permalink
                    && window.location.hash !== '';

                // Activate first map theme on load
                if (initialConfig.options.activateFirstMapTheme && !explicitLayersStateInUrl) {
                    // Prevent permalink from writing until after first theme is applied
                    if (lizmapPermalink) {
                        lizmapPermalink._suspendInitialWrite = true;
                    }
                    let themeButton = document.querySelector('#theme-selector .dropdown-menu li:first-child button');
                    if (automaticPermalinkInUrl) {
                        keepPermalinkVisibility = true;
                        // The restored layers may come from another theme than the first
                        // one: mark the matching theme as active. If none matches, the
                        // first theme only provides the tree state and no theme is active.
                        const matchingThemeName = Object.keys(themes)
                            .find(name => themeMatchesLayersState(themes[name]));
                        if (matchingThemeName !== undefined) {
                            themeButton = [...document.querySelectorAll('#theme-selector .dropdown-menu button')]
                                .find(button => button.dataset.theme === matchingThemeName);
                        } else {
                            treeStateOnly = true;
                        }
                    }
                    themeButton.click();
                    keepPermalinkVisibility = false;
                    treeStateOnly = false;
                }
                if (urlParameters.has('mapTheme')) {
                    const urlMapTheme = urlParameters.get('mapTheme');
                    document.querySelector('#theme-selector button[data-theme="'+urlMapTheme+'"]').click();
                }
            }

            featureTypes = initialConfig.vectorLayerFeatureTypeList;

            // Expand all or unfold all
            document.getElementById('layers-unfold-all').addEventListener('click', () => {
                document.querySelectorAll('lizmap-treeview .expandable').forEach(element => element.classList.add('expanded'));
            });
            document.getElementById('layers-fold-all').addEventListener('click', () => {
                document.querySelectorAll('lizmap-treeview .expandable').forEach(element => element.classList.remove('expanded'));
            });

            // Activate get-baselayer-metadata button
            $('#get-baselayer-metadata').click(function(){

                $('#hide-sub-dock').click();

                const activeBaseLayerName = lizmapMap.getActiveBaseLayer().get("name");
                if( !activeBaseLayerName ){
                    return false;
                }

                lizMap.events.triggerEvent("lizmapswitcheritemselected",
                    { 'name': activeBaseLayerName, 'type': 'baselayer', 'selected': true}
                );
                return false;
            });

            // Zoom
            $('#content').on('click', 'button.layerActionZoom', function(){
                var layerName = $(this).val();
                if( !layerName ){
                    return false;
                }

                var itemConfig = lizMap.config.layers[layerName];
                if( itemConfig.type == 'baselayer' )
                    lizMap.map.zoomToMaxExtent();

                var mapProjection = lizMap.map.getProjection();
                if(mapProjection == 'EPSG:900913')
                    mapProjection = 'EPSG:3857';

                if ( !('extent' in itemConfig) ) {
                    console.log('The layer extent information has not been found in config');
                    console.log(itemConfig);
                    return false;
                }
                if ( !('crs' in itemConfig) ) {
                    console.log('The layer crs information has not been found in config');
                    console.log(itemConfig);
                    return false;
                }
                var lBounds = OpenLayers.Bounds.fromArray(itemConfig['extent']);
                lBounds = lBounds.transform(itemConfig['crs'],mapProjection);

                lizMap.map.zoomToExtent( lBounds );

                return false;
            });

            // Styles
            $('#content').on('change', 'select.styleLayer', function(){

                // Get chosen style
                var eStyle = $(this).val();

                // Get layer name and type
                var h = $(this).parent().find('input.styleLayer');
                var name = h.val();
                var isBaselayer = h.hasClass('baselayer');
                if( !name )
                    return false;

                // Get layer
                let layer;
                if (isBaselayer) {
                    layer = lizMap.map.baseLayer;
                } else {
                    layer = lizmapState.rootMapGroup.getMapLayerByName(name);
                }

                // Set style
                layer.wmsSelectedStyleName = eStyle;
            });

            // Opacity
            $('#content').on('click', 'a.btn-opacity-layer', function(){

                // Get chosen opacity
                var eVal = $(this).text();
                var opacity = parseInt(eVal) / 100;

                // Get layer name and type
                var h = $(this).parent().find('input.opacityLayer');
                var eName = h.val();
                if( !eName ){
                    return false;
                }

                const isBaselayer = lizmapMap.getActiveBaseLayer()?.get("name") == eName;

                // Get layer
                const layer = isBaselayer ?
                    lizmapState.baseLayers.getBaseLayerByName(eName) :
                    lizmapState.layersAndGroupsCollection.getLayerOrGroupByName(eName);

                // Set opacity
                if( layer ) {
                    layer.opacity = opacity;
                    $('a.btn-opacity-layer').removeClass('active');
                    $('a.btn-opacity-layer.' + opacity*100).addClass('active');
                }

                // Blur dropdown or baselayer button
                $('#switcher').click();

                return false;
            });

            // Export
            $('#sub-dock').on('click', 'button.exportLayer', function(){
                var eName = $(this).val();
                var eFormat = $(this).parent().find('select.exportLayer').val();
                lizMap.exportVectorLayer( eName, eFormat );
                return false;
            });

            // Cancel Lizmap global filter
            $('#layerActionUnfilter').click(function(){
                // Remove filter on all filtered layers; the selection
                // tool can filter several layers at once (#1551)
                const filteredLayers = getFilteredLayers(lizMap.config.layers);
                if (!filteredLayers.length)
                    return false;
                filteredLayers.forEach(lName => lizMap.events.triggerEvent('layerfeatureremovefilter',
                    { 'featureType': lName }
                ));
                lizMap.lizmapLayerFilterActive = null;
                $(this).hide();

                return false;
            });

            lizMap.events.on({
                dockclosed: function(e) {
                    if ( e.id == 'switcher' ) {
                        $('#hide-sub-dock').click();
                    }
                },
                lizmapbaselayerchanged: function(e) {
                    if ( $('#sub-dock').is(':visible') ) {
                        var subDockLayer = $('#hide-sub-dock').val();
                        if ( $('#switcher-baselayer-select').find('option[value="'+subDockLayer+'"]').length != 0 ) {
                            if ( subDockLayer != $('#switcher-baselayer-select').val() ) {
                                lizMap.events.triggerEvent("lizmapswitcheritemselected",
                                    { 'name': e.layer.name, 'type': 'baselayer', 'selected': true}
                                );
                            }
                        }
                    }
                }
            });

        },
        'lizmapswitcheritemselected': function(evt){

            // Get item properties
            var itemName = evt.name;
            var itemType = evt.type;
            var itemSelected = evt.selected;
            var itemConfig = {};
            // Get item Lizmap config
            if( itemType == 'baselayer'){
                var layerName = lizMap.getLayerNameByCleanName( lizMap.cleanName(itemName) );
                if( layerName ){
                    itemName = layerName;
                }
            } else {
                itemConfig = lizMap.config.layers[itemName];
            }

            // Change action buttons values
            var btValue = itemName;
            if( !itemSelected )
                btValue = '';

            const oldValue = $('#switcher-layers-actions button').val();
            if (oldValue !== btValue) {
                $('#switcher-layers-actions button').val( btValue );

                // Toggle buttons depending on itemType

                // Zoom to layer
                var zoomStatus = (!itemSelected || !('bbox' in itemConfig) );
                $('button.layerActionZoom').attr( 'disable', zoomStatus ).toggleClass( 'disabled', zoomStatus );

                // Refresh sub-dock content
                toggleMetadataSubDock(itemName, itemSelected);
            }
        }
    });
}();
