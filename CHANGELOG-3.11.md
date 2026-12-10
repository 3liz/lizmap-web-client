# Changelog Lizmap 3.11

<!--
Format from https://keepachangelog.com/en/1.0.0/
added, fixed, changed, removed, deprecated, security
with some extra keywords: backend, tests, test, translation, funders, important
-->

## Unreleased

### Funders

### Important

### Added

* Edition - Support QGIS dynamic default-value expressions in edit forms, including geometry-based (`$x`, `$y`, `$area`, `$length`, `$geometry`) and field-referencing expressions (e.g. `"firstname" || ' ' || "lastname"`). Defaults are re-evaluated when the geometry is drawn/edited and when a referenced field changes, honoring QGIS's `applyOnUpdate` flag.
* Dataviz - Each trace can have its own name, unit, aggregation, value axis, and type to combine bars and lines in the same chart
* Dataviz - Display the values of all the traces when hovering a bar or a scatter chart with several traces
* Dataviz - Reverse the value axis of a trace, for example for rain bars hanging from the top

### Changed

### Backend
