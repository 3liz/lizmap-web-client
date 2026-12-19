# Changelog Lizmap 3.11

<!--
Format from https://keepachangelog.com/en/1.0.0/
added, fixed, changed, removed, deprecated, security
with some extra keywords: backend, tests, test, translation, funders, important
-->

## Unreleased

### Funders

* **[SMAVD](https://www.smavd.org/)**

### Important

### Breaking changes

* **Panels**: they are now opened and closed by `lizMap.mainLizmap.docks`, check your **modules and JavaScript scripts**
  if they change the menu items of the panels themselves (`active` class, links without a `data-dockid` attribute)

### Added

* Edition - Support QGIS dynamic default-value expressions in edit forms, including geometry-based (`$x`, `$y`, `$area`, `$length`, `$geometry`) and field-referencing expressions (e.g. `"firstname" || ' ' || "lastname"`). Defaults are re-evaluated when the geometry is drawn/edited and when a referenced field changes, honoring QGIS's `applyOnUpdate` flag.
* Filter - Per-layer filter-removal button next to each filtered layer in the legend (#1551)
* **Panels**: choose the panel opened at startup in the left, mini, right and bottom panels, or keep them closed
* **JavaScript**: new `lizMap.mainLizmap.docks` API to open and close the panels from a script,
  and `lizMap.mainLizmap.state.docks` to know their state and listen to their events
* **Panels**: a new location in place of the map, `main`, for the panels of the modules and scripts,
  with the `startupMainDock` option
* Dataviz - Each trace can have its own name, unit, aggregation, value axis, and type to combine bars and lines in the same chart
* Dataviz - Display the values of all the traces when hovering a bar or a scatter chart with several traces
* Dataviz - Reverse the value axis of a trace, for example for rain bars hanging from the top

### Changed

* **Embedded map**: only one panel is opened at a time, and the permalink panel closes after opening the full map
* **Bottom panel**: its close button also deactivates the tool of the panel, like Panoramax
* Dataviz - Light theme by default for the panel, when the project does not choose one

### Fixed

* Filter - Switching layer in the form filter panel no longer clears the filter applied to other layers (#6772)
* Filter - The "deactivate filter" button now clears filters on all filtered layers, not only the last one (#1551)

### Tests

* e2e: form filter - test deactivate-all button and per-layer unfilter icon in legend panel (#1551)

### Backend
