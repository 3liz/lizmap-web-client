/**
 * @module legacy/edition.js
 * @name Edition
 * @copyright 2023 3Liz
 * @license MPL-2.0
 */

var lizEdition = function() {

    /**
     * Prevent the user from quitting the page
     * when and editing session is active.
     * @param {Event} event
     */
    const beforeUnloadHandler = (event) => {
        if (lizMap.editionPending) {
            event.preventDefault();
            event.returnValue = '';
        }
    }
    window.addEventListener('beforeunload', beforeUnloadHandler);


    /**
     *
     * @param layerID
     * @param feature
     * @param relation
     */
    function FeatureEditionData(layerID, feature, relation) {
        /** @member {string} QGIS layer id */
        this.layerId = layerID;
        /** @member {object} QGIS layer config */
        this.config = null;
        /** @member {} */
        this.feature = feature;
        /** @member {} */
        this.relation = relation;
        /** @member {FeatureEditionData}  parent feature */
        this.parent = null;
        /** @member {boolean} backToParent tell if we can edit the parent after a save */
        this.backToParent = false;
        /** @member {[Geometry, FormData][]} new features to save on submit (features created after a split) */
        this.newfeatures = [];
        /**@member {string} pivot tell if the parent is in n to m relation with the child*/
        this.pivot = null;
    }
    FeatureEditionData.prototype = {
        setParentToEditAfterSave: function (parent) {
            this.backToParent = (!!parent);
            this.parent = parent;
        },
        get geometryType () {
            if (this.config) {
                return this.config.geometryType;
            }
            return '';
        },
    };

    /**
     * The edited layer and feature. The geometry is edited by the edition module, on the OpenLayers 10 map.
     */
    function EditionLayerData() {
        /** @member {boolean} If the layer is spatial or not */
        this.spatial = false;
        /** @member {string} Which submit button has been clicked */
        this.submitActor = 'submit';
        /** @member {FeatureEditionData}  the current data about the edited feature */
        this.currentFeature = null;
    }
    EditionLayerData.prototype = {
        get config () {
            return this.currentFeature ? this.currentFeature.config : null;
        },

        get geometryType () {
            if (this.currentFeature && this.currentFeature.config) {
                return this.currentFeature.config.geometryType;
            }
            return '';
        },

        get newfeatures () {
            return this.currentFeature.newfeatures
        },

        get id () {
            return this.currentFeature ? this.currentFeature.layerId : null;
        },

        get parent() {
            return this.currentFeature.parent;
        },

        clearLayers: function() {
            if (lizMap.mainLizmap.edition) {
                lizMap.mainLizmap.edition.clear();
            }
        },

        clear: function() {
            this.clearLayers();
            this.currentFeature = null;
            this.spatial = false;
            this.submitActor = 'submit';
        },

        /**
         * The edited geometry, in the map projection
         * @returns {object|null} The OpenLayers geometry, null if there is none
         */
        getGeometry: function() {
            if (!this.spatial || !lizMap.mainLizmap.edition) {
                return null;
            }
            return lizMap.mainLizmap.edition.geometry;
        },

        canEditParentFeature : function() {
            return (this.currentFeature.parent != null && this.currentFeature.backToParent);
        },

        restoreSplitFeatures : function() {
            lizMap.mainLizmap.edition.setSplitParts(
                this.currentFeature.newfeatures.map(function(newFeat){ return newFeat[0]; })
            );
        }
    };

    // Custom styles of the edit layers, see lizmapeditionfeatureinit
    lizMap.editionLayerStyles = {};

    var config = null;
    var layers = null;
    var map = null;
    var controls = null;

    // Is the edition ready, see addEditionControls
    var editionReady = false;

    // Edition layer data
    var editionLayer = new EditionLayerData();

    // Vertex typed in the coordinates form, in the map projection
    var typedVertex = null;
    // The geometry of the form is being displayed: the form already has it
    var loadingFormGeometry = false;

    /**
     * Display the geometry of the form, without writing it back to the form:
     * the projection round trip would change its last digits
     * @param {object} geometry - The geometry in the map projection
     */
    function displayFormGeometry(geometry) {
        loadingFormGeometry = true;
        try {
            lizMap.mainLizmap.edition.setGeometry(geometry);
        } finally {
            loadingFormGeometry = false;
        }
    }

    // Edition type : createFeature or modifyFeature
    var editionType = null;

    // Edition message timeout id
    var editionMessageTimeoutId = null;

    /**
     *
     */
    function cleanEditionMessage() {
        var $EditionMessage = $('#lizmap-edition-message');
        if ( $EditionMessage.length != 0 ) {
            $EditionMessage.remove();
        }
        editionMessageTimeoutId = null;
    }
    /**
     *
     * @param aMessage
     * @param aType
     * @param aClose
     */
    function addEditionMessage(aMessage, aType, aClose){
        if ( editionMessageTimeoutId ) {
            window.clearTimeout(editionMessageTimeoutId);
            editionMessageTimeoutId = null;
        }
        var $EditionMessage = $('#lizmap-edition-message');
        if ( $EditionMessage.length != 0 ) {
            $EditionMessage.remove();
        }
        lizMap.addMessage(aMessage, aType, aClose).attr('id','lizmap-edition-message');
        editionMessageTimeoutId = window.setTimeout(cleanEditionMessage, 5000);
    }

    /**
     * Check that the form can be used to create the new features of a split
     * @returns {boolean} True if the split can create new features
     */
    function canSplitFeature() {

        var form = $('#edition-form-container form');
        if (checkFormBeforeSubmit(form) !== 'ok') {
            // content of the form is not good, we couldn't create a new feature
            addEditionMessage(lizDict['edition.splitfeat.form.error'],'error',true);
            return false;
        }
        if (!form.attr('data-new-feature-action')) {
            addEditionMessage(lizDict['edition.splitfeat.tech.error'],'error',true);
            return false;
        }
        return true;
    }


    /**
     * The edited geometry has been cut by a split line: the largest part stays the edited geometry.
     * With the split tool, the other parts become new features, saved with the values of the form.
     * With the reshape tool, they are dropped.
     * @param {object} evt - The edition.geometry.split event
     */
    function afterFeatureSpliting(evt) {
        var edition = lizMap.mainLizmap.edition;
        if (evt.tool === 'reshape') {
            edition.applySplit(false);
        } else if (canSplitFeature()) {
            var form = $('#edition-form-container form');
            // Get edition datasource geometry column name
            var gColumn = form.find('input[name="liz_geometryColumn"]').val();
            var srid = form.find('input[name="liz_srid"]').val();
            edition.applySplit(true).forEach(function(geometry) {
                // create a new form that will be used to store the new feature
                var data = new FormData(form.get(0));
                data.set('liz_featureId', '');
                data.set('__JFORMS_TOKEN__', '');
                if (gColumn) {
                    data.set(gColumn, edition.geometryToWKT(geometry, srid));
                }
                editionLayer.newfeatures.push([geometry, data]);
            });
        } else {
            return;
        }
        $('#edition-geomtool-nodetool').click();
    }

    /**
     *
     */
    function deactivateDrawFeature() {
        typedVertex = null;
        lizMap.mainLizmap.edition.setPreview(null);
        $('#edition-point-coord-crs-layer').html(lizDict['edition.point.coord.crs.layer']).val('').hide();
        $('#edition-point-coord-crs-map').html(lizDict['edition.point.coord.crs.map']).val('').hide();
        $('#edition-point-coord-x').val('');
        $('#edition-point-coord-y').val('');
        if ( $('#edition-point-coord-geolocation').is(':checked') )
            $('#edition-point-coord-geolocation').click();
        $('#edition-point-coord-add').hide();
        $('#edition-segment-length').parents('.form-group').addClass('d-none');
        $('#edition-segment-angle').parents('.form-group').addClass('d-none');

        lizMap.events.triggerEvent("lizmapeditiondrawfeaturedeactivated",
            {
                'layerId': editionLayer['id'],
                'editionConfig': editionLayer['config']
            }
        );
    }

    /**
     *
     */
    function activateDrawFeature() {
        var eform = $('#edition-form-container form');
        var srid = eform.find('input[name="liz_srid"]').val();
        lizMap.mainLizmap.edition.registerProjection(srid, eform.find('input[name="liz_proj4"]').val());
        $('#edition-point-coord-crs-layer').html(lizDict['edition.point.coord.crs.layer']+' - EPSG:'+srid).val(srid).show();

        var mapSrid = lizMap.mainLizmap.edition.mapProjection.replace('EPSG:','');
        $('#edition-point-coord-crs-map').html(lizDict['edition.point.coord.crs.map']+' - EPSG:'+mapSrid).val(mapSrid).show();

        if ( editionLayer.geometryType == 'point' )
            $('#edition-point-coord-add').hide();
        else
            $('#edition-point-coord-add').show();

        $('#handle-point-coord').show();

        lizMap.events.triggerEvent("lizmapeditiondrawfeatureactivated",
            {
                'layerId': editionLayer['id'],
                'editionConfig': editionLayer['config']
            }
        );
    }

    /**
     * Display the vertex typed in the coordinates form
     */
    function keyUpPointCoord() {
        var edition = lizMap.mainLizmap.edition;
        var x = parseFloat($('#edition-point-coord-x').val());
        var y = parseFloat($('#edition-point-coord-y').val());
        var srid = $('#edition-point-coord-crs').val();
        if ( isNaN(x) || isNaN(y) || !srid ) {
            typedVertex = null;
        } else {
            // Transform the vertex in the map projection
            typedVertex = edition.fromProjection([x, y], srid);
            displaySegmentsLengthAndAngle(typedVertex);
        }
        edition.setPreview(typedVertex);
    }

    /**
     * Display the geolocation position when the edition is linked to it
     */
    function displayGeolocationVertex() {
        var edition = lizMap.mainLizmap.edition;
        var geolocation = lizMap.mainLizmap.geolocation;
        if (!$('#edition-point-coord-geolocation').is(':checked') || !edition.isDrawing || !geolocation.isTracking) {
            edition.setPreview(typedVertex);
            return;
        }
        var position = geolocation.getPositionInCRS(edition.mapProjection);
        if (position && position[0] && position[1]) {
            edition.setPreview(position);
            displayCoordinates(position);
        }
    }

    // Redraw layers
    /**
     *
     * @param layerId
     */
    function redrawLayers( layerId ) {
        var willBeRedrawnLayerIds = [layerId];

        //check relations
        if( 'relations' in config ) {
            for( var rx in config.relations ){
                // get children layer ids
                if( rx == layerId ) {
                    var layerRelations = config.relations[layerId];
                    for( var lid in layerRelations ) {
                        var relation = layerRelations[lid];
                        if ( $.inArray( relation.referencingLayer, willBeRedrawnLayerIds ) != -1 )
                            continue;
                        willBeRedrawnLayerIds.push( relation.referencingLayer );
                    }
                }
                // get pivot linked layer ids
                else if( rx == 'pivot' && layerId in config.relations.pivot) {
                    var pivotLayers = config.relations.pivot[layerId];
                    for( var pId in pivotLayers ) {
                        if ( $.inArray( pId, willBeRedrawnLayerIds ) != -1 )
                            continue;
                        willBeRedrawnLayerIds.push( pId );
                    }
                }
                // get parent layer id
                else {
                    if ( $.inArray( rx, willBeRedrawnLayerIds ) != -1 )
                        continue;
                    var layerRelations = config.relations[rx];
                    for( var lid in layerRelations ) {
                        var relation = layerRelations[lid];
                        if( relation.referencingLayer == layerId )
                            willBeRedrawnLayerIds.push( rx );
                    }
                }
            }
        }

        // Effectively redraw layers
        var redrawnLayerIds = [];
        while( willBeRedrawnLayerIds.length > 0 ) {
            var lid = willBeRedrawnLayerIds.shift();
            var childLayerConfig = lizMap.getLayerConfigById(
                lid,
                config.layers,
                'id'
            );

            // if no config
            if( !childLayerConfig )
                continue;

            var qgisName = childLayerConfig[0];
            childLayerConfig = childLayerConfig[1];

            if (!('geometryType' in childLayerConfig) || childLayerConfig.geometryType == 'none')
                continue;

            const olLayer = lizMap.mainLizmap.map.getLayerByName(qgisName);

            if (olLayer === undefined || !olLayer.getVisible()) {
                continue;
            }

            redrawLayerSource(olLayer.getSource());
        }
        return redrawnLayerIds;
    }

    /**
     * Ask an OpenLayers source to fetch its data again.
     *
     * `source.changed()` is not enough for the WMS sources: it drops the image
     * OpenLayers keeps, but the new request has the very same URL, so the browser
     * answers it from its own cache and the map still shows the feature as it was
     * before the edition. Changing a parameter makes the URL unique, which is the
     * only way to be sure the layer is really redrawn.
     * @param {object} source The OpenLayers source of the layer to redraw
     */
    function redrawLayerSource(source) {
        if (typeof source.updateParams === 'function') {
            // WMS sources (ImageWMS, TileWMS): QGIS Server ignores unknown parameters
            source.updateParams({ 'LIZMAP_REDRAW': Date.now() });
        } else if (typeof source.refresh === 'function') {
            // Vector sources: refresh() clears the loaded features and reloads them
            source.refresh();
        } else {
            source.changed();
        }
    }

    /**
     *
     * @param parentLayerId
     * @param childLayerId
     * @param pivotId
     */
    function getRelationInfo(parentLayerId, childLayerId, pivotId){
        if( 'relations' in config && parentLayerId in config.relations) {
            if (pivotId) {
                const pivotAttributeLayerConf = lizMap.getLayerConfigById( pivotId, lizMap.config.attributeLayers, 'layerId' );
                if(pivotAttributeLayerConf && pivotAttributeLayerConf[1]?.pivot == 'True'){
                    var pivot = config.relations.pivot[pivotId]
                    if (pivot) {
                        // validate pivot reference
                        var validRelation = true;
                        Object.keys(pivot).forEach((k)=>{
                            if(validRelation){
                                if(k == parentLayerId || k == childLayerId){
                                    var pvRelation = config.relations[k] || [];
                                    var pr = pvRelation.filter((rel)=>{
                                        return rel.referencingLayer == pivotId;
                                    })
                                    if(pr.length == 0) validRelation = false;
                                } else validRelation = false;
                            }
                        })
                        if(validRelation) return pivot;
                    }
                }
            } else {
                var layerRelations = config.relations[parentLayerId];
                for( var lridx in layerRelations ) {
                    var relation = layerRelations[lridx];
                    if (relation.referencingLayer == childLayerId) {
                        return relation;
                    }
                }
            }
        }
        return null;
    }

    /**
     *
     */
    function finishEdition() {

        // Lift the constraint on edition
        lizMap.editionPending = false;
        $('#mapmenu .edition').removeClass('edition-pending');

        // Remove the edited geometry from the map
        if( editionReady ){
            editionLayer.clearLayers();
            $('#edition-geomtool-container button i').removeClass('line');
            $('#edition-geomtool-container').hide();
        }

        // Remove messages
        $('#lizmap-edition-message').remove();

        // Empty and hide tables
        $('#edition-children-container').hide().html('');

        // Empty and hide form and tools
        $('#edition-form-container').hide().html('');
        $('#edition-waiter').hide();

        // Display create tools back if there are eligible layers
        if( hasCreateLayers() ){
            $('#edition-creation').show();
        }else{
            $('#edition-modification-msg').show();
            lizMap.mainLizmap.docks.closeLocation('dock');
        }

        // Hide edition tabs
        $('.edition-tabs').hide();

        // Display digitization tab back
        $('.edition-tabs button[data-bs-target="#tabdigitization"]').show();
    }

    // Is there at least one layer with creation capability?
    /**
     *
     */
    function hasCreateLayers(){
        if ('editionLayers' in config) {
            for (const name in config.editionLayers) {
                const editionLayer = config.editionLayers[name];
                if(editionLayer.capabilities.createFeature === "True"){
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Sleep function
     * @param {number} sleepDuration Duration to wait (milliseconds)
     * @returns {Promise}
     */
    const editingDelay = sleepDuration => new Promise((resolve, reject) => {
        setTimeout(_ => resolve(), sleepDuration)
    });


    /**
     * A geometry has been drawn, or loaded from the form: it is written in the form
     * and the node tool is activated to modify it
     * @param {object} evt - The edition.geometry.drawn event
     */
    function onGeometryAdded(evt) {
        if (!editionLayer.currentFeature) {
            return;
        }
        var geometryType = editionLayer.geometryType;

        // Update form geometry field from added geometry
        updateGeometryColumnFromFeature();

        // Activate the node tool
        if (evt.byDrawing || editionLayer['config'].capabilities.modifyGeometry == "True"){
            $('#edition-geomtool-nodetool').click();
            if (geometryType === 'line'){
                $('#edition-geomtool-container button i').addClass('line');
            }
            if (geometryType !== 'point'){
                $('#edition-geomtool-container').show();
            }
        }

        // Display form tab and hide tool to handle coords for point geometry
        // TODO : allow use of coords tool when editing point
        if (geometryType === 'point') {
            $('.edition-tabs a[href="#tabform"]').tab('show');
            $('#handle-point-coord').hide();
        }

        // Inform user he can now modify
        addEditionMessage(lizDict['edition.select.modify.activate'],'info',true);
    }

    /**
     *
     */
    function addEditionControls() {
        // Edition layers
        if ('editionLayers' in config) {
            // fill in the combobox containing editable layers
            var elconfig = {};
            var elk = [];
            for (var alName in config.editionLayers) {
                var al = config.editionLayers[alName];
                if (
                    al.capabilities.createFeature == "False"
                 && al.capabilities.modifyAttribute == "False"
                 && al.capabilities.deleteFeature == "False"
                 && al.capabilities.modifyGeometry == "False"
                ) {
                    delete config.editionLayers[alName];
                    continue;
                }

                if (
                    alName in config.layers
                    && al.capabilities.createFeature == "True"
                ) {
                    var alConfig = config.layers[alName];
                    elconfig[al.order] = {
                        id: alConfig.id,
                        title: alConfig.title,
                        order: al.order
                    };
                    elk.push(al.order);
                }
            }
            // Sort by order (int)
            elk.sort(function (a, b) {
                return a - b;
            });
            for ( var i in elk ) {
                var alConfig = elconfig[elk[i]];
                $('#edition-layer').append('<option value="'+alConfig.id+'">'+alConfig.title+'</option>');
            }
            if( hasCreateLayers() ){
                $('#edition-modification-msg').hide();
            }
            else{
                $('#edition-creation').hide();
            }

            editionReady = true;

            // The geometry has been drawn, or loaded from the form
            lizMap.mainEventDispatcher.addListener(onGeometryAdded, 'edition.geometry.drawn');

            // The geometry has been modified
            lizMap.mainEventDispatcher.addListener(() => {
                updateGeometryColumnFromFeature();
            }, 'edition.feature.modified');

            // The geometry has been cut by a split line
            lizMap.mainEventDispatcher.addListener(afterFeatureSpliting, 'edition.geometry.split');

            // The drawing starts or stops
            lizMap.mainEventDispatcher.addListener(() => {
                if (lizMap.mainLizmap.edition.drawFeatureActivated) {
                    activateDrawFeature();
                } else {
                    deactivateDrawFeature();
                }
            }, 'edition.drawFeatureActivated');

            // The cursor moves while drawing: display its coordinates and the segment measures
            lizMap.mainEventDispatcher.addListener(() => {
                var edition = lizMap.mainLizmap.edition;
                var cursor = edition.sketchCoordinate;
                if (!cursor) {
                    return;
                }
                if (typedVertex) {
                    typedVertex = null;
                    edition.setPreview(null);
                }
                if (!$('#edition-point-coord-geolocation').is(':checked')) {
                    displayCoordinates(cursor);
                }
                displaySegmentsLengthAndAngle(cursor);
            }, 'edition.sketch.changed');

            $('#edition-draw').click(async function(ev){
                ev.preventDefault();
                // Do nothing if not enabled
                if ( $(this).hasClass('disabled') )
                    return false;
                // Deactivate previous edition
                if( lizMap.editionPending){
                    // Show editing dock
                    lizMap.mainLizmap.docks.open('edition');

                    // Display a confirmation message
                    // We need to add a delay in order to show the editing dock
                    // If not the confirm message is displayed before the editing dock is shown
                    await editingDelay(10);
                    if ( !confirm( lizDict['edition.confirm.cancel'] ) ) {
                        return false;
                    }

                    finishEdition();
                    editionLayer.clear();
                }

                // Launch edition to gather edition layer info
                launchEdition( $('#edition-layer').val(), null);
                return false;
            });

            $('#edition-point-coord-form').submit(function(){
                return false;
            });
            $('#edition-point-coord-crs').change(function(){
                var vertex = typedVertex || lizMap.mainLizmap.edition.sketchCoordinate;
                if (vertex) {
                    displayCoordinates(vertex);
                }
            });
            $('#edition-point-coord-x').keyup(keyUpPointCoord);
            $('#edition-point-coord-y').keyup(keyUpPointCoord);
            $('#edition-point-coord-geolocation').change(function(){
                if ( $(this).is(':checked') ) {
                    $('#edition-point-coord-x').attr('disabled','disabled');
                    $('#edition-point-coord-y').attr('disabled','disabled');
                } else {
                    $('#edition-point-coord-x').removeAttr('disabled');
                    $('#edition-point-coord-y').removeAttr('disabled');
                }
                // The vertices are added at the geolocation position when the edition is linked to it
                lizMap.mainLizmap.geolocation.isLinkedToEdition = $(this).is(':checked');
                displayGeolocationVertex();
            });
            $('#edition-point-coord-add').click(function(){
                if (editionLayer.geometryType != 'point') {
                    lizMap.mainLizmap.edition.appendVertex(typedVertex || undefined);
                }
            });
            $('#edition-point-coord-submit').click(function(){
                var edition = lizMap.mainLizmap.edition;
                var geometryType = editionLayer.geometryType;
                if (geometryType === 'point') {
                    var point = typedVertex || undefined;
                    // Take average point if mode is enabled
                    if (lizMap.mainLizmap.geolocationSurvey.averageRecordMode && lizMap.mainLizmap.geolocationSurvey.positionAverageInMapCRS !== undefined){
                        point = lizMap.mainLizmap.geolocationSurvey.positionAverageInMapCRS;
                    }
                    edition.finishSketch(point);
                } else if (edition.sketchVertices.length >= (geometryType === 'polygon' ? 3 : 2)) {
                    // Assert we have a geometry
                    edition.finishSketch();
                }
            });

            $('#edition-geomtool-restart-drawing').click(function(){
                if ( !confirm( lizDict['edition.confirm.restart-drawing'] ) ) {
                    return false;
                }

                var edition = lizMap.mainLizmap.edition;
                // Check drawing is active
                if (edition.isDrawing)
                    return false;

                // Remove the geometry and activate the drawing
                edition.setTool('draw');

                // dispatch restart drawing event to notify others components
                lizMap.mainEventDispatcher.dispatch('lizmap-edition-restart-drawing');
            });

            // Tools to modify the geometry
            ['nodetool', 'drag', 'rotate', 'reshape', 'split'].forEach(function(tool) {
                $('#edition-geomtool-' + tool).click(function(){
                    lizMap.mainLizmap.edition.setTool(tool);
                });
            });

            // Bootstrap 2 handled the active state of the geometry tool buttons
            // with `data-toggle="buttons-radio"`, removed in Bootstrap 5:
            // toggle the active state manually
            $('#edition-geomtool-container > button').click(function(){
                $('#edition-geomtool-container > button').removeClass('active');
                $(this).addClass('active');
            });

            $('#edition-geomtool-container button, lizmap-reverse-geom').tooltip( {
                placement: 'top'
            } );

            // Geolocation

            // Toggle geolocation UI part based on tracking state
            lizMap.mainEventDispatcher.addListener(
                () => {
                    const geolocationIsTracking = lizMap.mainLizmap.geolocation.isTracking;
                    $('#edition-point-coord-geolocation-group').toggle(geolocationIsTracking);
                    if (geolocationIsTracking){
                        if ($('#edition-point-coord-geolocation').is(':checked')){
                            $('#edition-point-coord-x').attr('disabled', 'disabled');
                            $('#edition-point-coord-y').attr('disabled', 'disabled');
                        }
                    }else{
                        $('#edition-point-coord-x').removeAttr('disabled');
                        $('#edition-point-coord-y').removeAttr('disabled');
                    }
                },
                'geolocation.isTracking'
            );

            // Display the geolocation position, the next vertex is added there when the edition is linked to it
            lizMap.mainEventDispatcher.addListener(
                () => {
                    if (editionLayer.currentFeature) {
                        $('#edition-point-coord-geolocation').removeAttr('disabled');
                        displayGeolocationVertex();
                    }
                },
                'geolocation.position'
            );

        } else {
            $('#edition').parent().remove();
            $('#button-edition').remove();
            $('#edition-form-container').hide();
        }
    }

    /**
     * Display the coordinates of a vertex in the projection chosen in the coordinates form
     * @param {number[]} vertex - The vertex, in the map projection
     */
    function displayCoordinates(vertex){
        var edition = lizMap.mainLizmap.edition;
        // Get SRID and transform the vertex
        var srid = $('#edition-point-coord-crs').val();
        if (!srid) {
            return;
        }
        var coordinate = edition.toProjection(vertex, srid);
        var digits = edition.isGeographic(srid) ? 6 : 3;
        $('#edition-point-coord-x').val(coordinate[0].toFixed(digits));
        $('#edition-point-coord-y').val(coordinate[1].toFixed(digits));
    }

    /**
     * Display the geodesic length of the segment being drawn, the total length for a line,
     * and the angle between the two last segments
     * @param {number[]} cursor - The cursor position, in the map projection
     */
    function displaySegmentsLengthAndAngle(cursor){
        var measures = lizMap.mainLizmap.edition.measureSketch(cursor);
        if (!measures) {
            return;
        }
        $('#edition-segment-length').parents('.form-group').removeClass('d-none');
        if (measures.total !== null) {
            $('#edition-segment-length').text(measures.segment.toFixed(3) + ' / ' + measures.total.toFixed(3));
        } else {
            $('#edition-segment-length').text(measures.segment.toFixed(3));
        }
        if (measures.angle !== null) {
            $('#edition-segment-angle').parents('.form-group').removeClass('d-none');
            $('#edition-segment-angle').text(measures.angle.toFixed(2));
        }
    }

    /**
     *
     */
    function cancelEdition(){
        // Deactivate previous edition
        finishEdition();

        // back to parent
        if ( editionLayer.canEditParentFeature()) {
            launchEditionOfParent();
        } else {
            editionLayer.clear();
            // trigger edition form closed
            lizMap.events.triggerEvent(
                'lizmapeditionformclosed'
            );
        }
    }

    // Start edition of a new feature or an existing one
    /**
     *
     * @param aLayerId
     * @param aFid
     * @param aParent
     * @param aCallback
     */
    function launchEdition( aLayerId, aFid, aParent, aCallback ) {
        var editedFeature = new FeatureEditionData(aLayerId, null, null);

        // Get parent relation
        var parentInfo = null;
        if (aParent != null && ('layerId' in aParent) && ('feature' in aParent)) {
            var parentLayerId = aParent['layerId'];
            var parentFeat = aParent['feature'];
            var pivotId = aParent['pivotId']
            if ('relations' in config &&
                parentLayerId in config.relations) {
                var relation = getRelationInfo(parentLayerId, aLayerId, pivotId);
                if (relation != null && (pivotId ||
                    relation.referencingLayer == aLayerId)
                ) {
                    // the given parent information corresponds to a real parent
                    // of the feature we want to edit, we take care about it

                    if (lizMap.editionPending && editionLayer['id'] == parentLayerId) {
                        var formFeatureId = $('#edition-form-container form input[name="liz_featureId"]').val();
                        var formLayerId = $('#edition-form-container form input[name="liz_layerId"]').val();
                        if (formLayerId == parentLayerId && formFeatureId == parentFeat.id.split('.').pop()) {
                            // the current edited feature is the parent of the
                            // feature we want to edit, let's retrieve its current data
                            parentInfo = editionLayer.currentFeature;
                            parentInfo.relation = relation;
                            parentInfo.feature = parentFeat;
                            if (pivotId) parentInfo.pivot = pivotId;
                            editedFeature.setParentToEditAfterSave(parentInfo);
                            // and clear edition context
                            finishEdition();
                        }
                    }

                    if (!parentInfo) {
                        // let's store parent data into a FeatureEditionData
                        parentInfo = new FeatureEditionData(parentLayerId, parentFeat, relation);
                        if (pivotId) parentInfo.pivot = pivotId;
                        editedFeature.parent = parentInfo;
                    }
                }
            }
        }

        return internalLaunchEdition(editedFeature, aFid, aCallback);
    }

    /**
     *
     */
    function launchEditionOfParent() {
        var parentInfo = editionLayer['parent'];
        var parentFeat = parentInfo.feature;

        return internalLaunchEdition(parentInfo, parentFeat.id.split('.').pop());
    }


    /**
     *
     * @param {FeatureEditionData} editedFeature
     * @param aFid
     * @param {Function} aCallback
     * @returns {boolean}
     */
    async function internalLaunchEdition(editedFeature, aFid, aCallback) {

        // Deactivate previous edition when the feature to edit has no
        // relation to the current edited feature
        if (lizMap.editionPending) {
            // Show editing dock
            lizMap.mainLizmap.docks.open('edition');

            // Display a confirmation message
            // We need to add a delay in order to show the editing dock
            // If not the confirm message is displayed before the editing dock is shown
            await editingDelay(10);
            if ( !confirm( lizDict['edition.confirm.cancel'] ) ) {
                return false;
            }

            // Finish editing
            finishEdition();
        }


        editionLayer.clear();

        // Check if edition is configured in lizmap
        if ( !('editionLayers' in config) )
            return false;

        // Get edition map controls
        if( !editionReady || !lizMap.mainLizmap.edition )
            return false;

        lizMap.editionPending = true;
        $('#mapmenu .edition').addClass('edition-pending');

        // Initialize edition data
        var getLayer = lizMap.getLayerConfigById( editedFeature.layerId, config.editionLayers, 'layerId' );
        if (!getLayer) {
            lizMap.editionPending = false;
            $('#mapmenu .edition').removeClass('edition-pending');
            return false;
        }

        editedFeature.config = getLayer[1];

        editionLayer.currentFeature = editedFeature;

        // Check if layer is spatial
        var geometryType = editedFeature.geometryType;
        editionLayer.spatial = ['point', 'line', 'polygon'].includes(geometryType);
        lizMap.mainLizmap.edition.startEdition(editionLayer.spatial ? geometryType : undefined);

        // Get form and display it
        getEditionForm( aFid, aCallback );

        editionLayer.restoreSplitFeatures();

        // Hide bottom dock
        $('#bottom-dock').trigger('mouseleave');

        return true;
    }

    /*
     * Get edition form from service
     * @param featureId Feature id to edit : in null-> create feature
     */
    /**
     *
     * @param featureId
     * @param aCallback
     */
    function getEditionForm( featureId, aCallback ){

        $('#edition-waiter').show();
        $('#edition-form-container').hide();

        // Get edition type
        editionType = featureId ? 'modifyFeature' : 'createFeature';

        // Deactivate previous form
        var originalForm = $('#edition-form-container form');
        if ( originalForm.length != 0 ) {
            originalForm.unbind('submit');
        }

        // Build params
        var params = Object.assign({}, globalThis['lizUrls'].params, {
            layerId: editionLayer['id']
        })
        if (featureId) {
            params['featureId'] = featureId;
        }

        // Get form via web service
        var service = globalThis['lizUrls'].edition + '?' + new URLSearchParams(params);
        // TODO: replaced by Utils.fetch
        fetch(service.replace('getFeature', editionType))
            .then(response => {
                if (response.ok) {
                    return response;
                }
                return Promise.reject('Invalid response: '+response.status+' '+response.statusText);
            }).then(response => {
                const contentType = response.headers.get('Content-Type') || '';

                if (contentType.includes('text/plain')) {
                    return response.text();
                }
                return Promise.reject('Invalid response content: '+contentType);
            }).then(data => {
                // Activate some controls
                if( !editionReady )
                    return false;
                if ( !editionLayer['id'] )
                    return false;

                // Hide drawfeature controls : they will go back when finishing edition or canceling
                $('#edition-modification-msg').hide();
                $('#edition-creation').hide();

                // Show edition tabs
                $('.edition-tabs').show();

                // Display the form: after the previous show to be sure
                // tabs visibility test (see: ) return correct response
                // See "Check li (tabs) visibility" in displayEditionForm method
                displayEditionForm( data );

                if( aCallback )
                    aCallback( editionLayer['id'], featureId );
            })
            .catch(e => {
                console.error(e);

                // Deactivate edition
                finishEdition();

                // Display the message
                addEditionMessage(lizDict['edition.message.error.fetch.form'], 'error', true);
            });
    }

    /*
     * Activate combobox widget
     *
     */
    /**
     *
     * @param selectCombobox
     */
    function activateCombobox( selectCombobox ){
        selectCombobox.combobox({
            "minLength": 1,
            "position": { my : "left bottom", position: "flip" },
            "selected": function(evt, ui){
                if ( ui.item ) {
                    var self = $(this);
                    var uiItem = $(ui.item);
                    window.setTimeout(function(){
                        self.val(uiItem.val()).change();
                    }, 1);
                }
            }
        });
        selectCombobox.parent().find('span > input')
            .removeClass('label ui-corner-left ui-state-default ui-widget-content ui-widget');
    }

    /*
     * Activate autocomplete widget
     *
     */
    /**
     *
     * @param selectAutocomplete
     */
    function activateAutocomplete( selectAutocomplete ){
        var wrapper = $( "<span>" )
            .addClass( "custom-autocomplete" )
            .insertAfter( selectAutocomplete );
        var selected = selectAutocomplete.children( ":selected" ),
            value = selected.val() ? selected.text() : "";
        var input = $( "<input>" )
            .appendTo( wrapper )
            .val( value )
            .attr( "title", "" )
            .addClass( "custom-autocomplete-input" )
            .autocomplete({
                source: function( request, response ) {
                // Get the unaccentuated version of the requested term
                    let unaccentuatedTerm = (request.term) ? request.term.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : request.term;
                    var matcher = new RegExp( $.ui.autocomplete.escapeRegex(unaccentuatedTerm), "i" );
                    response( selectAutocomplete.children( "option" ).map(function() {
                        let text = $( this ).text();
                        // Remove accentuated characters
                        text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        // Compare the normalized requested term to the normalized option text
                        if (this.value && ( !unaccentuatedTerm || matcher.test(text) )) {
                            return {
                                label: text,
                                value: text,
                                option: this
                            };
                        }
                    }) );
                }
            });
        input.autocomplete( "widget" ).css("z-index","1050");

        // Add delay and minimum length to avoid performance issues
        // for big datasets
        input.autocomplete('option', 'delay', 300);
        input.autocomplete('option', 'minLength', 3);


        input.attr('name', selectAutocomplete.attr('name'));
        selectAutocomplete.attr('name', input.attr('name')+'_source');
        selectAutocomplete.hide();
    }

    /*
     * Display the edition form
     * @param {string} data  html corresponding to the form or the result of a submit
     */
    /**
     *
     * @param data
     */
    function displayEditionForm (data) {
        // Firstly does the edition-form-container already has a form ?
        var oldSerializeArray = $('#edition-form-container form').serializeArray();

        // Add data, erase the current form
        var formContainer = $('#edition-form-container');
        formContainer.html(data);
        // the new form
        var form = $('#edition-form-container form#jforms_view_edition');

        // Response contains a form
        if ( form.length != 0 ) {
            var newSerializeArray = form.serializeArray();

            // Get edition type from form data
            var formFeatureId = form.find('input[name="liz_featureId"]').val();
            editionType = formFeatureId ? 'modifyFeature' : 'createFeature';

            // Keep a copy of original geometry data
            if( editionLayer['spatial'] && editionType == 'modifyFeature' ){
                var gColumn = form.find('input[name="liz_geometryColumn"]').val();
                if( gColumn != '' ){
                    var originalGeom = form.find('input[name="'+gColumn+'"]').val();
                    // XXX: liz_wkt is not used. remove it?
                    $('#edition-hidden-form input[name="liz_wkt"]').val( originalGeom );
                }
            }

            // Manage child form
            if ( editionLayer['parent'] != null ){
                var parentInfo = editionLayer['parent'];
                var relation = parentInfo['relation'];
                var relationRefField = relation.referencingField;
                var parentFeatProp = parentInfo['feature'].properties[relation.referencedField];
                var pivot = parentInfo.pivot;
                // link feature only when the user is creating a new feature (avoid duplicate associations on pivot)
                if (pivot && editionType == 'createFeature') {
                    // get referencing field
                    var referencedField = config.relations[parentInfo.layerId].filter((rel) => {
                        return rel.referencingLayer == pivot;
                    })[0]?.referencedField
                    if (referencedField){
                        var parentLayerConf = lizMap.getLayerConfigById(parentInfo.layerId);
                        if(parentLayerConf[1]){
                            // add hidden input for manage feature link
                            var hiddenInput = $('<input type="hidden"></input>')
                                .attr('id', pivot+'_hidden')
                                .attr('name', "liz_pivot")
                                .attr('value', pivot+":"+parentInfo.layerId+":"+parentInfo['feature'].properties[referencedField]);
                            form.find('div.jforms-hiddens').append(hiddenInput);
                            var futureLinkInfo = '<div class="form-group"><p id="edition-link-pivot">'+lizDict['edition.link.pivot.add'].replace('%f','<b>'+parentInfo['feature'].properties[referencedField]+'</b>').replace("%l",'<b>'+parentLayerConf[1].title+'</b>')+'</p></div>';
                            form.find(".form-group").last().append(futureLinkInfo);
                        }

                    }
                } else {
                    // Always send the foreign key value in a dedicated hidden input.
                    // The control itself cannot be relied on: when the field is not
                    // editable in the QGIS project, jForms renders a disabled select,
                    // which the browser does not submit, and jForms ignores request
                    // values of read-only controls anyway. The child feature would
                    // then be created with an empty foreign key, without any error.
                    if ( editionType == 'createFeature'
                      && parentFeatProp !== null && parentFeatProp !== undefined ) {
                        const hiddenFields = form[0].querySelector('div.jforms-hiddens');
                        if ( hiddenFields ) {
                            const parentFkInput = document.createElement('input');
                            parentFkInput.type = 'hidden';
                            parentFkInput.id = 'liz_parent_fk_hidden';
                            parentFkInput.name = 'liz_parent_fk';
                            parentFkInput.value = relationRefField + ':' + parentFeatProp;
                            hiddenFields.appendChild(parentFkInput);
                        }
                    }

                    var select = form.find('select[name="'+relationRefField+'"]');
                    if( select.length == 1 ){
                        // select the option via jquery (and fire event with "change", will update depending controls)
                        select.val(parentFeatProp).change();
                        // create a disabled input with selected option value (will look alike a select)
                        let readOnlyInput4Select = $('<input type="text" disabled value="'+$(`select[name="${relationRefField}"] option:selected`).html() +'" />');
                        select.parent().append(readOnlyInput4Select);
                        // hide the select, we don't want to see it, but it need to still be enable for controls that depends of its value
                        select.addClass('hide');
                    } else {
                        var input = form.find('input[name="'+relationRefField+'"]');
                        if( input.length == 1 && input.attr('type') != 'hidden'){
                            // Disable the select, the value will be stored in an hidden input
                            input.val(parentFeatProp)
                                .attr('disabled','disabled');
                            // Create hidden input to store value because the select is disabled
                            var hiddenInput = $('<input type="hidden"></input>')
                                .attr('id', input.attr('id')+'_hidden')
                                .attr('name', relationRefField)
                                .attr('value', parentFeatProp);
                            form.find('div.jforms-hiddens').append(hiddenInput);
                            // Disable required constraint
                            jFormsJQ.getForm($('#edition-form-container form').attr('id'))
                                .getControl(relationRefField)
                                .required=false;
                        }
                        else
                            input.val(parentFeatProp);
                    }
                }

            }

            // Create combobox based on RelationValue with fieldEditable
            var selectComboboxes = form.find('select.combobox:not(:disabled)');
            for( var i=0, len=selectComboboxes.length; i<len; i++ ) {
                var selectCombobox = $(selectComboboxes[i]);
                activateCombobox(selectCombobox);
            }
            var selectAutocompletes = form.find('select.autocomplete:not(:disabled)');
            for( var i=0, len=selectAutocompletes.length; i<len; i++ ) {
                var selectAutocomplete = $(selectAutocompletes[i]);
                activateAutocomplete(selectAutocomplete);
            }

            // If the form has been reopened after a successful save, refresh data
            var formStatus = form.find('input[name="liz_status"]').val();
            if( formStatus == '0' ) {
                if ( oldSerializeArray.length != 0 ){
                    var layerId = editionLayer['id'];

                    // Trigger event
                    var ev = 'lizmapeditionfeaturecreated';
                    if( editionType == 'modifyFeature' )
                        ev = 'lizmapeditionfeaturemodified';

                    lizMap.events.triggerEvent(
                        ev,
                        { 'layerId': layerId}
                    );

                    // Redraw layers
                    redrawLayers( layerId );
                }

                var edition = lizMap.mainLizmap.edition;
                let geometry = getGeometryFromGeometryColumn();
                // Creation for new feature or existing one without geometry
                if( editionType == 'createFeature' || !geometry ){
                    // Activate the drawing only if relevant
                    if( (editionLayer['config'].capabilities.createFeature == "True"
                      || (!geometry && editionLayer['config'].capabilities.modifyGeometry == "True"))
                    && editionLayer['spatial'] ){
                        $('#edition-geomtool-container button i').removeClass('line');
                        $('#edition-geomtool-container').hide();
                        if ( !edition.isDrawing ) {
                            edition.setTool('draw');

                            if(lizMap.checkMobile()){
                                addEditionMessage(lizDict['edition.draw.activate.mobile'], 'info', true);
                            }else{
                                addEditionMessage(lizDict['edition.draw.activate'],'info',true);
                            }
                        }
                        // The geometry from the form ends the drawing, the node tool is activated
                        if( geometry ){
                            displayFormGeometry(geometry);
                        }
                    } else {
                        $('.edition-tabs button[data-bs-target="#tabdigitization"]').hide();
                    }
                }
                // Modification
                else{
                    // Activate modification control
                    if ( editionLayer['config'].capabilities.modifyGeometry == "True"
                    && editionLayer['spatial'] ){
                        // Display the geometry from the form, the node tool is activated
                        displayFormGeometry(geometry);
                    }else{
                        $('.edition-tabs button[data-bs-target="#tabdigitization"]').hide();
                    }

                    addEditionMessage(lizDict['edition.select.modify.activate'],'info',true);
                }
            }

            // Check tabs visibility
            // We need to force showing the container before testing li visibility
            formContainer.show();
            // Check li (tabs) visibility
            var visibleTabs = form.children('ul.nav-tabs').find('li').filter(
                function(){
                    return $(this).css('display') !== 'none';
                });
            if (visibleTabs.length == 0 ) {
                // No tabs visible, hide the tab content
                $('#'+form.attr('id')+'-tab-content').hide();
            } else {
                // Activate form tabs based on QGIS drag&drop form layout mode
                form.children('ul.nav-tabs').find('li:first button').click().blur();
            }
            // Handle group visibilities based on QGIS drag&drop form layout mode
            handleGroupVisibilities( form );
            handleDefaultExpressions( form );
            // Display label for futur action without bootstrap form-label class
            $('#'+form.attr('id')+'_liz_future_action_label').removeClass('form-label');

            // Handle JS events on form (submit, etc.)
            handleEditionFormSubmit( form );

            // Send signal
            lizMap.events.triggerEvent("lizmapeditionformdisplayed",
                {
                    'layerId': editionLayer['id'],
                    'featureId': formFeatureId,
                    'editionConfig': editionLayer['config']
                }
            );

        }

        // Else it means no form has been sent back
        // We consider it was a successful edition with no option to reopen the form
        // Or an error has been raised and sent back
        if ( form.length == 0 ) {
            let layerId = editionLayer['id'];
            let returnedMessage = '';
            let pkVals = null;

            // Get the newly created or updated feature primary key(s) value(s)
            if ( data != '' ) {
                // Get the hidden fields values
                const hiddenForm = document.querySelector('#edition-form-container form.liz_close_feature_form');
                if (hiddenForm) {
                    const closeFeaturePkValsJson = hiddenForm.querySelector('input#liz_close_feature_pk_vals').value;

                    // Parse the JSON containing the primary key(s) value(s)
                    try {
                        pkVals = JSON.parse(closeFeaturePkValsJson);
                        hiddenForm.parentNode.removeChild(hiddenForm);
                    } catch (e) {
                        console.error(e);
                    }
                }

                // Get the Jelix message if the response data contains one
                // Only if not already taken from the hidden form
                // For example when having the error "Feature not editable"
                // TODO: we should not rely on this content to known when to display a message
                if (data.includes('<ul class="jelix-msg">')) {
                    returnedMessage = data;
                }
            }

            // Trigger event
            var ev = 'lizmapeditionfeaturecreated';
            if( editionType == 'modifyFeature' ) {
                ev = 'lizmapeditionfeaturemodified';
            }
            lizMap.events.triggerEvent(ev,
                { 'layerId': layerId, 'primaryKeys': pkVals}
            );

            // Redraw layers
            redrawLayers( layerId );

            // Deactivate edition
            finishEdition();

            // Display the message in JS
            if ( returnedMessage != '' ) {
                // Display the message
                addEditionMessage( returnedMessage, 'info', true);
            }

        }

        $('#edition-waiter').hide();

        // Activate edition dock if not yet
        lizMap.mainLizmap.docks.open('edition');

        // Hide popup
        if( $('#liz_layer_popup_close').length )
            $('#liz_layer_popup_close').click();
        if( $('#mapmenu .nav-list > li.popupcontent > a').length ){
            if( lizMap.mainLizmap.docks.close('popupcontent') ){
                $('div.lizmapPopupContent').remove();
            }
        }

        if (form.length == 0) {
            if (editionLayer.canEditParentFeature()) {
                // back to parent
                launchEditionOfParent();
            } else {
                editionLayer.clear();
                lizMap.mainLizmap.map.clearHighlightFeatures();
                // trigger edition form closed
                lizMap.events.triggerEvent(
                    'lizmapeditionformclosed'
                );
            }
        }
    }

    /**
     *
     * @param form
     */
    function dynamicGroupVisibilities( form ){
        const tForm = jFormsJQ.getForm(form.attr('id'));

        // Copy only necessary parameters before fetch
        const currentFormData = new FormData(tForm.element);
        const sentFormData = new FormData();

        // Append form parameters for validation
        sentFormData.append('__form', tForm.selector);
        sentFormData.append('__formid', tForm.formId);
        sentFormData.append('__JFORMS_TOKEN__', currentFormData.get('__JFORMS_TOKEN__'));

        // Append form parameters used in expression related to group visibilities
        for (const depName of tForm.groupDependencies) {
            for (const value of currentFormData.getAll(depName)) {
                sentFormData.append(depName, value);
            }
        }

        fetch(jFormsJQ.groupVisibilitiesUrl,{
            method: "POST",
            body: sentFormData
        }).then(function (response) {
            return response.json();
        }).then(function (data) {
            for (var groupId in data) {
                var group = $('#' + groupId);
                if (group.hasClass('tab-pane')) {
                    // group is tab content
                    // so manage tab visibility
                    var tab = form.children('ul.nav-tabs').find('li button[data-bs-target="#' + groupId + '"]');
                    var tabParent = tab.parent();
                    if (data[groupId]) {
                        // tab has to be visible
                        if (!tabParent.is(':visible')) {
                            tabParent.show();
                        }
                        var tabContent = $('#' + form.attr('id') + '-tab-content');
                        if (tabContent.is(':hidden')) {
                            // the tab content has to be displayed
                            // because at least one tab is visible
                            tabContent.show();
                            tab.click().blur();
                        }
                    } else {
                        // tab will be hidden
                        if (!tabParent.hasClass('active')) {
                            // it is not the active one
                            // just hide it
                            tabParent.hide();
                        } else {
                            if (tabParent.prev(':visible').length > 0) {
                                // the previous tab is visible
                                // it can become the new active
                                tabParent.prev().children('a').first().click().blur();
                                tabParent.hide();
                            } else if (tabParent.next(':visible').length > 0) {
                                // the next tab is visible
                                // it can become the new active
                                tabParent.next().children('a').first().click().blur();
                                tabParent.hide();
                            } else {
                                // no siblings tabs are visible
                                // hide the tab content
                                tabParent.hide();
                                $('#' + form.attr('id') + '-tab-content').hide();
                            }
                        }
                    }
                } else {
                    // for other groups just hide or show
                    if (data[groupId]) {
                        group.show();
                    } else {
                        group.hide();
                    }
                }
            }
        });
    }

    function debounce(fn, ms) {
        var t;
        return function() {
            var ctx = this, args = arguments;
            clearTimeout(t);
            t = setTimeout(function(){ fn.apply(ctx, args); }, ms);
        };
    }

    /**
     *
     * @param form
     */
    function handleGroupVisibilities( form ){
        // use jFormsJQ
        var tForm = jFormsJQ.getForm(form.attr('id'));

        // get group dependencies
        if (!tForm.groupDependencies)
            return;
        var dependencies = tForm.groupDependencies;

        // the form has some dependencies : we put a listener
        // on these dependencies, so when these dependencies
        // change, we retrieve the new group visibilities
        for(var i=0, len=dependencies.length; i< len; i++) {
            var depName = dependencies[i];
            var elt = form.find('#'+form.attr('id')+'_'+depName);
            if (elt.length != 0) {
                elt.change(function() {
                    dynamicGroupVisibilities(form);
                });
            }
        }
    }

    // Inputs of a field: one, or several for checkboxes (name[]) and dates (name[day], ...)
    function fieldInputs( form, name ) {
        return form.find('[name="' + name + '"], [name^="' + name + '["]');
    }

    // Fill a field with a refreshed default value, when forced or when the field is empty
    function fillField( form, name, value, force ) {
        var jCtrl = jFormsJQ.getForm(form.attr('id')).getControl(name);
        var inputs = fieldInputs(form, name);
        // Upload fields are never filled: their default value only names the uploaded file
        if (inputs.is(':file') || form.find('[name="' + name + '_jf_action"]').length) return;
        // Dates are split in year, month, day, hour, minutes and seconds inputs
        if (jCtrl && jCtrl.multiFields) {
            if (!force && jCtrl.getValue() != null) return;
            var parts = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/) || [];
            ['year', 'month', 'day', 'hour', 'minutes', 'seconds'].forEach(function(part, i) {
                inputs.filter('[name="' + name + '[' + part + ']"]').val(parts[i + 1] || '');
            });
            return;
        }
        // Checkboxes and radio buttons: check the matching values, multiple values come as {a,b}.
        // A single checkbox is never empty, so it is only filled when forced.
        if (inputs.is(':checkbox, :radio')) {
            var single = inputs.is('[name="' + name + '"]:checkbox');
            if (!force && (single || inputs.is(':checked'))) return;
            var values = (Array.isArray(value) ? value : String(value == null ? '' : value).replace(/^\{|\}$/g, '').split(',')).map(String);
            inputs.each(function() {
                this.checked = values.includes(this.value) || (single && ['true', '1'].includes(values[0]));
            });
            return;
        }
        if (!inputs.length || (!force && inputs.val() !== '' && inputs.val() != null)) return;
        // Namespaced event avoids re-triggering the dependency listener (loop avoidance)
        inputs.val(value).trigger('change.lizmap-default-fill');
        // Widgets drawn over the field: combobox and HTML editor
        inputs.next('.custom-combobox').find('input').val(inputs.find(':selected').text());
        var editable = inputs.nextAll('.ck-editor').find('.ck-editor__editable').get(0);
        if (editable && editable.ckeditorInstance) editable.ckeditorInstance.setData(value == null ? '' : String(value));
    }

    function handleDefaultExpressions( form ) {
        var tForm = jFormsJQ.getForm(form.attr('id'));
        var info = tForm.qgis_defaultExpressions;
        if (!info || !(info.fields.length || info.textWidgets.length)) return;

        var refresh = debounce(function() {
            reevaluateDefaults(form, info.fields);
        }, 150);

        // The HTML editor only updates its textarea when the form is submitted
        form.on('focusout', '.ck-editor__editable', function() {
            var editor = this.ckeditorInstance;
            if (editor && editor.getData() !== $(editor.sourceElement).val()) {
                editor.updateSourceElement();
                $(editor.sourceElement).trigger('change');
            }
        });

        // info.dependencies is a flat array of field names referenced in default
        // expressions and text widgets. When any of them changes, re-evaluate them all.
        (info.dependencies || []).forEach(function(dep) {
            fieldInputs(form, dep).on('change.lizmap-default', refresh);

            // The date picker fills the date inputs without a change event.
            // It is initialized when the document is ready, so wrap its callback after it.
            $(function() {
                var picker = form.find('#' + form.attr('id') + '_' + dep + '_hidden.hasDatepicker');
                if (!picker.length) return;
                var onSelect = picker.datepicker('option', 'onSelect');
                picker.datepicker('option', 'onSelect', function() {
                    onSelect.apply(this, arguments);
                    refresh();
                });
                picker.siblings('.ui-datepicker-reset').on('click', refresh);
            });
        });

        $(document).on('lizmap.editionGeometryUpdated', refresh);
    }

    function reevaluateDefaults( form, fields ) {
        var tForm = jFormsJQ.getForm(form.attr('id'));
        var info = tForm.qgis_defaultExpressions;
        var url = form.attr('data-evaluate-defaults-action');
        if (!url) return;
        var data = {};
        form.serializeArray().forEach(function(kv) {
            var multiple = kv.name.match(/^(.+)\[\]$/);
            if (multiple) {
                (data[multiple[1]] = data[multiple[1]] || []).push(kv.value);
            } else if (!kv.name.endsWith(']')) {
                data[kv.name] = kv.value;
            }
        });
        Object.keys(data).forEach(function(name) {
            // Multiple values are saved as {a,b}
            if (Array.isArray(data[name])) data[name] = '{' + data[name].join(',') + '}';
        });
        tForm.controls.forEach(function(ctrl) {
            // jForms joins the date inputs
            if (ctrl.multiFields) data[ctrl.name] = ctrl.getValue();
        });
        var geomCol = data['liz_geometryColumn'];
        var wkt = (geomCol && data[geomCol]) ? data[geomCol] : '';

        $.post(url, {
            repository: data.liz_repository,
            project:    data.liz_project,
            layerId:    data.liz_layerId,
            values:     JSON.stringify(data),
            geometry:   wkt,
            fields:     JSON.stringify(fields),
            texts:      JSON.stringify(info.textWidgets)
        }, function(resp) {
            resp = resp || {};
            // The messages of the text widgets in error
            var textWidgetErrors = resp['liz_textWidgetErrors'] || {};
            delete resp['liz_textWidgetErrors'];
            showTextWidgetErrors(form, info.textWidgets, textWidgetErrors);

            Object.keys(resp).forEach(function(f) {
                // Text widgets are display-only: always refresh
                if (info.textWidgets.includes(f)) {
                    form.find('[name="' + f + '"]').val(resp[f]).next('.jforms-value').text(resp[f]);
                } else {
                    fillField(form, f, resp[f], info.applyOnUpdate[f] === true);
                }
            });
        }, 'json');
    }

    /**
     * Show the errors of the text widgets as jForms errors.
     *
     * The text widget and its label get the jforms-error class, and the message is
     * added to the error list at the top of the form, as done by the server when
     * the form is displayed. The previous messages of the text widgets, marked with
     * the data-text-widget attribute, are removed.
     * @param {jQuery} form - The edition form
     * @param {string[]} textWidgets - The names of the text widgets of the form
     * @param {{[key: string]: string}} errors - The error message of each text widget in error
     */
    function showTextWidgetErrors( form, textWidgets, errors ) {
        var formId = form.attr('id');
        var errorList = $('#' + formId + '_errors');

        textWidgets.forEach(function(name) {
            var message = errors[name];
            var inError = typeof message === 'string' && message !== '';

            // Mark or unmark the widget and its label.
            // The name of a text widget can have spaces: its label is not found with a jQuery id selector.
            form.find('[name="' + name + '"]').next('.jforms-value').toggleClass('jforms-error is-invalid', inError);
            $(document.getElementById(formId + '_' + name + '_label')).toggleClass('jforms-error', inError);

            // Replace the previous message of this text widget, given by the server or by this function
            errorList.find('[data-text-widget]').filter(function() {
                return this.getAttribute('data-text-widget') === name;
            }).closest('p').remove();
            if (!inError) {
                return;
            }
            if (!errorList.length) {
                errorList = $('<div>')
                    .attr('id', formId + '_errors')
                    .addClass('alert alert-danger jforms-error-list');
                form.first().before(errorList);
            }
            errorList.append($('<p>').append($('<span>').attr('data-text-widget', name).text(message)));
        });

        // Hide the error list without any message
        errorList.toggle(errorList.children().length > 0);
    }

    /**
     *
     * @param form
     */
    function handleEditionFormSubmit( form ){
        // Detect click on submit buttons
        editionLayer['submitActor'] = 'submit';
        form.find('input[type="submit"]').click(function(evt){
            var subprefix = form.attr('id') + '_' + '_submit' + '_';
            var submitActor = $(this).attr('id').replace(subprefix, '');
            editionLayer['submitActor'] = submitActor;

            // Confirm the use of the cancel button
            if ( submitActor == 'cancel' ) {
                evt.stopPropagation();
                if ( confirm( lizDict['edition.confirm.cancel'] ) )
                    displayEditionForm( '' );
                return false;
            }
        });

        // If needed, copy the geometry from the map: only when the form has none,
        // the projection round trip would change the last digits of its geometry
        if (editionLayer.getGeometry() && !getGeometryFromGeometryColumn()) {
            updateGeometryColumnFromFeature();
        }


        form.submit(function(evt) {

            // Cancel edition if this submit button has been used
            if(editionLayer['submitActor'] == 'cancel'){
                cancelEdition();
                return false;
            }

            //  check form
            var msg = checkFormBeforeSubmit(form, evt);

            // save has been canceled because of some errors in the form
            if (msg === false) {
                return false;
            }

            // Some client side errors have been detected in form
            if( msg != 'ok' ){
                addEditionMessage( msg, 'info', true);
                return false;
            }

            // Set submit button value
            var submit_hidden_id = form.attr('id') + '_' + '_submit';
            $('#' + submit_hidden_id).val(editionLayer['submitActor']);

            // send values
            $('#edition-waiter').show();

            var newFeatureUrl = form.attr('data-new-feature-action');
            var url = form.attr('action');
            var featureData = new FormData(form.get(0));
            var formResult = '';

            var sendFormPromise = sendNewFeatureForm(url, featureData);
            sendFormPromise.then(function(data) {
                formResult = data;
            }).catch(e => {
                console.error(e);
                $('#edition-waiter').hide();
                // Display the message
                addEditionMessage(lizDict['edition.message.error.send.feature'], 'error', true);
            });
            editionLayer.newfeatures.forEach(function(newFeatForm) {
                sendFormPromise = sendFormPromise.then(() => sendNewFeatureForm(newFeatureUrl, newFeatForm[1]));
            });
            sendFormPromise.then(() => {
                displayEditionForm( formResult );
            });

            return false;
        });
    }


    /**
     *
     * @param url
     * @param {FormData} formData
     * @returns {Promise}
     */
    function sendNewFeatureForm(url, formData) {
        return new Promise(function(resolve, reject) {

            var request = new XMLHttpRequest();
            request.open("POST", url);
            request.onload = function() {
                if (request.status == 200) {
                    resolve(request.responseText);
                } else {
                    reject(new Error(`Nouveau message d'erreur`, { cause: request }));
                }
            };
            request.addEventListener("error", reject);
            request.addEventListener("abort", reject);
            request.send(formData);
        });
    }

    /**
     * Check the content of the form
     * @param {jQuery} form
     * @param {DOMEvent|null} evt
     * @returns {string|boolean}
     */
    function checkFormBeforeSubmit(form, evt){

        // Jelix checks
        if (evt) {
            if (!jFormsJQ._submitListener(evt)) {
                return false;
            }
        }
        else {
            form.trigger('jFormsUpdateFields');
            if (!jFormsJQ.verifyForm(form.get(0))) {
                return false;
            }
        }

        var msg = 'ok';
        if (
            editionLayer['spatial']
            && 'allow_without_geom' in editionLayer['config'].capabilities
            && editionLayer['config'].capabilities.allow_without_geom == 'False'){

            var gColumn = form.find('input[name="liz_geometryColumn"]').val();
            var formGeom = form.find('input[name="'+gColumn+'"]').val();
            if( formGeom.trim() == '' ){
                msg = lizDict['edition.message.error.no.geometry'];
            }

        }
        return msg;
    }

    /**
     * Write the edited geometry in the geometry field of the form, in the layer projection
     * @returns {boolean} True if the form has been updated
     */
    function updateGeometryColumnFromFeature(){
        if (loadingFormGeometry) {
            return false;
        }
        var eform = $('#edition-form-container form');
        var srid = eform.find('input[name="liz_srid"]').val();
        var edition = lizMap.mainLizmap.edition;
        edition.registerProjection(srid, eform.find('input[name="liz_proj4"]').val());

        var wkt = editionLayer['spatial'] ? edition.geometryToWKT(null, srid) : '';
        if (wkt === '') {
            return false;
        }

        // Get edition datasource geometry column name
        var gColumn = eform.find('input[name="liz_geometryColumn"]').val();

        // Set hidden geometry field
        eform.find('input[name="'+gColumn+'"]').val(wkt).change();
        // dispatch event
        var formFeatureId = eform.find('input[name="liz_featureId"]').val();
        var formLayerId = eform.find('input[name="liz_layerId"]').val();
        lizMap.events.triggerEvent("lizmapeditiongeometryupdated",
            {
                'layerId': formLayerId,
                'featureId': formFeatureId,
                'geometry': wkt,
                'srid': srid
            }
        );
        $(document).trigger('lizmap.editionGeometryUpdated');
        return true;
    }

    /**
     * Read the geometry field of the form
     * @returns {object|null} The OpenLayers geometry in the map projection, null if the field is empty
     */
    function getGeometryFromGeometryColumn(){
        if ( !editionLayer['spatial'] )
            return null;

        // Get form
        var eform = $('#edition-form-container form');

        // Get edition datasource geometry column name
        var gColumn = eform.find('input[name="liz_geometryColumn"]').val();
        if ( !gColumn )
            return null;

        var srid = eform.find('input[name="liz_srid"]').val();
        var edition = lizMap.mainLizmap.edition;
        edition.registerProjection(srid, eform.find('input[name="liz_proj4"]').val());
        return edition.geometryFromWKT(eform.find('input[name="'+gColumn+'"]').val(), srid);
    }

    /**
     *
     * @param aLayerId
     * @param aFeatureId
     * @param aMessage
     * @param aCallback
     */
    function deleteEditionFeature( aLayerId, aFeatureId, aMessage, aCallback ){
        // Edition layers
        if ( !('editionLayers' in config) )
            return false;

        var eConfig = lizMap.getLayerConfigById(
            aLayerId,
            config.editionLayers,
            'layerId'
        );
        if ( !eConfig || eConfig[1].capabilities.deleteFeature == "False" )
            return false;
        var aName = eConfig[0];
        var configLayer = config.layers[aName];
        var typeName = eConfig[0].split(' ').join('_');
        if ( 'shortname' in configLayer && configLayer.shortname != '' )
            typeName = configLayer.shortname;

        // check if the layer has n to m relations
        var hasNToMRelations = false, isPivot = !!lizMap.config?.relations?.pivot?.[aLayerId];
        if(lizMap.config?.relations?.[aLayerId]){
            hasNToMRelations = lizMap.config.relations[aLayerId].some((el)=>{
                const pivotAttributeLayerConf = lizMap.getLayerConfigById( el.referencingLayer, lizMap.config.attributeLayers, 'layerId' );
                // The referencingLayer has no attribute layer configuration
                if (!Array.isArray(pivotAttributeLayerConf ) || pivotAttributeLayerConf.length != 2) {
                    return false;
                }
                return lizMap.config.relations.pivot &&
                    lizMap.config.relations.pivot[el.referencingLayer] != null &&
                    pivotAttributeLayerConf[1]?.pivot == 'True';
            })
        }
        var deleteConfirm = lizDict['edition.confirm.delete'];

        if(aMessage){
            if(hasNToMRelations || isPivot){
                deleteConfirm = aMessage;
            } else {
                deleteConfirm += '\n' + aMessage;
            }
        }

        if ( !confirm( deleteConfirm ) )
            return false;

        var eService = globalThis['lizUrls'].edition + '?' + new URLSearchParams(globalThis['lizUrls'].params);
        $.get(eService.replace('getFeature','deleteFeature'),{
            layerId: aLayerId,
            featureId: aFeatureId,
            linkedRecords: hasNToMRelations ? 'ntom' : ''
        }, function(data){
            addEditionMessage( data, 'info', true);

            if ( aCallback )
                aCallback( aLayerId, aFeatureId );

            lizMap.events.triggerEvent("lizmapeditionfeaturedeleted",
                {
                    'layerId': aLayerId,
                    'featureId': aFeatureId,
                    'featureType': aName,
                    'updateDrawing': true
                }
            );

            // Redraw layers
            redrawLayers( aLayerId );
        });
        return false;
    }


    lizMap.events.on({
        uicreated: () => {

            config = lizMap.config;
            layers = lizMap.layers;
            map = lizMap.map;
            controls = lizMap.controls;

            var setLayerStyle = function(layer, style) {
                lizMap.editionLayerStyles[layer] = style;
                if (lizMap.mainLizmap.edition) {
                    lizMap.mainLizmap.edition.setLayerStyle(layer, style);
                }
            };
            var editionOptions = {
                // The edition layers are OpenLayers 10 layers: OpenLayers 2 style rules can not be used
                addStyleRulesToSplitLayers : function() {
                    console.warn('lizmapeditionfeatureinit: addStyleRulesToSplitLayers is deprecated and ignored, use setSplitLayerStyle with an OpenLayers style');
                },
                addStyleRulesToEditLayers : function() {
                    console.warn('lizmapeditionfeatureinit: addStyleRulesToEditLayers is deprecated and ignored, use setEditLayerStyle with an OpenLayers style');
                },
                // Set the style of the layer of the edited feature: an OpenLayers style, style function or flat style
                setEditLayerStyle : function(style) {
                    setLayerStyle('edit', style);
                },
                // Set the style of the layer of the features created by a split
                setSplitLayerStyle : function(style) {
                    setLayerStyle('split', style);
                },
            };
            lizMap.events.triggerEvent(
                'lizmapeditionfeatureinit',
                {
                    "editorOptions" : editionOptions
                }
            );

            addEditionControls();

            lizMap.launchEdition = function( aLayerId, aFid, aParent, aCallback) {
                return launchEdition( aLayerId, aFid, aParent, aCallback);
            };

            lizMap.deleteEditionFeature = function( aLayerId, aFid, aMessage, aCallback ){
                return deleteEditionFeature( aLayerId, aFid, aMessage, aCallback );
            };
        } // uicreated
    });
}();


/**
 *
 */
function lizEditionErrorDecorator(){
    this.message = '';
}

lizEditionErrorDecorator.prototype = {
    start : function(form){
        this.message = '';
        this.form = form;
        $("#"+form.name+" .jforms-error").removeClass('jforms-error');
        $('#'+form.name+'_errors').empty().hide();
    },
    addError : function(control, messageType){
        var elt = this.form.element.elements[control.name];
        if (elt && elt.nodeType) {
            $(elt).addClass('jforms-error');
        }
        var name = control.name.replace(/\[\]/, '');
        $("#"+this.form.name+"_"+name+"_label").addClass('jforms-error');

        if(messageType == 1){
            this.message  += '<p class="error"> '+control.errRequired + "</p>";
        }else if(messageType == 2){
            this.message  += '<p class="error"> ' +control.errInvalid + "</p>";
        }else{
            this.message  += '<p class="error"> Error on \''+control.label+"' </p>";
        }
    },
    end : function(){
        var errid = this.form.name+'_errors';
        var div = document.getElementById(errid);
        if(this.message != ''){
            if (!div) {
                div = document.createElement('div');
                div.setAttribute('class', 'jforms-error-list alert alert-danger');
                div.setAttribute('id', errid);
                $(this.form.element).first().before(div);
            }
            var jdiv = $(div);
            jdiv.hide().html(this.message).fadeIn();
        }
        else if (div) {
            $(div).hide();
        }
    }
};

window.lizEditionErrorDecorator = lizEditionErrorDecorator;
