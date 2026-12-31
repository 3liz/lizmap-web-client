# Changelog Lizmap 3.9

<!--
Format from https://keepachangelog.com/en/1.0.0/
added, fixed, changed, removed, deprecated, security
with some extra keywords: backend, tests, test, translation, funders, important
-->

## Unreleased
 
### Security

* Fix regressions on rights checks on some admin pages. It was possible to access to some admin pages even if you didn't have rights.

### Fixed

* Mark QGIS Server requests coming from console commands #7701 fixes #7694
* Read the short name of embedded layers from the parent project #7705⁠ fixes #7255
* Geolocation: typo in the EPSG:4326 code #7726
* Use Py-QGIS-Server URLs by default in lizmapConfig.ini.php.dist #7730

### Tests

* Checking access to admin pages #7719

### Backend

* Upgrade Jelix to version 1.8.35

## 3.9.14 - 2026-12-18

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[Municipality of Arraiolos](https://www.cm-arraiolos.pt/)** with @josemvm
* **[L'Établissement Public Foncier Local des territoires Oise & Aisne](https://www.epflo.fr/)**

### Added

* Admin - notification configuration for SAML #7547⁠

### Fixed

* Print - Reset the button and close the waiting message on error #7555⁠
* Edition: Convert a single part multi geometry for a single geometry column #7563
* lizmap-features-table: Read the attributes when the element is connected #7571
* Selection, Attribute table and layer metadata: The export tooltips was not well managed #7574⁠
* WFS - Keep the EXP_FILTER with FEATUREID and BBOX #7582⁠
* When lizmap_search is not defined, the search input was still displayed #7594
* Digitizing: convert circles to polygons on export #7591⁠ fixes #4235
* Clean HTML esperluette #7472
* Mobile locate-by-layer placeholder for 'Optional group by' selectors #7597 fixes #3841
* Clear search button visibility and position in mobile mode #7598⁠ fixes #6759
* Attribute table: add horizontal scrollbar to attribute table tabs #7613 fixes #1134
* Popup: external WMS layers no longer block other popups #7619⁠
* HTTP cache: keep the ETag when the web server compresses responses #7638
* Add north arrow to reset and lock map rotation #7626
* Proxy - Do not send the Content-Type header twice #7665⁠
* Edition - Evaluate all the group visibility expressions of the forms #7659 fixes #7645

### Tests

* Upgrade Playwright to version 1.65
* Enhancing admin page end2end tests

### Backend

* Upgrade Jelix to version 1.8.32
* Upgrade rspack to version 2.3
* Remove OL2 unload listeners, now blocked by Chrome #7618

## 3.9.13 - 2026-11-23

### Funders

* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[Direction départementale des territoires et de la mer - Hérault](https://ddtm34.lizmap.com/carto/)**
* **[Geolab | La Réunion](https://geolab.re/)**
* **[Etablissement Public Foncier LOcal des territoires Oise & Aisne ](https://epflo.fr)**
* **Tethys** with @mind84
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor

### Added

* Export max features per layer #7347
* Add lizmap-feature-button component #7300

### Security

* Clean WMS Abstract and title provided by qgs #7329
* Service - WFS FEATUREID: parenthesize the OR chain - #7403
* Fix: allow .. for media only on beginning of path #7413
* Several security fixes: log content must be escaped for HTML output,
  admin: the HTTP method to send the form for addgroup must be the POST method,
  admin: some acl2 plugin parameters on controllers was not set correctly, so some rights were not check correctly
  and admin_api: web API to create a repository must check the repository key⁠ #7440
* FIX PHP logout after HTTP Basic authentication #7226
* Search: Use bound parameters for the user filter of lizmap_search #7506
* Edition: Check the user rights when linking and unlinking features #7507
* The expression filter sent as EXP_FILTER is now validated more strictly before being used #7505
* Filter by login: Exact match of multiple values #7508
* PHP SqlTools - Translate the spatial QGIS expression filters on their tokens #7519

### Fixed

* Fix lizmapLogConfig init on docker #7328
* Edition Form - Make readonly multi-select checkboxes readonly #7334
* JS: LayerTree item name selected and event not well managed #7348
* JS: selection and selection token changed event #7349
* Edition - Accept strange characters for column #5654
* Form filter: groundwork to filter each field's values by the other fields' selection #7246⁠
* Time Manager filter: Use the layer's configured attributeResolution #7057 fixes #7056
* Clicking the "i" (layer information) button of some layers throws an error #7381 fixes #7374
* Login fails with HTTP 500 because lizmapLogConfig.ini.php is missing #7388
* JS: Some modules are not initialized if at least one layer is out of scale and checked #7396 fixes #7221 and #7375
* Service - WFS FEATUREID: parenthesize the OR chain #7403
* JS: Use WMTS capabilities for external WMTS base layers #7404 fixes #7402
* Enforce control on upload files #7410
* Improvements of the form filter backend #7433
* PHP: bad syntax in deprecated getRepositoryProperties and getRepositoryPropertiesOptions methods #7441
* XmlTools: do not treat an empty root element as a parsing error - #7442
* PHP: PHP_AUTH_PW variable can miss #7454
* JS: Correctly track the load status for Single WMS #7446
* Popup - Fix undefined featureId warnings for raster layers - #7464
* PHP: Enhance WFS GetFeature by using direct SQL when requested fields are database fields #7471
* Form filter: Only allow the confired fields in the filter parameter #7485
* Typos in en_US dictionary and update impacted tests #7518

### Tests

* GitHub Action: Fix cache the Playwright Browser Binaries #7354
* Upgrade environment
* GitHub Action: Update PHPUnit versions for PHP version >= 8.4 #7399
* fix WFSRequestTest - add empty sql for datatsource in testgetWhereClause #7409
* Enhancing the WMS GetLegendGraphic JSON testsby using responseExpect and adding tests for group configured as GroupAsLayer #7437

### Backend

* JS API: Exposes some additional OL classes/methods useful for external js interaction #7425
* Upgrade JavaScript dependencies
* Upgrade Jelix to version 1.8.29
* Upgrade jQuery to version 3.7.1

## 3.9.12 - 2026-10-23

### Funders

* **[Le Grand Narbonne](https://www.legrandnarbonne.com/)**
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[WPD Onshore France](https://www.wpd.fr/)**
* **[SMICA](https://www.smica.fr/)**
* **[Communauté de communes du Val d'Argent](https://www.cc-valdargent.fr/)**
* **[EBERL ZivilTechniker](https://www.zt-eberl.at/)**

### Contributors

* @meyerlor
* @brown789
* @guenterw
* @geographit2

### Added

* Limit export formats per layer #7149

### Fixed

* JS: using initial config API in attribute table legacy #7144
* JS: using initial config and other main Lizmap API in switcher layers #7150
* JS selection tool : Selected features in visible layers and close message #7164
* JS: Enhancing isExportable method in selection tool module #7169
* PHP: Use sha1 to prevent long file/dir name in cache path #7140 **Needing cache to be rebuild**
* PHP: Action parameter value not passed to lizmap_get_data if empty (or 0) #7141
* Proxy - Increase client timeout for requests sent to QGIS Server #7174
* JS Atlas: provide primary-key values in option elements #7179
* PHP: New parser for layer datasources #7067
* PHP: logout after HTTP Basic authentication #7226
* Admin page : check if QGIS is reachable #7159
* PHP: GetFeatureInfo Error 500 on unkown layer #7242
* Edition - Make non editable date fields really non editable #7230
* Store and serve WebP tiles as WebP in the server tile cache #7232 fixes #7225
* PHP: request's headers has to be string - partial #7034
* PHP: Project in a US survey feet CRS (+units=us-ft) fails to load: division by zero in lizmapTiler::getTileMatrixSetList #7272 fixes #7262
* PHP: Keep decimal size and position of QGIS layout items #7285
* PHP: WMTS GetCapabilities: TopLeftCorner is rounded to 14 significant digits (differs from internal value) #7271 fixes #7264
* Print: request the overview map as defined in the layout #7286
* Print scales are multiplied by 3.2808 in a feet CRS #7298 fixes #7263
* PHP: editable fields could be null for old QGIS projects #7309
* JS: selection tool selects features of unchecked legend symbols #7250
* PHP: WMTS EPSG:4326 TileMatrix #7295
* Printing map in projection with axis orientation neu #7320 fixes #4862 and #6164
* PHP: Support PostgreSQL float arrays in edition forms with QGIS List widget #7209

### Security

* Return error if selection token is unknown or expired - #7131
* Docker image has been updated with PHP 8.3.36 to fix CVE-2026-109618 and CVE-2026-109619 in the PHP engine.
* html editor (ckeditor): strengthens the validation of uploaded images to prevent security issues caused by improper
  configuration of web servers and PHP (for example web configuration allowing foo.php.jpg to be sent to PHP, or allowing
  foo.jpg having php code into its content). #7155
* SQL filters - Use a new algorithm with a stronger validation method #7186
* sanitize HTML content before DOM insertion (XSS) #7306
* block SSRF via external WMS layer URLs in getFeatureInfo requests #7307

### Tests

* e2e: enhancing WFS requests by using toBeGeoJson #7132
* e2e: add method toHaveGeoJsonFeaturesLength to fixture expect response #7138
* e2e: selection tool enhancing #7160
* e2e: form filter enhancement #7211
* end2end: New tests to check WMS GetFeatureInfo requests responses #7238
* e2e: about wrong display expression in textwidget #7270
* PHP Unit: Enhancing Proxy::buildHeader for checking X-Lizmap-Override-Filter #7277
* e2e: enhancing export data - #7296
* Update Playwright to 1.63
* Update Chai to 6.3
* Update Dotenv to 18.0
* Update Mocha to 12.0
* Update Styleint to 17.16
* Update Undici to 8.11

### Backend

* Update sldreader to 2.1
* Update flatgeobuf to 4.5
* Update ol to 10.11
* Upgrade Jelix to version 1.8.28

## 3.9.11 - 2026-09-09

### Security

* fix a security issue related to the html editor (ckeditor) used in some administration pages: malicious PHP files
  disguised as image files could be uploaded and then executed

### Backend

* Upgrade Jelix to version 1.8.27

## 3.9.10 - 2026-09-04

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[SBE](https://www.sbe-engineering.com/)**

### Added

* Actions - Add the ability to send dynamic parameters from JavaScript

### Fixed

* Services URL to be compatible with some external clients https://github.com/3liz/lizmap-web-client/pull/6997
* WFS/filter selection: translate all geometry operators to PostGIS https://github.com/3liz/lizmap-web-client/pull/6994
* Honor external wms toggle https://github.com/3liz/lizmap-web-client/pull/7010
* PHP qgisVectorLayerDatasource: password may contain single quotes https://github.com/3liz/lizmap-web-client/pull/7069
* PHP: Allow empty user agent for maptoken https://github.com/3liz/lizmap-web-client/pull/7076
* PHP: define Checker::checkWfsAccessAcl
* PHP: add PROPFIND method to test webdav server connection https://github.com/3liz/lizmap-web-client/pull/7099
* Popup - Compact table of children features: build the columns from all the displayed features, so features having more empty fields no longer produce rows with missing cells and a DataTables `Requested unknown parameter` warning
* Edition: read the parent feature again when creating a child feature https://github.com/3liz/lizmap-web-client/pull/7098
* Edition: save the parent foreign key of a read-only child field https://github.com/3liz/lizmap-web-client/pull/7097
* WMTS Layer without TileMatrixSetLimits https://github.com/3liz/lizmap-web-client/pull/7120
* Action: Feature ID can be a big interger
* Action: feature button can be display in single feature popup

### Security

* Harden sanitizeGFIContent (hook leak, iframe handling) https://github.com/3liz/lizmap-web-client/pull/7047

### Tests

* GA: Retry all curl errors when checking QGIS Server status in e2e workflow
* GA: Speed up e2e: shard Playwright tests across isolated jobs (~27min → ~13min)
* Prevent Node.js/dependency version drift from silently breaking CI https://github.com/3liz/lizmap-web-client/pull/7039
* Fix/e2e flaky tests https://github.com/3liz/lizmap-web-client/pull/7062
* e2e playwright fixture expect for resquest add toContainParametersInPostFormData method https://github.com/3liz/lizmap-web-client/pull/7081
* e2e lizmap-features-table to wait for and check displayExpression requests https://github.com/3liz/lizmap-web-client/pull/7081
* e2e: replace checkJson by response to be JSON https://github.com/3liz/lizmap-web-client/pull/7109

### Backend

* Update JS dependencies
* Update Jelix version 1.8.26
* Update jCommunity to version 1.4.7
* Update rspack to 2.2.1 https://github.com/3liz/lizmap-web-client/pull/7089
* Update @playwright/test dependency to version 1.62.x
* Update OpenLayers to 10.10.0

## 3.9.9 - 2026-07-03

### Funders

* **[Terres d'Argentan](https://terresdargentan.fr/)**
* **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**

### Fixed

* Action reset ignored when called from actionResultReceived event
* Popup: restore children features-table font-size
* Prevent edition from removing hash information
* Sync edition map and view map
* GetPrint file extension based on FORMAT parameter
* Popup true highlights
* Optimize the getMedia controller
* Log key for login should not contain folder

### Tests

* GitHub Action: Add a playwright cache to speedup end2end tests
* Fix some flaky e2e tests

### Backend

* Update JS dependencies: dompurify, lit-html, mocha, stylelint, undici, ol, proj4, line-split and dotenv
* Add simulateClick function to simulate a click on map
* Fix PHP: Since guzzlehttp/psr7 2.11: Passing a non-uppercase HTTP method is deprecated
* Handle ol-layer and ext-group visibility change events in Treeview
* Disable xdebug by default

## 3.9.8 - 2026-05-21

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Valabre](https://www.valabre.com/)**
* **[Syndicat Mixte du SCoT de la Haute Gironde Blaye - Estuaire](https://scot-hautegironde.fr/)**
* **[Syndicat Mixte de Gestion de l'eau potable d'Ille-et-Vilaine](https://www.eau35.fr/)**
* **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[JP Énergie Environnement](https://www.jpee.fr/)**

### Security

* admin - sanitize file name of the uploaded image
* admin - escape html content into links on the user admin page
* lizmap - strengthen some requests processing
* media - don't disclose full path of unknown media in 404 page
* xmltools - do not load explicity entities when loading XML files

### Fixed

* Admin - syntax error in lizmapConfig.ini.php into the list of domains for CORS
* Attribute table - sorting order for DataTables requests with PostgreSQL layer
* Admin - invalid repository path locked update
* UI - default atlas print icon not well displayed
* Edit - Remove capture attribute for image upload, use it in accept for ImageUpload control
* Commands - sqlite migration
* JS - dispatch closed dock event when a new one is opened
* UI - search clear button not visible and not clearing highlight
* Service - WFS PostGIS path SRSNAME handling and snap datum-shift error
* UI - Activate drag-drop popup tabs for both dock and map popup modes
* PHP - QgisProject: Checking that getLayerById returns null
* Filter - JS request_params not yet defined for layer
* Map - WMS baselayers from QGIS layers now proxy through QGIS Server
* UI - Popup: place children features tables inside drag-and-drop relation
* UI - Geolocation error
* Attribute table - export with filter
* Filter - Hide the form filter panel export button when the user is not allowed to export the layer (#6642)
* Filter - Date filter calendar now shows all years within the data range (#6548)
* Filter - Skip the GeoPackage filtered-extent query when SpatiaLite lacks GeoPackage support, instead of flooding the logs (#6165)
* Filter - No longer show a spurious (NULL) entry in split-value form filters without NULL data (#6166)
* Filter - Numeric form filter now accepts decimal/float values, not only integers (#1356)
* Time manager - Show the controlled layer(s) name in the time manager panel (#6774)
* Action - add actionStarted event
* GetPrint PDF with always text option
* UI - Geometry type case mismatch in zoomToGeometryOrExtent function

### Tests
* Add tests for CheckBox-widget popup rendering

### Backend

* CSS - Drop outdated rules about btn-stop and btn-print-clear
* Docker - Upgrade Alpine to 3.22 and Php to 8.3
* Upgrade Jelix to version 1.8.24
* Upgrade jCommunity to version 1.4.5

## 3.9.7 - 2026-03-25

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor

### Fixed

* JS - Zoom to point from attribute table and respect max zoom scale
* Dataviz - Fix setting the WFS SORTBY parameters for scatter or pie
* Edition form – ValueMap and Checkbox show NULL when editing a feature
* UI - auto-activate box selection and display info message
* UI - print layout order to respect cfg configuration
* Map - detect WMTS layers with wmts in URL path
* JS - timemanager filter
* Map - handle google-hybrid base layer and exact lyrs matching
* UI - Use IGN geocoding service instead of BAN
* JS - print download by defining a FileDownloader class with Promise and enhancing e2e tests

### Backend

* Upgrade Jelix to version 1.8.23
* Update locales
* Remove SVG dependencies

## 3.9.6 - 2026-02-10

### Funders

* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor

### Fixed

* JS - querySelectorAll on input.lizmap-popup-layer-feature-id with layerId value
* JS - to zoom to point with feature-toolbar in attribute table
* JS - Add "uiready" event
* JS - update map's extent does not zoom to nearest
* JS - Always emit featureDrawn event when feature is uploaed via draw panel
* JS - Patch event listeners for touch events to be non-passive, Fix scroll-blocking touch event listeners in OpenLayers legacy
* JS - zoom to max scale for points
* JS - Reset file input after upload in Draw panel
* PHP - Action: Add the user login to the JSON used by lizmap_get_data function
* JS - Position and accuracy are undefined when Geolocation is stopped
* CSS - dock height overflow on mobile devices and use content-based for menu
* CSS - Overlap on #lizmap-search Close Button and Items in map.css
* UI - Display legend for external WMS layers
* JS - action, force redraw of layer by updating source URL parameters

### API

* JS - constant MEDIA_REGEX
* JS - Defined image symbology for layer
* PHP - Enhancing getBooleanOption by using filter_var

### Tests

* e2e: move GetCapabilities requests from cypress to Playwright
* e2e: move GetProjectConfig requests from cypress to Playwright
* e2e: move service requests from cypress to Playwright
* Bump Redis to 8 in docker compose
* e2e: location search enhancement
* e2e: replace expectParametersToContain by expectRequest
* e2e: remove gotomap
* e2e: time manager enhancing and modernization
* e2e: Move external_wms_layer from Cypress to Playwright
* e2e: wrap the Buffer<ArrayBufferLike> into an Uint8Array for writeFile
* e2e: Move key_value_mapping from Cypress to Playwright
* e2e: Move action tests form Cypress to Playwright
* e2e: Move export data tests from Cypress to Playwright
* e2e: definitly remove cypress
* e2e: well unroute
* e2e: Modernize base_layers tests
* e2e: revival of draw import tests
* e2e: Enhancing Should select / filter / refresh with map interaction
* e2e: re-import the same file to draw on map

### Backend

* CI: copy .module.wasm files whatever their names are
* Upgrade JavaScript dependancies
* QGIS Server plugins repository: using qgis-plugins.3liz.org

## 3.9.5 - 2025-12-29

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Faunalia](https://www.faunalia.eu/fr)** with @mind84

### Fixed

* QGIS project parsing - error when raster renderer & huesaturation are not defined
* Respect legend_image_option setting when loading symbology
* Editable features in attribute table
* QGIS project parsing - error in visibility-preset when checked-legend-nodes is empty
* use same change opacity listener for base Layers and root map group
* Prevent parent groups from being auto-checked
* Error on add child element from parent attribute table

### Tests

* e2e Playwright: add fixture expect request
* Update every tests project to QGIS 3.34 and Lizmap plugin 4.4.9
* e2e Playwright: open attribute table returns WFS GetFeature request
* e2e Playwright: enhancing editable features
* e2e: move Projects homepage from cypress to playwright
* e2e Playwright: enhancing openEditingFormWithLayer
* e2e: Move form_edition from Cypress to Playwright
* e2e Playwright: enhancing n_to_m relations
* e2e: move reverse_geom from Cypress to Playwright
* e2e: move from Cypress to Playwright form_edition_all_fields_types
* e2e Playwright: enhancing some edition form tests
* e2e: Move form_edit_related_child_data from Cypress to Playwright
* e2e: move form_edition_value_relation_field from Cypress to Playwright
* e2e Playwright: Enhancing some form tests
* e2e Playwright Theme: enhancing
* e2e CLI with BATS and remove from cypress

### Backend

* PHP Repository class enhancement

## 3.9.4 - 2025-11-25

### Funders

* **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[DEAL de la Martinique](https://www.martinique.developpement-durable.gouv.fr/)**
* **[Avignon](https://www.avignon.fr/)**
* **[Communauté de Communes du Grand-Figeac](https://www.grand-figeac.fr/)**
* **[SMICA](https://www.smica.fr/)**
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[SMAVD](https://www.smavd.org/)**
* **[digi-studio](https://digi-stud.io/)**
* **[Groupe Rouge Vif](https://grouperougevif.fr/)** and **[Projet InspiRe Clermont Auvergne Métropole](https://inspire-clermontmetropole.fr/)**
* **[Châteauroux Métropole](https://www.chateauroux-metropole.fr)**
* **[Cédégis](https://www.cedegis.fr/)**
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Destination Bretagne Sud Golfe du Morbihan](https://destination-bretagnesud.bzh/)**
* **[Karum](https://www.karum.fr/)**
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**

### Added

* OpenLayers WebGLTile layer & GeoTiff source to the build

### Fixed

* Duplicated baselayers in single wms mode
* Export layer from sub-dock
* Request IP now provided by JelixContext for logging event
* ProjectCache not updated for form controls
* Undefined array key "HTTP_USER_AGENT"
* Show feature Count is requested even if it's value is 0
* Location search zoom to
* Action: zoom to features using zoomToGeometryOrExtent
* Replace getView().fit() by zoomToGeometryOrExtent()
* Filter unique values list is empty if one is null
* Selection tool - new, add & remove selection buttons shift vertically on hover
* jAcl2Db cache clear when user is added to or removed from a group administration
* Add German localization for DataTables, contribution from @meyerlor
* Session cookie has been blocked by Chrome/chromium
* Admin CORS: spaces in accessControlAllowOrigin
* Base layer opacity is not set by sub-dock
* Fix digitizing tool to accept decimal values for distance and angle
* Editing - Allow to create a feature on a layer with login based attribute filter
* PHP: VectorLayer provider can be null
* CSS: legend image min width
* Fix QGIS theme layer visibility for nested groups
* WFS GetFeature - Query database on RESULTTYPE=hits requests for PostgreSQL layers

### Tests

* e2e Playwright: Extend WFS GetFeature requests
* e2e: Port Dataviz from Cypress to Playwright
* e2e: migration from Cypress to Playwright attribte table
* e2e Playwright : Store logs in Project POM
* e2e Playwright: requests displayExpression
* e2e: migrate zoom-to-layer test to playwright

### Backend

* Upgrade Jelix to version 1.8.21 - Fix a security issue in authentication.
* Update OpenLayers to version [v10.7.0](https://github.com/openlayers/openlayers/releases/tag/v10.7.0) with:
  * Several WebGL renderer bug fixes, along with improved memory management
  * Updates for the Polyline feature format
  * API improvements and bug fixes on the Select, Extent and Snap interactions
  * Reprojection support for VectorTile layers
  * Full web worker support for Map, with an (Offscreen)Canvas as map target
  * Fixed cache and rendering for reprojected raster/image tile layers
  * Several updated and new examples, including a globe-like map with Equal Earth projection

## 3.9.3 - 2025-10-09

### Funders

* **[Cédégis](https://www.cedegis.fr/)**

### Added

* Support QGIS Project 3.44

### Fixed

* FeaturesTable - error when the features list is empty
* login key for other entrypoint
* Editing - Avoid checking valuerelation & relationreference fields as valid WFS typenames
* Media - Improve HTTP error codes when the user is not authenticated
* Regression: exporter disappear from layer information sub dock
* Provide default values for *very* old qgs files with missing attributes
* Edition - External Resource - Default root
* Editing - Upload widget preview and keep value

### Tests

* Bump some Github Actions
* e2e: move feature-toolbar from Cypress to Playwright
* GH Action - E2E QGIS - BLEEDING_EDGE with QGIS 3.44

## 3.9.2 - 2025-09-09

### Funders

* **[Le Grand Narbonne](https://www.legrandnarbonne.com/)**
* **[FM Projet](https://fmprojet.fr/)**

### Fixed

* Replace lizmapRepository static properties usage by Repository static properties
* Tooltip - Fix configured fields not used when HTML template is not defined
* Check URL when submitting AccessControlAllowOrigin in admin Form
* Fix locate by layer
* WFS GetFeature on PostGIS does not checked if the layer is published
* QGIS Project form_advanced: group visibility expression
* Zoom to point features at startup
* Fix version count
* Api - improve rights

### Changed

* Use rspack instead of webpack
* lizmap-features-table: Display a message when no features found
* PHP: Apply simplify if return bool from Rector

### Tests

* e2e Playwright checkJSON: explicite response not ok
* e2e: Porting Dataviz API form Cypress to Playwright
* e2e playwright tests popup: default buffer length
* e2e: enhancing tooltips tests
* fix restrict key for dumping database
* Improve docker containers startup
* Deprecate run-docker
* GH Action - Update PHP-Unit version for PHP 8.3 and 8.4
* e2e playwright: enhancing Overview and Treeview tests
* GH Action tests: add setup-node to get npm cache
* Pre-commit: Update ESLint and StyleLint to have the same version as in package.json
* e2e Playwright: enhancing group visibilities and filtered list
* e2e Playwright: enhancing page.openEditingFormWithLayer to wait for form
* refacto : move proxy echo feature to as guzzle middleware
* e2e Playwright: enhancing checking Getcapabilities URL in API

## 3.9.1 - 2025-07-15

### Funders

* **[Cadageo](https://www.cadageo.com/)**
* **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[SMAVD](https://www.smavd.org/)**

### Added

* Support HTTP Range header for files in media with GetMedia
* Add opengraph tag for map page, better link preview

### Fixed

* Locate By Layer does not support NULL values because of `DOMPurify.sanitize`
* Editing - Fix getting wrong feature when layer has an SQL filter
* Fix GetLegendGraphic Etag by adding layer
* Allow the same pivot to be defined multiple times
* Fix: set alphanumeric order in form filter
* Fix: Modal is not closed when Lizmap is opened in a new tab from another page
* Fix ValueRelation edit widget parsing
* Fix the way to check if the `lizmap_search` table is available
* Allow the same pivot to be defined multiple times
* Selection tool, fix "plus" and "minus" buttons
* HTTP Etag for:
  * media files get by GetMedia
  * illustration files
  * default illustration file
* Media controller only allow GET and HEAD HTTP Method
* Atlas: Typing error for hideFeaturesAtStartup
* Admin - Show unsuccessful Lizmap Web Client metadata access, useful with `curl`, or from QGIS plugin

### Backend

* Update OL to 10.6.1
* Update playwright to 1.53.x
* Use "rspack" instead of "webpack"
* CI: copy .bundle.js and .bundle.js.map files whatever their names are

## 3.9.0 - 2025-06-19

### Funders

* **[Andromède Océanologie](https://www.andromede-ocean.com/)**
* **[Antonio Viscomi](https://github.com/Antoviscomi)**
* **[Agence des 50 pas de Guadeloupe](https://www.50pasguadeloupe.fr/)**
* **[AUDIAR](https://www.audiar.org/)**
* **[Avignon](https://www.avignon.fr/)**
* **[Cartophyl](http://www.cartophyl.com/)**
* **[CC Bièvre Est](https://www.bievre-est.fr/)**
* **[DVP SOLAR](https://dvpsolar.com/)**
* **[Etra](https://www.etraspa.it/)**, and developed by **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[FM Projet](https://fmprojet.fr/)**
* **[Klein und Leber Gbr](https://www.gisgeometer.de/)**
* **[Golfe du Morbihan Vannes agglomération](https://www.golfedumorbihan-vannesagglomeration.bzh/)**
* **[Lozère province](https://lozere.fr/)**
* **[Métropole Aix-Marseille-Provence](https://ampmetropole.fr/)**
* **[SMICA](https://www.smica.fr/)**
* **[Syslor](https://syslor.net/)**
* **[TDPA](https://www.terredeprovence-agglo.com/)**
* **[Valabre](https://www.valabre.com/)**
* **[VSB Energy](https://www.vsb.energy/)**
* **[WPD](https://www.wpd.fr/)**

### Important

* PHP 8.1 minimum is **required**
* Py-QGIS-Server is now required by default.
  Read in `lizmap/var/config/localconfig.ini.php.dist` if necessary about QGIS wrapper and
  in the [documentation](https://docs.lizmap.com/current/en/install/py-qgis-server.html).

### Added

* Editing
  * Make sure the dock with the form is visible before opening the cancellation confirmation dialog
* Drawing :
  * Import and export drawings as [FlatGeobuf](https://flatgeobuf.org/)
  * Import Shapefile into the drawing toolbox
  * Circular geometry measurement on draw, contribution from @mind84
  * Add button to rotate geometries
  * Add scaling tool
  * Add split tool. Switch to editing and select split features
* Display of related children features using relations from a parent popup
  * `lizmap-features-table` for children in popup according to a new setting in the plugin
  * For now, the layer **must be published** in the "Attribute table tool". This will be avoided in next release 3.9.1
  * Evaluate QGIS expressions which are in `lizmap-field`, in the `lizmap-features-table`
  * Add layer ID in the "highlighted" signal from [Lizmap features table](https://docs.3liz.org/lizmap-web-client/js/module-FeaturesTable.html) component
  * New optional settings :
    * Show the currently highlighted feature geometry in the map with `data-show-highlighted-feature-geometry="true"`
    * Centre the map to this geometry with `data-center-to-highlighted-feature-geometry="true"`
    * Improve the logic of the opening
* Attribute table
  * Layer export capabilities based on attribute layers configuration, for groups
* Form filter
  * Filter autocomplete list based on previous applied filters
* Map viewer
  * Be able to set a maximum zoom for points, lines or polygons when zooming, setting in the plugin
* JavaScript
  * JS External OpenLayers Layer: defined custom title
* Adding Open Layers format for reading WFS capabilities data
* Support for `X-Request-Id` for Py-QGIS-Server debug
* REST API on Lizmap repositories and projects, see Swagger documentation
* Lizmap search
  * A new flag `DEBUG=TRUE` to `lizmap_search` to ease a little bit the debugging
  * Upgrade `item_filter` to accept a comma separated list of values in Lizmap search, contribution from @meyerlor Klein und Leber Gbr
* Metadata: Add the WFS link if the user has enough rights
* Landing page
  * Add the project abstract in data attributes on the landing page
* Users
  * Add login into the registration email
  * In the login form, show the button to see the password
* UX - Add tooltips on buttons in the "maps management" page and also for the project switcher button

### Changed

* Activate the "Locate by layer" by default
* Internal refactoring of the drawing box tool, which can lead to some UX changes
* Simplify the UI if only one tool is available
* Popup: Improve styling of drag-and-drop designed popups
* Avoid login from QGIS to be displayed in the administration panel

### Fixed

* Administration panel
  * Avoid an admin to not see some projects
  * Add HTML anchors to repositories page
* `X-Request-Id` could be an array when doing an HTTP request, fixing logging issue about HTTP requests which have failed
* Locate By Layer - Error after automatic ESlint
* Fix tooltips in some dialogs
* Support Google Tag instead of the old Analytics
* JS Action - reset HTML message
* Fixed a JavaScript error, contribution on the source code from @Antoviscomi
* Tooltip: fix tooltip layer not removed as a tool layer
* Optimize FTS query to use the index
* Fix: 0 integer is transformed to an empty string by DOMPurify.sanitize()
* Fix: Printing with text drawing/labels is broken
* QGIS Server GetPrint Highlight Label Alignment
* Add Etag to WMS GetLegendGraphic Request
* WMS GetLegendGraphic:
  * Perform GET request for single layer
  * Put single layer request in project cache
  * JS initialize Lizmap Application from not legacy code
  * JS legacy map: defined an initialized property
* Catching Guzzle client exceptions
* Fix: zoomToFeatures in filter
* Fix setting projection axis orientation in a simple way
* The WMS Capability root layer has no bounding boxes
* Digitizing module: deactivate it when the drawing box is closed
* Regression about the attribute table being limited to 500 features
* Improve reading GetCapabilities with QGIS 3.40 about a possible null in the bounding box
* When using the quick search menu, you can't zoom back to a feature after moving the map
* Attribute table: format big data
* Fix CORS allow methods when OPTIONS Request
* Atlas: features were not projected to map
* Search: IGN French address search uses map view instead of maxExtent
* Fix UI regression: Clear popup geometry
* Tile WMS layer has no loading status updated
* Webpack: set publicPath:auto to get JS assets with a correct path
* Use media in a popup :
  * Fix incorrect replacement in `<a href="media/"><img src="media/"></a>`
  * Fix the regular expression if the extension has two characters
* Lizmap Atlas: Keep the current selected feature after layer updates

### Removed

* Remove BBOX and projection name from the landing page and the project information panel
* Drop support of QGIS FCGI by default, see important note above

### Backend

* Update Jelix to [1.8.18.1](https://github.com/jelix/jelix/releases/tag/v1.8.18.1)
* Code refactoring :
  * ESLint, StyleLint, Rector...
* Only use Guzzle to send requests from PHP
* Parsing QGIS Project with PHP XMLReader instead of DOM
* Expose more OpenLayers and lit classes
* Reduce `mainLizmap` dependencies in all JavaScript code
* Raise PHP to version 8.1
* Dataviz with PlotlyJS
  * Update to v2.35.2
  * Use a custom build to reduce file size
* Update lit-html to 3.3.0
* Update dompurify to 3.2.5

## 3.9.0-rc.3 - 2025-05-16

### Funders

* **[Avignon](https://www.avignon.fr/)**
* **[DVPSolar](https://dvpsolar.com/)**
* **[TDPA](https://www.terredeprovence-agglo.com/)**
* **[WPD](https://www.wpd.fr/)**

### Added

* Metadata: Add the WFS link if the user has enough rights
* Add the project abstract in data attributes on the landing page

### Fixed

* The WMS Capability root layer has no bounding boxes
* Digitizing module: deactivate it when the drawing box is closed
* Regression about the attribute table being limited to 500 features
* Improve reading GetCapabilities with QGIS 3.40 about a possible null in the bounding box

### Changed

* UX - Rephrase the error message about the QGIS wrapper

### Backend

* Update lit-html to 3.3.0
* Update dompurify to 3.2.5

## 3.9.0-rc.2 - 2025-05-12

### Added

* Add login into the registration email
* In the login form, show the button to see the password

### Fixed

* Fix regression in Jelix about rights during a user deletion

### Backend

* Upgrade Jelix to 1.8.18.1

## 3.9.0-rc.1 - 2025-05-07

### Funders

* **[Agence des 50 pas de Guadeloupe](https://www.50pasguadeloupe.fr/)**
* **[AUDIAR](https://www.audiar.org/)**
* **[Cartophyl](http://www.cartophyl.com/)**
* **[Etra](https://www.etraspa.it/)**, and developed by **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[FM Projet](https://fmprojet.fr/)**
* **[SMICA](https://www.smica.fr/)**
* **[Syslor](https://syslor.net/)**
* **[TDPA](https://www.terredeprovence-agglo.com/)**
* **[Valabre](https://www.valabre.com/)**
* **[WPD](https://www.wpd.fr/)**

### Important

* Py-QGIS-Server is now required by default.
  Read in `lizmap/var/config/localconfig.ini.php.dist` if necessary about QGIS wrapper and
  in the [documentation](https://docs.lizmap.com/current/en/install/py-qgis-server.html).

### Added

* Enable `lizmap-features-table` for children in popup according to a new setting in the plugin
* Layer export capabilities based on attribute layers configuration, for groups
* Evaluate QGIS expressions which are in `lizmap-field`, in the `lizmap-features-table`
* Lizmap API REST, see Swagger documentation
* A new flag `DEBUG=TRUE` to `lizmap_search` to ease a little bit the debugging
* UX - Add tooltips on buttons in the "maps management" page and also for the project switcher button
* Add layer ID in the "highlighted" signal from [Lizmap features table](https://docs.3liz.org/lizmap-web-client/js/module-FeaturesTable.html) component
* Feature JS Digitizing: Add scaling tool

### Removed

* Remove BBOX and projection name from the landing page and the project information panel
* Drop support of QGIS FCGI by default, see important note above

### Changed

* Internal refactoring of the drawing box tool, which can lead to some UX changes
  * Simplify the UI if only one tool is available
* Popup: Improve styling of drag-and-drop designed popups

### Fixed

* When using the quick search menu, you can't zoom back to a feature after moving the map
* Attribute table: format big data
* Fix CORS allow methods when OPTIONS Request
* Atlas: features were not projected to map
* Search: IGN French address search uses map view instead of maxExtent
* Fix UI regression: Clear popup geometry
* Tile WMS layer has no loading status updated
* Webpack: set publicPath:auto to get JS assets with a correct path
* Use media in a popup :
  * Fix incorrect replacement in `<a href="media/"><img src="media/"></a>`
  * Fix the regular expression if the extension has two characters
* Lizmap Atlas: Keep the current selected feature after layer updates

### Backend

* Update library EsLint JS to 9.25.1
* Update library FlatGeobuf 4.0.1

## 3.9.0-beta.2 - 2025-03-14

### Fixed

* Avoid an admin to not see some projects in the administration panel
* Add HTML anchors to repositories page in the administration panel
* `X-Request-Id` could be an array when doing an HTTP request, fixing logging issue about HTTP requests which have failed
* Locate By Layer - Error after automatic ESlint
* Fix tooltips in some dialogs
* Support Google Tag instead of the old Analytics

### Backend

* Update Jelix to [1.8.17](https://github.com/jelix/jelix/releases/tag/v1.8.16)
* Code refactoring :
  * ESLint, StyleLint, Rector...

## 3.9.0-beta.1 - 2025-02-07

### Funders

* **[Andromède Océanologie](https://www.andromede-ocean.com/)**
* **[CC Bièvre Est](https://www.bievre-est.fr/)**
* **[Etra](https://www.etraspa.it/)**, and developed by **[Faunalia](https://www.faunalia.eu/fr)** with @mind84
* **[Métropole Aix-Marseille-Provence](https://ampmetropole.fr/)**
* **[Golfe du Morbihan Vannes agglomération](https://www.golfedumorbihan-vannesagglomeration.bzh/)**
* **[VSB Energy](https://www.vsb.energy/)**

### Important

* PHP 8.1 minimum is **required**

### Added

* Editing
  * Make sure the dock with the form is visible before opening the cancellation confirmation dialog
* Drawing :
  * Circular geometry measurement on draw, contribution from @mind84
  * Add button to rotate geometries
  * Add split tool. Switch to editing and select split features
* `lizmap-features-table`, optionally :
  * Show the currently highlighted feature geometry in the map with `data-show-highlighted-feature-geometry="true"`
  * Centre the map to this geometry with `data-center-to-highlighted-feature-geometry="true"`
  * Improve the logic of the opening
* Import and export drawings as [FlatGeobuf](https://flatgeobuf.org/)
* Form filter: filter autocomplete list based on previous applied filters
* Be able to set a maximum zoom for points, lines or polygons when zooming
* New import Shapefile into the drawing toolbox
* JS External OpenLayers Layer: defined custom title
* Adding Open Layers format for reading WFS capabilities data
* Support for `X-Request-Id`

### Changed

* Activate the "Locate by layer" by default

### Backend

* Only use Guzzle to send requests from PHP
* Parsing QGIS Project with PHP XMLReader instead of DOM
* Expose more OpenLayers and lit classes
* Reduce `mainLizmap` dependencies in all JavaScript code
* Raise PHP to version 8.1
* Dataviz with PlotlyJS
  * Update to v2.35.2
  * Use a custom build to reduce file size
* Code refactoring :
  * ESLint, StyleLint...
