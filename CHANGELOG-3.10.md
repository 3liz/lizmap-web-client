# Changelog Lizmap 3.10

<!--
Format from https://keepachangelog.com/en/1.0.0/
added, fixed, changed, removed, deprecated, security
with some extra keywords: backend, tests, test, translation, funders, important
-->

## Unreleased

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor

### Security

* Fix regressions on rights checks on some admin pages. It was possible to access to some admin pages even if you didn't have rights.

### Fixed

* Mark QGIS Server requests coming from console commands #7701 fixes #7694
* Read the short name of embedded layers from the parent project #7705⁠ fixes #7255
* Admin: restore the top margin of the login form #7707 fixes #7704
* Edition form fails to load when a field with a default value expression is not exposed via WFS #7703 fixes #7698
* Print measure labels of drawn geometries #7490 fixes #7427
* Geolocation: typo in the EPSG:4326 code #7726
* Toggling the visibility of child tables affects the visibility of the child tables themselves #7724
* Use Py-QGIS-Server URLs by default in lizmapConfig.ini.php.dist #7730

### Tests

* Checking access to admin pages #7719

### Backend

* Upgrade Jelix to version 1.8.35
* Upgrade Proj4rs to version 0.3.2

## 3.10.1 - 2026-12-20

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[Municipality of Arraiolos](https://www.cm-arraiolos.pt/)** with @josemvm
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[L'Établissement Public Foncier Local des territoires Oise & Aisne](https://www.epflo.fr/)**
* **[Valabre](https://www.valabre.com/)**

### Improvement - Admin User Interface

The **admin user interface** has been improved to be clearer ([#7677](https://github.com/3liz/lizmap-web-client/pull/7677))

![img_admin_lizmap_config](docs/visual_changelogs/media/3.10/admin-lizmap-config.png)

![img_admin_repositories](docs/visual_changelogs/media/3.10/admin-repositories.png)

![img_admin_users_list](docs/visual_changelogs/media/3.10/admin-users-list.png)

![img_admin_user](docs/visual_changelogs/media/3.10/admin-user.png)

And to be more mobile friendly.

![img_admin_mobile_users_list](docs/visual_changelogs/media/3.10/admin-mobile-users-list.png)

![img_admin_mobile_menu](docs/visual_changelogs/media/3.10/admin-mobile-menu.png)

*Developed by [enricogulli](https://github.com/enricogulli)*

### Fixed

* Digitizing: convert circles to polygons on export #7591⁠ fixes #4235
* Clean HTML esperluette #7472
* Mobile locate-by-layer placeholder for 'Optional group by' selectors #7597 fixes #3841
* Clear search button visibility and position in mobile mode #7598⁠ fixes #6759
* Store the selected base layer in short link permalinks #7592
* Attribute table: Prevent translation flickering on search builder buttons #7593
* Keep first map theme on reload with automatic permalink #7596⁠ fixes #7595
* Attribute table: add horizontal scrollbar to attribute table tabs #7613 fixes #1134
* Popup: external WMS layers no longer block other popups #7619⁠
* When lizmap_search is not defined, the search input was still displayed #7594
* Preserve map CRS precision when zooming from attribute table #7616⁠ fixes #6456
* Automatic permalink active theme #7617⁠ fixes #7595
* Search: throttle the Nominatim live search #7641⁠ fixes #7639
* Admin - pagination of the users list with Bootstrap 5 #7647 fixes #7646 from @enricogulli
* Header - first name, last name and organization displayed next to the login #7649⁠ fixes #7648 from @enricogulli
* Layers panel - the title, the close button and the base layers scroll with a long layer tree #7652 fixes #7651 from @enricogulli
* HTTP cache: keep the ETag when the web server compresses responses #7638
* Add north arrow to reset and lock map rotation #7626
* Proxy - Do not send the Content-Type header twice #7665⁠
* Edition - Evaluate all the group visibility expressions of the forms #7659 fixes #7645
* DateTime picker : improve rendering #7691

### Tests

* Upgrade Playwright to version 1.65

### Backend

* Upgrade Jelix to version 1.8.33
* Upgrade rspack to version 2.3
* Remove OL2 unload listeners, now blocked by Chrome #7618

## 3.10.0 - 2026-12-03

### Funders

* **[Digi-Studio](https://digi-stud.io/)**
* **[Conseil Départemental du Gard](https://www.gard.fr/)**
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[ETRA SpA Società benefit](https://www.etraspa.it/)** with Faunalia and @mind84
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[CC Bièvre Est](https://www.bievre-est.fr/)**
* **[Municipality of Mirandela](https://www.cm-mirandela.pt/)** with @NaturalGIS and @gioman
* **[Tethys](https://www.tethys.srl/)** with Faunalia and @mind84
* **[CC Parthenay Gâtine](https://www.cc-parthenay-gatine.fr/)**
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[Le Grand Narbonne](https://www.legrandnarbonne.com/)**

### Contributors

* @meyerlor
* @brown789
* @guenterw
* @geographit2
* @mind84
* @gioman
* @Elioooooott
* @nboisteault
* @nworr
* @mdouchin
* @laurentj
* @rldhont

### Important

* **PHP 8.2** minimum is **required**
* **QGIS Server 3.40** minimum is **required**, QGIS Server 3.44 recommended
* **Lizmap Server plugin 2.16.0** minimum is **required**

### Breaking changes

* Following the upgrade from Bootstrap 2 to **Bootstrap 5**, the theme and templates have been modified.
  As a result, the **CSS files and custom themes** must be updated. You must also update the **custom HTML for popups**
  of your vector layers in QGIS, and check your **external JavaScript scripts** if you use any. A
  [migration guide from Lizmap Web Client 3.9 to 3.10](docs/visual_changelogs/migration_3.10.md) is available.
* The **tile cache storage format** has changed. A pre-generated cache from a version earlier than 3.10
  will no longer be used after the update. You must regenerate the cache (the old, orphaned cache can be deleted).

### Added

#### Geolocation

The geolocation option comes with two new features: displaying an **arrow** showing the direction of travel ([#6167](https://github.com/3liz/lizmap-web-client/pull/6167)) and **map rotation** while tracking the position ([#6834](https://github.com/3liz/lizmap-web-client/pull/6834)).

![img_geolocation](docs/visual_changelogs/media/3.10/geolocation.gif)

*Funded by Terre de Provence Agglomération - Developed by [René-Luc D'Hont](https://github.com/rldhont) & [Nicolas Boisteault](https://github.com/nboisteault)*

#### Panoramax

New **Panoramax** viewer integrated into the map, allowing you to display the geolocated photos of a Panoramax layer directly in Lizmap ([#6904](https://github.com/3liz/lizmap-web-client/pull/6904)).

![img_panoramax](docs/visual_changelogs/media/3.10/panoramax.gif)

*Funded by Terre de Provence Agglomération - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*

#### Portfolio

New feature to run several layout templates at once ([#6634](https://github.com/3liz/lizmap-web-client/pull/6634)).

![img_portfolio_1](docs/visual_changelogs/media/3.10/portfolio_1.gif)

*Funded by the Municipality of Mirandela - Developed by [René-Luc D'Hont](https://github.com/rldhont)*

#### DXF export

Added a **DXF export** tool, configurable via the plugin ([#6247](https://github.com/3liz/lizmap-web-client/pull/6247)).

![img_dxf_export](docs/visual_changelogs/media/3.10/dxf-export.gif)

*Developed by [meyerlor](https://github.com/meyerlor)*

### Improvements

#### WMS layer

Improvements to the **Load layers as a single WMS image** mode: layers can now be excluded via the plugin ([#685](https://github.com/3liz/lizmap-plugin/pull/685)), layer opacity is better handled ([#6628](https://github.com/3liz/lizmap-web-client/pull/6628)), and base layers can be excluded ([#6351](https://github.com/3liz/lizmap-web-client/pull/6351)).

*Developed by [meyerlor](https://github.com/meyerlor)*

#### Search

Search suggestions are more numerous, better ranked and more readable ([#6733](https://github.com/3liz/lizmap-web-client/pull/6733)). They appear directly while typing ([#6754](https://github.com/3liz/lizmap-web-client/pull/6754)).

![img_live_search](docs/visual_changelogs/media/3.10/live_search.gif)

*Developed by [meyerlor](https://github.com/meyerlor)*

#### Tooltip

The QGIS symbology can now be displayed in tooltips: for example, icons for a Point layer. On hover, the icon is enlarged for better visual feedback ([#5768](https://github.com/3liz/lizmap-web-client/pull/5768))

![img_tooltip_qgis_symbology](docs/visual_changelogs/media/3.10/tooltip_qgis_symbology.gif)

*Funded by the Conseil départemental du Gard - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*

#### Popup

* For popups following the drag-and-drop form design, the compact tables of child layers are now correctly placed in the chosen group or tab ([#6821](https://github.com/3liz/lizmap-web-client/pull/6821))

  <img width="50%" src="docs/visual_changelogs/media/3.10/popup_children_lizmap_features_table.png" alt="img_popup_children_lizmap_features_table">

  *Developed by [meyerlor](https://github.com/meyerlor)*

* New mode to **group all popups by layer**, in a tabular view, with the ability to move from one popup to the next. This mode is configurable via the plugin. ([#6716](https://github.com/3liz/lizmap-web-client/pull/6716))

  ![img_popup_group_by_layer](docs/visual_changelogs/media/3.10/popup_group_by_layer.gif)

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

#### Permalink

Permalinks now use a very short code and are stored permanently in a Lizmap system table. Layer symbology is also taken into account in the permalink ([#6886](https://github.com/3liz/lizmap-web-client/pull/6886)).
The list of permalinks is visible in the administration interface ([#6765](https://github.com/3liz/lizmap-web-client/pull/6765)).

![img_shortlink_symbology](docs/visual_changelogs/media/3.10/shortlink_symbology.gif)

*Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

#### Attribute table

* **Server-side pagination**, making it possible to display the attribute table
  for large volumes of data ([#5562](https://github.com/3liz/lizmap-web-client/pull/5562))

* Added a **query tool** to create a filter on several fields,
  for example to find all features whose category is A or B and whose
  creation date is later than January 1st, 2026 ([#5562](https://github.com/3liz/lizmap-web-client/pull/5562)).
  This tool also allows creating **nested sub-conditions** via external JavaScript
  (e.g. (A OR B) AND C) ([#6662](https://github.com/3liz/lizmap-web-client/pull/6662))

  ![img_attribute_table_filter](docs/visual_changelogs/media/3.10/attribute_table_filter.gif)

* This query tool respects **value list** and
  **value relation** configurations ([#6572](https://github.com/3liz/lizmap-web-client/pull/6572))

* Ability to **zoom to selected features**
  ([#6609](https://github.com/3liz/lizmap-web-client/pull/6609),
  improved by [#6778](https://github.com/3liz/lizmap-web-client/pull/6778))

* Ability to **select all filtered features**, including those that are not
  displayed on the current page ([#6632](https://github.com/3liz/lizmap-web-client/pull/6632))

*Funded by digi-studio, Etra & Faunalia - Developed by [Nicolas Boisteault](https://github.com/nboisteault), [René-Luc D'Hont](https://github.com/rldhont) & [Riccardo Beltrami](https://github.com/mind84)*

* Restore the quick search in all the columns, disabled for big layers not queried in PostgreSQL ([#7522]((https://github.com/3liz/lizmap-web-client/pull/7522)))

  ![attribute-table-quicke-search](docs/visual_changelogs/media/3.10/attribute-table-quicke-search.gif)

* Configuring **export formats** ([#7149](https://github.com/3liz/lizmap-web-client/pull/7149)) and the **maximum number of exportable objects** ([#7347](https://github.com/3liz/lizmap-web-client/pull/7347)) for the attribute table data

  <img width="80%" src="docs/visual_changelogs/media/3.10/attribute_table_config.png" alt="img_attribute_table_config">

  *Funded by le Grand Narbonne and le Conseil Départemental du Calvados*

#### Editing

* Support for **default value expressions** on all fields:
  values are computed on creation and on update (respecting the
  QGIS option "Apply default value on update").
  Values are recomputed when the geometry or one of the fields used
  in the expression changes.
  E.g.: `"firstname" || ' ' || "lastname"` or `area(@geometry)`
  ([#6818](https://github.com/3liz/lizmap-web-client/pull/6818))

  <img width="80%" src="docs/visual_changelogs/media/3.10/editing_default_value_expression.png" alt="img_editing_default_value_expression">

  *Developed by [meyerlor](https://github.com/meyerlor)*

* New option to **automatically enable snapping** when editing
  ([#6603](https://github.com/3liz/lizmap-web-client/pull/6603))
  ![img_auto_activate_snap](docs/visual_changelogs/media/3.10/auto_activate_snap.gif)

  *Developed by [meyerlor](https://github.com/meyerlor)*

* A new tool allows you to **copy the geometry** of a visible feature and reuse it for the feature being created: click the copy button, then click the feature on the map. ([#6405](https://github.com/3liz/lizmap-web-client/pull/6405), copy/paste buttons merged in [#6613](https://github.com/3liz/lizmap-web-client/pull/6613))

  ![img_copy_paste_edition](docs/visual_changelogs/media/3.10/copy_paste_edition.gif)

  *Developed by [meyerlor](https://github.com/meyerlor)*

* When copying a geometry, the feature picker now shows the **feature display name** defined in QGIS in addition to the layer name, so you can tell overlapping features apart

  ([#7210](https://github.com/3liz/lizmap-web-client/pull/7210))

  ![img_display_name_feature_picker](docs/visual_changelogs/media/3.10/display_name_feature_picker.png)

  *Funded by 3Liz - Developed by [Eliott Yvetot](https://github.com/Elioooooott)*

* **Geometry copy-paste functionality** has been extended to **drawings** as well ([#7473](https://github.com/3liz/lizmap-web-client/pull/7473))

    ![img_copy_paste_drawings](docs/visual_changelogs/media/3.10/copy_paste_drawings.gif)

    *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* The **background color** defined in QGIS for form tabs
  is now used in the Lizmap form
  ([#6342](https://github.com/3liz/lizmap-web-client/pull/6342))

  ![img_form_background_color](docs/visual_changelogs/media/3.10/form_background_color.gif)

  *Funded by CC Parthenay-Gâtine - Developed by [Raphaël Martin](https://github.com/nworr)*

* For **attachments and images**, file names now follow the default value: the original name is replaced by the **result of the expression** ([#6602](https://github.com/3liz/lizmap-web-client/pull/6602)).

  ![img_automatic_rename_attachments](docs/visual_changelogs/media/3.10/automatic_rename_attachments.gif)

  *Developed by [meyerlor](https://github.com/meyerlor)*

* Support for **many-to-many relations** in the form,
  relying on the cardinality defined on `attributeEditorRelation` in QGIS
  ([#6806](https://github.com/3liz/lizmap-web-client/pull/6806))

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* **Snap on drawings** during edition ([#7533](https://github.com/3liz/lizmap-web-client/pull/7533))

  ![edition_snap_drawings](docs/visual_changelogs/media/3.10/edition_snap_drawings.gif)

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* Change the **sketch geometry style** on snapping during editing ([#7545](https://github.com/3liz/lizmap-web-client/pull/7545))
  * node/vertex -> *square* icon
  * edge -> *circle* icon
  * intersection -> *cross* icon

  ![sketch_geometry_style_snap-1](docs/visual_changelogs/media/3.10/sketch_geometry_style_snap-1.gif)

  ![sketch_geometry_style_snap-2](docs/visual_changelogs/media/3.10/sketch_geometry_style_snap-2.gif)

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*


#### Legend

**Double-clicking** a layer's checkbox checks or unchecks all its symbology classes ([#6640](https://github.com/3liz/lizmap-web-client/pull/6640)).

![img_double_click_symbology](docs/visual_changelogs/media/3.10/double_click_symbology.gif)

*Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

#### Print

* The **print scale** can be chosen independently of the display scales:
  users can print at a custom scale.
  ([#6653](https://github.com/3liz/lizmap-web-client/pull/6653))

  ![img_custom_print_scale](docs/visual_changelogs/media/3.10/custom_print_scale.gif)

  *Funded by CC Bièvre Est - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*

* The **exported PDF file name** for a single atlas feature now respects the configuration
  (using QGIS expressions) ([#6224](https://github.com/3liz/lizmap-web-client/pull/6224))

  *Developed by [meyerlor](https://github.com/meyerlor)*

* Ability to export a PDF **with several atlas features** at once
  by selecting features from the same layer. ([#6224](https://github.com/3liz/lizmap-web-client/pull/6224))

  <img width="100%" src="docs/visual_changelogs/media/3.10/atlas_print_selection.gif" alt="img_atlas_print_selection">

  *Developed by [meyerlor](https://github.com/meyerlor)*

#### Selection

The **rectangle selection tool** is now automatically activated when the selection panel is displayed
([#6614](https://github.com/3liz/lizmap-web-client/pull/6614))

<img width="80%" src="docs/visual_changelogs/media/3.10/selection_auto_activated.png" alt="img_selection_auto_activated">

*Developed by [meyerlor](https://github.com/meyerlor)*

#### Digitizing

* Added support for **radius constraint on Circle** drawings ([#7463](https://github.com/3liz/lizmap-web-client/pull/7463))

  ![digitizing_circle_constraint](docs/visual_changelogs/media/3.10/digitizing_circle_constraint.gif)

  *Funded by Faunalia - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* Enhancing the visualization of the constraints layer ([#7463](https://github.com/3liz/lizmap-web-client/pull/7463))

  ![digitizing_distance_constraint](docs/visual_changelogs/media/3.10/digitizing_distance_constraint.gif)

  *Funded by Faunalia - Developed by [Riccardo Beltrami](https://github.com/mind84)*


### For developers

#### Actions

Ability to send **dynamic parameters from JavaScript** when triggering an action ([#6917](https://github.com/3liz/lizmap-web-client/pull/6917))

*Funded by 3Liz - Developed by [Eliott Yvetot](https://github.com/Elioooooott)*

#### JavaScript

Reprojection: use of the **proj4rs** library, a proj4js equivalent written in **Rust**: https://github.com/3liz/proj4rs
([#5799](https://github.com/3liz/lizmap-web-client/pull/5799))

*Funded by 3Liz - Developed by [René-Luc D'Hont](https://github.com/rldhont)*

#### Interface

Migration to **Bootstrap 5** ([#4455](https://github.com/3liz/lizmap-web-client/pull/4455), completed by
[#6924](https://github.com/3liz/lizmap-web-client/pull/6924) and many fixes throughout the 3.10 cycle)

*Funded by 3Liz - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*


## 3.10.0-rc.4 - 2026-11-26

### Funders

* **[Le Grand Narbonne](https://www.legrandnarbonne.com/)**
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[WPD Onshore France](https://www.wpd.fr/)**
* **[SMICA](https://www.smica.fr/)**
* **[Communauté de communes du Val d'Argent](https://www.cc-valdargent.fr/)**
* **[EBERL ZivilTechniker](https://www.zt-eberl.at/)**
* **[Direction départementale des territoires et de la mer - Hérault](https://ddtm34.lizmap.com/carto/)**
* **[Geolab | La Réunion](https://geolab.re/)**
* **[Etablissement Public Foncier LOcal des territoires Oise & Aisne ](https://epflo.fr)**
* **[Tethys](https://www.tethys.srl/)** with Faunalia and @mind84
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[ETRA SpA Società benefit](https://www.etraspa.it/)** with Faunalia and @mind84
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**

### Contributors

* @meyerlor
* @brown789
* @guenterw
* @geographit2

### Added

* Limit export formats per layer #7149
* Edition - Copy-paste geometry: display the QGIS feature display name in the feature picker #7210
* Edition - Live refresh of text widgets and more field type #7267
* Evaluate the atlas filename expression with QGIS Server #7434⁠
* Export max features per layer #7347
* Circle measure constraint #7463⁠
* Extend geometry copy-paste functionality on digitized features #7473
* Dataviz - Server-side aggregation and streamed response #7477
* Attribute table - Compute the extent of the filtered features in PostgreSQL #7478
* PHP - Use FeatureStream instead of JsonMachine to read the WFS features #7483⁠
* Dataviz - Read the colors aggregated by the database as a column #7484
* Add lizmap-feature-button component #7300
* Attribute table - Restore the quick search in all the columns, run on the server, without accents
  for PostgreSQL layers with the `unaccent` extension, disabled for big layers not queried in PostgreSQL #7522
* Attribute table - The quick search finds the labels of the value maps, value relations and relation references, not their codes #7546
* Edition - Snap on drawings during edition #7533
* Edition - Sketch geometry style on snap #7545
* Permalink in URL must win over the first map theme #7283⁠
* Startup: trigger_filter URL parameter to filter zoomed features #7284⁠
* Admin - notification configuration for SAML #7547⁠
* Snapping - Reload the snap data when the map has moved #7569
* Refactor - WFS: share the checks running the requests as SQL #7572⁠

### Security

* Return error if selection token is unknown or expired - #7131
* Docker image has been updated with PHP 8.3.36 to fix CVE-2026-109618 and CVE-2026-109619 in the PHP engine.
* html editor (ckeditor): strengthens the validation of uploaded images to prevent security issues caused by improper
  configuration of web servers and PHP (for example web configuration allowing foo.php.jpg to be sent to PHP, or allowing
  foo.jpg having php code into its content). #7155
* SQL filters - Use a new algorithm with a stronger validation method #7186
* sanitize HTML content before DOM insertion (XSS) #7306
* block SSRF via external WMS layer URLs in getFeatureInfo requests #7307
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
* Remove the support of ldapdao, update the support of multiauth #7549
* Update migration script after removing ldpadao #7579⁠
* Expression filters - Quote the values the same way everywhere #7580
* Attribute table, form filter - Lighter requests for the labels #7585

### Fixed

* JS: using initial config API in attribute table legacy #7144
* JS: using initial config and other main Lizmap API in switcher layers #7150
* Tooltip - Do not apply the light popup table style inside the dark map tooltip, which made the text unreadable #7163
* JS selection tool : Selected features in visible layers and close message #7164
* JS: Enhancing isExportable method in selection tool module #7169
* PHP: Use sha1 to prevent long file/dir name in cache path #7140 **Needing cache to be rebuild**
* PHP: Action parameter value not passed to lizmap_get_data if empty (or 0) #7141
* Proxy - Increase client timeout for requests sent to QGIS Server #7174
* JS Atlas: provide primary-key values in option elements #7179
* PHP: New parser for layer datasources #7067
* PHP: logout after HTTP Basic authentication #7226
* Admin page : check if QGIS is reachable #7159
* Admin page: improve fontsizing and menu look & feel #7215
* Style - Update back button in permalink & geobookmark add button #7222
* UI: Keep the map theme selector dropdown inside the legend panel #7224⁠
* Tooltip - Do not apply the popup table style inside the map tooltip #7229⁠
* PHP: GetFeatureInfo Error 500 on unkown layer #7242
* Edition - Make non editable date fields really non editable #7230
* Edition - Enlarge the checkboxes of the edition form #7231⁠
* Store and serve WebP tiles as WebP in the server tile cache #7232 fixes #7225
* UI: Keep the header font size in the search field #7234⁠
* UI: Make the overview map fill its frame #7235⁠
* PHP: request's headers has to be string - partial #7034
* Edition - Fix the font size of edition form title #7247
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
* Fix lizmapLogConfig init on docker #7328
* DXF export per layer enabled #7331
* Edition Form - Make readonly multi-select checkboxes readonly #7334
* JS: LayerTree item name selected and event not well managed #7348
* JS: selection and selection token changed event #7349
* Edition - Accept strange characters for column #5654
* Form filter: groundwork to filter each field's values by the other fields' selection #7246⁠
* Time Manager filter: Use the layer's configured attributeResolution #7057 fixes #7056
* Permalink - Display the base layer restored from the URL hash #7376
* Clicking the "i" (layer information) button of some layers throws an error #7381 fixes #7374
* Login fails with HTTP 500 because lizmapLogConfig.ini.php is missing #7388
* JS: Some modules are not initialized if at least one layer is out of scale and checked #7396 fixes #7221 and #7375
* Service - WFS FEATUREID: parenthesize the OR chain #7403
* JS: Use WMTS capabilities for external WMTS base layers #7404 fixes #7402
* Enforce control on upload files #7410
* Print: Atlas filename for QGIS projects larger than 10 MB #7419
* Edition: Geometry copy-paste #7424
* Edition: never fill upload fields with their default value #7426⁠
* Improvements of the form filter backend #7433
* PHP: bad syntax in deprecated getRepositoryProperties and getRepositoryPropertiesOptions methods #7441
* XmlTools: do not treat an empty root element as a parsing error #7442
* JS - Legacy configsloaded event listened from an external script breaks the map #7451⁠
* PHP: PHP_AUTH_PW variable can miss #7454
* JS: Correctly track the load status for Single WMS #7446
* Popup - Fix undefined featureId warnings for raster layers - #7464
* PHP: Enhance WFS GetFeature by using direct SQL when requested fields are database fields #7471
* Form filter: Only allow the confired fields in the filter parameter #7485
* Attribute table select searched / zoom to extent for layer names with special characters #7502
* Edition - Convert default expression results for boolean checkboxes #7504⁠
* Expressions - Show the errors of the text widgets and of the tooltips with Lizmap server plugin 2.16.0 #7509
* Typos in en_US dictionary and update impacted tests #7518
* UI: Oversized atlas print buttons in the popup feature toolbar #7532
* Atlas: print selected baselayer #7542
* SqlTools - Keep the digits of a bare field name in its token #7554
* Print - Reset the button and close the waiting message on error #7555⁠
* Snapping - Keep a tooltip title for the snap on drawings selector #7564
* Edition: Convert a single part multi geometry for a single geometry column #7563
* lizmap-features-table: Read the attributes when the element is connected #7571
* Selection, Attribute table and layer metadata: The export tooltips was not well managed #7574⁠
* WFS - Keep the EXP_FILTER with FEATUREID and BBOX #7582⁠

### Tests

* e2e: enhancing WFS requests by using toBeGeoJson #7132
* e2e: add method toHaveGeoJsonFeaturesLength to fixture expect response #7138
* e2e: selection tool enhancing #7160
* e2e: form filter enhancement #7211
* end2end: New tests to check WMS GetFeatureInfo requests responses #7238
* e2e: about wrong display expression in textwidget #7270
* PHP Unit: Enhancing Proxy::buildHeader for checking X-Lizmap-Override-Filter #7277
* e2e: enhancing export data - #7296
* GitHub Action: Fix cache the Playwright Browser Binaries #7354
* Upgrade environment
* GitHub Action: Update PHPUnit versions for PHP version >= 8.4 #7399
* fix WFSRequestTest - add empty sql for datatsource in testgetWhereClause #7409
* Enhancing the WMS GetLegendGraphic JSON testsby using responseExpect and adding tests for group configured as GroupAsLayer #7437
* Update Playwright to 1.63
* Update Chai to 6.3
* Update Dotenv to 18.0
* Update Mocha to 12.0
* Update Styleint to 17.16
* Update Undici to 8.11

### Backend

* Docker - Upgrade Alpine to 3.24 and Php to 8.5 #7317
* JS API: Exposes some additional OL classes/methods useful for external js interaction #7425
* Update sldreader to 2.1
* Update flatgeobuf to 4.5
* Update ol to 10.11
* Upgrade Jelix to version 1.8.29
* Upgrade jQuery to version 3.7.1

## 3.10.0-rc.3 - 2026-09-09

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[SBE](https://www.sbe-engineering.com/)**

### Fixed

* Remove unnecessary div wrapper in bottom dock template
* Remove leftover Bootstrap tab classes from dataviz dock templates
* Restore the dataviz panel title in the right-dock
* Services URL to be compatible with some external clients
* Admin page listing projects: filter by repository / UI fix + inspection file tests https://github.com/3liz/lizmap-web-client/pull/6925
* Search: resolve relative nominatim URL against the page URL https://github.com/3liz/lizmap-web-client/pull/7008
* Quote column names in DataTables search filter expressions https://github.com/3liz/lizmap-web-client/pull/7018
* Undefined property readOnly in checkboxes_htmlbootstrap widget https://github.com/3liz/lizmap-web-client/pull/7017
* CSS - Improve form UI for Bootstrap 5 https://github.com/3liz/lizmap-web-client/pull/7014
* WFS/filter selection: translate all geometry operators to PostGIS https://github.com/3liz/lizmap-web-client/pull/6994
* PHP: preload GetCapabilities as JS done https://github.com/3liz/lizmap-web-client/pull/7031
* Honor external wms toggle https://github.com/3liz/lizmap-web-client/pull/7010
* Permalink basemap https://github.com/3liz/lizmap-web-client/pull/7019
* PHP qgisVectorLayerDatasource: password may contain single quotes https://github.com/3liz/lizmap-web-client/pull/7069
* PHP: Allow empty user agent for maptoken https://github.com/3liz/lizmap-web-client/pull/7076
* PHP: add PROPFIND method to test webdav server connection https://github.com/3liz/lizmap-web-client/pull/7099
* Popup - Compact table of children features: build the columns from all the displayed features, so features having more empty fields no longer produce rows with missing cells and a DataTables `Requested unknown parameter` warning
* Edition: read the parent feature again when creating a child feature https://github.com/3liz/lizmap-web-client/pull/7098
* Panoramax: update colors to 5.2.0 ones and reduce line width
* Add max zoom level constant for Panoramax MVT tile endpoint
* Update Panoramax min-width to prevent overflow and unwanted scrollbar
* Add pnx-widget-player to pnx-photo-viewer
* Edition: save the parent foreign key of a read-only child field https://github.com/3liz/lizmap-web-client/pull/7097
* WMTS Layer without TileMatrixSetLimits https://github.com/3liz/lizmap-web-client/pull/7120
* Action: Feature ID can be a big interger
* Action: feature button can be display in single feature popup

### Security

* Harden sanitizeGFIContent (hook leak, iframe handling) https://github.com/3liz/lizmap-web-client/pull/7047
* enforce access control on datatables endpoints https://github.com/3liz/lizmap-web-client/pull/7091
* ckeditor: improve the validation of uploaded images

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
* Update Jelix version 1.8.27
* Update jCommunity
* Update rspack to 2.2.1 https://github.com/3liz/lizmap-web-client/pull/7089
* Update @playwright/test dependency to version 1.62.x
* Update OpenLayers to 10.10.0
* Update Panoramax web viewer to 5.2.0

## 3.10.0-rc.2 - 2026-07-11

### Funders

* **[Terres d'Argentan](https://terresdargentan.fr/)**
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**

### Added

* Improve FTS search: ordering, result limits and 2-column display
* FTS search: live search while typing, debounced at 100ms
* Add panoramax photo-viewer
* Actions - Add the ability to send dynamic parameters from JavaScript

### Fixed

* Popup: restore children features-table font-size
* Prevent edition from removing hash information
* Edition - Persist dynamic default-value expressions on read-only fields (e.g. `$x`, `round($length, 2)`), which were evaluated but not saved
* Attribute table - Searchbuilder: key-value description to string
* UI: Prevent tooltip added via addDock function to be persistent
* Sync edition map and view map
* Add upgrade script for short link permalink
* UI: Migration from BS2 to BS5
* Geolocation bind heading and rotate map
* GetPrint file extension based on FORMAT parameter
* Popup true highlights
* Optimize the getMedia controller
* Log key for login should not contain folder

### Tests

* Fix permalink server management test

### Backend

* Update JS dependencies: dompurify, lit-html, mocha, stylelint, undici, ol, proj4, line-split and dotenv
* Fix phpstan errors
* Add simulateClick function to simulate a click on map
* Fix PHP: Since guzzlehttp/psr7 2.11: Passing a non-uppercase HTTP method is deprecated
* Handle ol-layer and ext-group visibility change events in Treeview
* Disable xdebug by default

## 3.10.0-rc.1 - 2026-05-28

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[ETRA SpA Società benefit](https://www.etraspa.it/)** with Faunalia and @mind84
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[Conseil Départemental du Calvados](https://www.calvados.fr/)**
* **[JP Énergie Environnement](https://www.jpee.fr/)**

### Added

* UI - New Group by layer popup mode
* JS - Locate by layers loaded event
* Rely on attributeEditorRelation cardinality to display many to many relations
* Short link permalink functionality
* Edition - Support QGIS dynamic default-value expressions in edit forms, including geometry-based (`$x`, `$y`, `$area`, `$length`, `$geometry`) and field-referencing expressions (e.g. `"firstname" || ' ' || "lastname"`). Defaults are re-evaluated when the geometry is drawn/edited and when a referenced field changes, honoring QGIS's `applyOnUpdate` flag.
* UI - Auto-activate box selection when opening the selection tool
* MAP - Geolocation tracking orientation: rotate map view
* Action - add actionStarted event
* Add symbology to the permalink

### Security

* admin - sanitize file name of the uploaded image
* admin - escape html content into links on the user admin page
* lizmap - strengthen some requests processing
* media - don't disclose full path of unknown media in 404 page
* xmltools - do not load explicity entities when loading XML files

### Fixed

* Service - WFS PostGIS path SRSNAME handling and snap datum-shift error
* UI -close minidock added via JS addDock method
* Edition - digitization tab layout overflow and button alignment
* UI - Activate drag-drop popup tabs for both dock and map popup modes
* UI - Render QGIS CheckBox-widget fields as real checkboxes in popups
* UI - Consider bbox e filteredfeaturesid param in zoom to filtered feature extent
* PHP - QgisProject: Checking that getLayerById returns null
* Filter - JS request_params not yet defined for layer
* Map - WMS baselayers from QGIS layers now proxy through QGIS Server
* Popup - Place children features tables inside drag-and-drop relation placeholders
* Print - Respect cfg layout order in print panel
* GetPrint PDF with always text option
* Map - geometry type case mismatch in zoomToGeometryOrExtent function
* Action - reset ignored when called from actionResultReceived event
* Edition - copy-paste geometry

### Tests

* e2e snap edition: Enhance Snap panel functionalities

### Backend

* Docker - Upgrade Alpine to 3.22 and Php to 8.3
* Upgrade Jelix to version 1.8.24
* Upgrade jCommunity to version 1.4.5

## 3.10.0-beta.3 - 2026-04-20

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[ETRA SpA Società benefit](https://www.etraspa.it/)** with Faunalia and @mind84
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[Valabre](https://www.valabre.com/)**
* **[Municipality of Mirandela](https://www.cm-mirandela.pt/)** with @NaturalGIS and @gioman

### Added

* Attribute table - Search builder: introduce support for subconditions
* UI - Using bootstrap close button for mini-dock
* Portfolio
* UI - Double clicking on layer legend propagates the checked state on symbology checkbox
* Attribute table - Select all filtered features server side

### Fixed

* Print - Enhance download by defining a FileDownloader class with Promise
* Admin - syntax error in lizmapConfig.ini.php into the list of domains for CORS
* Attribute table - sorting order for DataTables requests with PostgreSQL layer
* Admin - invalid repository path locked update
* UI - default atlas print icon not well displayed
* Edit - Remove capture attribute for image upload, use it in accept for ImageUpload control
* Commands - sqlite migration
* JS - dispatch closed dock event when a new one is opened
* UI - search clear button not visible and not clearing highlight

### Tests

* e2e: WMS single image, fix switch baselayer
* add copy-paste geometry end-to-end tests

### Backend

* CSS - Drop outdated rules about btn-stop and btn-print-clear


## 3.10.0-beta.2 - 2026-03-25

### Funders

* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor
* **[Conseil Départemental du Gard](https://www.gard.fr/)**
* **[ETRA SpA Società benefit](https://www.etraspa.it/)** with Faunalia and @mind84
* **[Faunalia](https://www.faunalia.eu/)** with @mind84
* **[CC Bièvre Est](https://www.bievre-est.fr/)**

### Added

* Print - Atlas Print Button for Selected Features
* Print - PDF Filename from Atlas Expression
* Edition - Add geometry "copy&paste" functionality for digitizing workflow
* Tooltip - Add the capability to render layer features with QGIS Style (using SLD)
* Attribute table - Management of Value relation/Value Map fields in the new datatables Search Builder panel
* Edition - Rename uploaded attachments using field default value as filename stem
* Map - Layer opacity when "Load layers as single WMS request"
* Edition - Auto-activate snapping via snap_on_start config
* Print - Add mode to let user put a custom scale

### Tests

* e2e: PostgreSQL 18

### Backend

* Update rspack to 1.7 and remove webpack
* OpenLayers 10.8.x

## 3.10.0-beta.1 - 2026-02-11

### Funders

* **[Terre De Provence Agglomération](https://www.terredeprovence-agglo.com/)**
* **[Klein und Leber GbR](https://www.gisgeometer.de/)** with @meyerlor

### Added

* Can dislay geoloc orientation arrow
* DXF export
* Can exclude basemaps from single WMS layer option
* Multi atlas printing for selection
* Geometry "copy&paste" functionality for digitizing workflow
* JS: Add "subscribe" method to EventDispatcher class and to lizMap object
* Use background color defned in QGIS for tab in edition form

## Changed

* e2e: definitly remove cypress tests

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
* e2e: well unroute
* e2e: Modernize base_layers tests
* e2e: revival of draw import tests
* e2e: Enhancing Should select / filter / refresh with map interaction
* e2e: re-import the same file to draw on map

### API

* JS - constant MEDIA_REGEX
* JS - Defined image symbology for layer
* PHP - Enhancing getBooleanOption by using filter_var

### Backend

* Upgrade JavaScript dependancies
* QGIS Server plugins repository: using qgis-plugins.3liz.org

## 3.10.0-alpha.1 - 2025-12-30

### Funders

* **[Digi-Studio](https://digi-stud.io/)**

### Important

* PHP 8.2 minimum is required

### Added

* PHP: Implementing a Psr-3 Logger upper \jLog::log
* Preload link for CSS and JS files, and map's resources

### Changed

* Migrate datatables from client to server side
* JS: Replace proj4js by proj4rs WASM

### Removed

* PHP: drop `lizmapRepository` class, use `\Lizmap\Project\Repository` instead
* PHP: drop `lizmapProject` class, use `\Lizmap\Project\Project` instead
* PHP: drop `lizmapOGCRequest` class, use `\Lizmap\Request\OGCRequest`
* PHP: drop `lizmapProxy` class, use `\Lizmap\Request\Proxy`
* PHP: drop `qgisServer` class, useless since 3.7
* PHP: drop `qgisProject` class, useless since 3.5

### Deprecated

* PHP: deprecate `lizmapWkt` class, use `\Lizmap\App\WktTools` instead

### Backend

* Raise PHP to version 8.2
* Raise docker from Alpine 17 to 21
* Update to Bootstrap 5
* CI: copy .module.wasm files whatever their names are
