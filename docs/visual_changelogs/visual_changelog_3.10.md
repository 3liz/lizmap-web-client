# Lizmap Web Client 3.10

## New features

### Geolocation

The geolocation option comes with two new features: displaying an **arrow** showing the direction of travel ([#6167](https://github.com/3liz/lizmap-web-client/pull/6167)) and **map rotation** while tracking the position ([#6834](https://github.com/3liz/lizmap-web-client/pull/6834)).

![img_geolocation](media/3.10/geolocation.gif)

*Funded by Terre de Provence Agglomération - Developed by [René-Luc D'Hont](https://github.com/rldhont) & [Nicolas Boisteault](https://github.com/nboisteault)*

### Panoramax

New **Panoramax** viewer integrated into the map, allowing you to display the geolocated photos of a Panoramax layer directly in Lizmap ([#6904](https://github.com/3liz/lizmap-web-client/pull/6904)).

![img_panoramax](media/3.10/panoramax.gif)

*Funded by Terre de Provence Agglomération - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*

### Portfolio

New feature to run several layout templates at once ([#6634](https://github.com/3liz/lizmap-web-client/pull/6634)).

![img_portfolio_1](media/3.10/portfolio_1.gif)

*Funded by the Municipality of Mirandela - Developed by [René-Luc D'Hont](https://github.com/rldhont)*

### DXF export

Added a **DXF export** tool, configurable via the plugin ([#6247](https://github.com/3liz/lizmap-web-client/pull/6247)).

![img_dxf_export](media/3.10/dxf-export.gif)

*Developed by [meyerlor](https://github.com/meyerlor)*

## Improvements

### Admin User Interface

The **admin user interface** has been improved to be clearer ([#7677](https://github.com/3liz/lizmap-web-client/pull/7677))

![img_admin_lizmap_config](media/3.10/admin-lizmap-config.png)

![img_admin_repositories](media/3.10/admin-repositories.png)

![img_admin_users_list](media/3.10/admin-users-list.png)

![img_admin_user](media/3.10/admin-user.png)

And to be more mobile friendly.

![img_admin_mobile_users_list](media/3.10/admin-mobile-users-list.png)

![img_admin_mobile_menu](media/3.10/admin-mobile-menu.png)

*Developed by [enricogulli](https://github.com/enricogulli)*

### WMS layer

Improvements to the **Load layers as a single WMS image** mode: layers can now be excluded via the plugin ([#685](https://github.com/3liz/lizmap-plugin/pull/685)), layer opacity is better handled ([#6628](https://github.com/3liz/lizmap-web-client/pull/6628)), and base layers can be excluded ([#6351](https://github.com/3liz/lizmap-web-client/pull/6351)).

*Developed by [meyerlor](https://github.com/meyerlor)*

### Search

Search suggestions are more numerous, better ranked and more readable ([#6733](https://github.com/3liz/lizmap-web-client/pull/6733)). They appear directly while typing ([#6754](https://github.com/3liz/lizmap-web-client/pull/6754)).

![img_live_search](media/3.10/live_search.gif)

*Developed by [meyerlor](https://github.com/meyerlor)*

### Tooltip

The QGIS symbology can now be displayed in tooltips: for example, icons for a Point layer. On hover, the icon is enlarged for better visual feedback ([#5768](https://github.com/3liz/lizmap-web-client/pull/5768))

![img_tooltip_qgis_symbology](media/3.10/tooltip_qgis_symbology.gif)

*Funded by the Conseil départemental du Gard - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*

### Popup

* For popups following the drag-and-drop form design, the compact tables of child layers are now correctly placed in the chosen group or tab ([#6821](https://github.com/3liz/lizmap-web-client/pull/6821))

  <img width="50%" src="media/3.10/popup_children_lizmap_features_table.png" alt="img_popup_children_lizmap_features_table">

  *Developed by [meyerlor](https://github.com/meyerlor)*

* New mode to **group all popups by layer**, in a tabular view, with the ability to move from one popup to the next. This mode is configurable via the plugin. ([#6716](https://github.com/3liz/lizmap-web-client/pull/6716))

  ![img_popup_group_by_layer](media/3.10/popup_group_by_layer.gif)

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

### Permalink

Permalinks now use a very short code and are stored permanently in a Lizmap system table. Layer symbology is also taken into account in the permalink ([#6886](https://github.com/3liz/lizmap-web-client/pull/6886)).
The list of permalinks is visible in the administration interface ([#6765](https://github.com/3liz/lizmap-web-client/pull/6765)).

![img_shortlink_symbology](media/3.10/shortlink_symbology.gif)

*Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

### Attribute table

* **Server-side pagination**, making it possible to display the attribute table
  for large volumes of data ([#5562](https://github.com/3liz/lizmap-web-client/pull/5562))

* Added a **query tool** to create a filter on several fields,
  for example to find all features whose category is A or B and whose
  creation date is later than January 1st, 2026 ([#5562](https://github.com/3liz/lizmap-web-client/pull/5562)).
  This tool also allows creating **nested sub-conditions** via external JavaScript
  (e.g. (A OR B) AND C) ([#6662](https://github.com/3liz/lizmap-web-client/pull/6662))

  ![img_attribute_table_filter](media/3.10/attribute_table_filter.gif)

* This query tool respects **value list** and
  **value relation** configurations ([#6572](https://github.com/3liz/lizmap-web-client/pull/6572))

* Ability to **zoom to selected features**
  ([#6609](https://github.com/3liz/lizmap-web-client/pull/6609),
  improved by [#6778](https://github.com/3liz/lizmap-web-client/pull/6778))

* Ability to **select all filtered features**, including those that are not
  displayed on the current page ([#6632](https://github.com/3liz/lizmap-web-client/pull/6632))

*Funded by digi-studio, Etra & Faunalia - Developed by [Nicolas Boisteault](https://github.com/nboisteault), [René-Luc D'Hont](https://github.com/rldhont) & [Riccardo Beltrami](https://github.com/mind84)*

* Restore the quick search in all the columns, disabled for big layers not queried in PostgreSQL ([#7522]((https://github.com/3liz/lizmap-web-client/pull/7522)))

  ![attribute-table-quicke-search](media/3.10/attribute-table-quicke-search.gif)

* Configuring **export formats** ([#7149](https://github.com/3liz/lizmap-web-client/pull/7149)) and the **maximum number of exportable objects** ([#7347](https://github.com/3liz/lizmap-web-client/pull/7347)) for the attribute table data

  <img width="80%" src="media/3.10/attribute_table_config.png" alt="img_attribute_table_config">

  *Funded by le Grand Narbonne and le Conseil Départemental du Calvados*

### Editing

* Support for **default value expressions** on all fields:
  values are computed on creation and on update (respecting the
  QGIS option "Apply default value on update").
  Values are recomputed when the geometry or one of the fields used
  in the expression changes.
  E.g.: `"firstname" || ' ' || "lastname"` or `area(@geometry)`
  ([#6818](https://github.com/3liz/lizmap-web-client/pull/6818))

  <img width="80%" src="media/3.10/editing_default_value_expression.png" alt="img_editing_default_value_expression">

  *Developed by [meyerlor](https://github.com/meyerlor)*

* New option to **automatically enable snapping** when editing
  ([#6603](https://github.com/3liz/lizmap-web-client/pull/6603))
  ![img_auto_activate_snap](media/3.10/auto_activate_snap.gif)

  *Developed by [meyerlor](https://github.com/meyerlor)*

* A new tool allows you to **copy the geometry** of a visible feature and reuse it for the feature being created: click the copy button, then click the feature on the map. ([#6405](https://github.com/3liz/lizmap-web-client/pull/6405), copy/paste buttons merged in [#6613](https://github.com/3liz/lizmap-web-client/pull/6613))

  ![img_copy_paste_edition](media/3.10/copy_paste_edition.gif)

  *Developed by [meyerlor](https://github.com/meyerlor)*

* When copying a geometry, the feature picker now shows the **feature display name** defined in QGIS in addition to the layer name, so you can tell overlapping features apart

  ([#7210](https://github.com/3liz/lizmap-web-client/pull/7210))

  ![img_display_name_feature_picker](media/3.10/display_name_feature_picker.png)

  *Funded by 3Liz - Developed by [Eliott Yvetot](https://github.com/Elioooooott)*

* **Geometry copy-paste functionality** has been extended to **drawings** as well ([#7473](https://github.com/3liz/lizmap-web-client/pull/7473))

    ![img_copy_paste_drawings](media/3.10/copy_paste_drawings.gif)

    *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* The **background color** defined in QGIS for form tabs
  is now used in the Lizmap form
  ([#6342](https://github.com/3liz/lizmap-web-client/pull/6342))

  ![img_form_background_color](media/3.10/form_background_color.gif)

  *Funded by CC Parthenay-Gâtine - Developed by [Raphaël Martin](https://github.com/nworr)*

* For **attachments and images**, file names now follow the default value: the original name is replaced by the **result of the expression** ([#6602](https://github.com/3liz/lizmap-web-client/pull/6602)).

  ![img_automatic_rename_attachments](media/3.10/automatic_rename_attachments.gif)

  *Developed by [meyerlor](https://github.com/meyerlor)*

* Support for **many-to-many relations** in the form,
  relying on the cardinality defined on `attributeEditorRelation` in QGIS
  ([#6806](https://github.com/3liz/lizmap-web-client/pull/6806))

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* **Snap on drawings** during edition ([#7533](https://github.com/3liz/lizmap-web-client/pull/7533))

  ![edition_snap_drawings](media/3.10/edition_snap_drawings.gif)

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* Change the **sketch geometry style** on snapping during editing ([#7545](https://github.com/3liz/lizmap-web-client/pull/7545))
  * node/vertex -> *square* icon
  * edge -> *circle* icon
  * intersection -> *cross* icon

  ![sketch_geometry_style_snap-1](media/3.10/sketch_geometry_style_snap-1.gif)

  ![sketch_geometry_style_snap-2](media/3.10/sketch_geometry_style_snap-2.gif)

  *Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*


### Legend

**Double-clicking** a layer's checkbox checks or unchecks all its symbology classes ([#6640](https://github.com/3liz/lizmap-web-client/pull/6640)).

![img_double_click_symbology](media/3.10/double_click_symbology.gif)

*Funded by Etra - Developed by [Riccardo Beltrami](https://github.com/mind84)*

### Print

* The **print scale** can be chosen independently of the display scales:
  users can print at a custom scale.
  ([#6653](https://github.com/3liz/lizmap-web-client/pull/6653))

  ![img_custom_print_scale](media/3.10/custom_print_scale.gif)

  *Funded by CC Bièvre Est - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*

* The **exported PDF file name** for a single atlas feature now respects the configuration
  (using QGIS expressions) ([#6224](https://github.com/3liz/lizmap-web-client/pull/6224))

  *Developed by [meyerlor](https://github.com/meyerlor)*

* Ability to export a PDF **with several atlas features** at once
  by selecting features from the same layer. ([#6224](https://github.com/3liz/lizmap-web-client/pull/6224))

  <img width="100%" src="media/3.10/atlas_print_selection.gif" alt="img_atlas_print_selection">

  *Developed by [meyerlor](https://github.com/meyerlor)*

### Selection

The **rectangle selection tool** is now automatically activated when the selection panel is displayed ([#6614](https://github.com/3liz/lizmap-web-client/pull/6614))

<img width="80%" src="media/3.10/selection_auto_activated.png" alt="img_selection_auto_activated">

*Developed by [meyerlor](https://github.com/meyerlor)*

### Digitizing

* Added support for **radius constraint on Circle** drawings ([#7463](https://github.com/3liz/lizmap-web-client/pull/7463))

  ![digitizing_circle_constraint](media/3.10/digitizing_circle_constraint.gif)

  *Funded by Faunalia - Developed by [Riccardo Beltrami](https://github.com/mind84)*

* Enhancing the visualization of the constraints layer ([#7463](https://github.com/3liz/lizmap-web-client/pull/7463))

  ![digitizing_distance_constraint](media/3.10/digitizing_distance_constraint.gif)

  *Funded by Faunalia - Developed by [Riccardo Beltrami](https://github.com/mind84)*


## Developers

### Actions

Ability to send **dynamic parameters from JavaScript** when triggering an action ([#6917](https://github.com/3liz/lizmap-web-client/pull/6917))

*Funded by 3Liz - Developed by [Eliott Yvetot](https://github.com/Elioooooott)*

### JavaScript

Reprojection: use of the **proj4rs** library, a proj4js equivalent written in **Rust**: https://github.com/3liz/proj4rs ([#5799](https://github.com/3liz/lizmap-web-client/pull/5799))

*Funded by 3Liz - Developed by [René-Luc D'Hont](https://github.com/rldhont)*

### Interface

Migration to **Bootstrap 5** ([#4455](https://github.com/3liz/lizmap-web-client/pull/4455), completed by [#6924](https://github.com/3liz/lizmap-web-client/pull/6924) and many
  fixes throughout the 3.10 cycle)

*Funded by 3Liz - Developed by [Nicolas Boisteault](https://github.com/nboisteault)*


## Breaking Changes

Following a change in the tile cache storage format, a cache pre-generated with a version prior to 3.10 is no longer used after the upgrade. The cache must be seeded again (the old orphaned cache can be deleted) ([#7183](https://github.com/3liz/lizmap-web-client/issues/7183)).

## Migrating your scripts and popups

Lizmap 3.10 changes the JavaScript startup sequence, some public JavaScript APIs, and the HTML of the interface
with the migration to **Bootstrap 5**. If you use **external JavaScript scripts** (`media/js/` folder) or **custom HTML**
in popups, read the [migration guide from 3.9 to 3.10](migration_3.10.md): it lists what to change
(events, API, classes, HTML elements and selectors) and gives a script template compatible with 3.10.
