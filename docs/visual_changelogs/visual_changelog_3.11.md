# Lizmap Web Client 3.11

## New features

### Dataviz: Overlaying multiple charts

New options for each trace of a dataviz chart ([#781](https://github.com/3liz/lizmap-plugin/pull/781)) provide the ability to overlay multiple charts ([#7642](https://github.com/3liz/lizmap-web-client/pull/7642))

* **Type**: in a bar or scatter chart, each trace can be drawn as bars or as a line. A chart can then mix both, for example temperatures as a line and rain as bars.
* **Name**: shown in the legend and in the hover, instead of the field name.
* **Axis**: primary (left) or secondary (right) value axis. The dialog suggests the secondary axis when the values of the trace and of the other traces differ in magnitude.
* **Reversed axis**: reverses the value axis of the trace, for example to draw rain bars hanging from the top.
* **Unit**: added to the hover, the legend and the axis title. Available for bar, scatter, pie, polar and sunburst charts.

![img_dataviz_multi_diagram](media/3.11/dataviz-multi-diagram.png)

*Funded by [SMAVD](https://www.smavd.org/) - Developed by [Michaël Douchin](https://github.com/mdouchin)*

### Panels: new location in place of the map

A new panel location, `main`, displays a panel **in place of the map**: the map is hidden while the panel is opened,
the left, right and bottom panels still work next to it. ([#7664](https://github.com/3liz/lizmap-web-client/pull/7664))

Follow-up of ([#7644](https://github.com/3liz/lizmap-web-client/pull/7644)), first step towards dashboards (dataviz displayed in place of the map, like Superset).


| Panel in place of the map | With the layers panel |
|---|---|
| <img width="1400" height="800" alt="main_dock_opened" src="media/3.11/panel-main-alone.png" style="max-width: 100%; height: auto; max-height: 800px; aspect-ratio: 1400 / 800;"/> | <img width="1400" height="800" alt="main_dock_with_left_panel" src="media/3.11/panel-main-with-left.png" style="max-width: 100%; height: auto; max-height: 800px; aspect-ratio: 1400 / 800;"/> |

*Developed by [Michaël Douchin](https://github.com/mdouchin)*

## Improvements

### Form filter: Keep other layers' filters when switching

Enabling a filter on a second layer therefore reset the first one. This is now fixed. ([#6840](https://github.com/3liz/lizmap-web-client/pull/6840))

![img_form_filter_keep](media/3.11/form-filter-keep.gif)

*Developed by [Lorenz Meyer](https://github.com/meyerlor)*

## Developers

## Breaking Changes

**Panels**: they are now opened and closed by `lizMap.mainLizmap.docks`, check your **modules and JavaScript scripts** if they change the menu items of the panels themselves (`active` class, links without a `data-dockid` attribute) ([#7644](https://github.com/3liz/lizmap-web-client/pull/7644))
