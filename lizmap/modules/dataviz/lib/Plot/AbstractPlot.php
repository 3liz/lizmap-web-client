<?php

/**
 * Base class of the dataviz plots.
 *
 * @author    3liz
 * @copyright 2017-2026 3liz
 *
 * @see      https://3liz.com
 *
 * @license    Mozilla Public License
 */

namespace LizmapDataviz\Plot;

use Lizmap\Project\Project;
use Lizmap\Request\WFSAggregateRequest;
use LizmapDataviz\Aggregation\AggregateFunction;
use LizmapDataviz\Aggregation\GroupIndex;
use LizmapDataviz\Aggregation\TraceAggregator;
use LizmapDataviz\Json\JsonColumn;
use LizmapDataviz\Json\JsonRows;
use LizmapDataviz\Json\JsonStreamWriter;

/**
 * Build the Plotly data and layout of a plot from the layer features.
 *
 * The plot types only define their trace template and their specific
 * behaviours with the constants and methods below.
 *
 * The features are read one by one: the plot never keeps them in memory.
 * Depending on its aggregation, a trace contains either one value per
 * feature (raw trace) or one value per distinct X value (aggregated trace).
 * Each trace has its own aggregation: a plot can contain both kinds of traces.
 *
 * Each trace can also have its own type, among the types which can be combined
 * with the plot type, for example a line (scatter) in a bar plot.
 */
abstract class AbstractPlot
{
    /** The values are never aggregated: the plot displays a distribution */
    protected const AGGREGATION_NEVER = 'never';

    /** The values are aggregated if an aggregation is configured */
    protected const AGGREGATION_OPTIONAL = 'optional';

    /** The values are always aggregated, with a sum by default */
    protected const AGGREGATION_ALWAYS = 'always';

    /** No feature colors */
    protected const FEATURE_COLORS_NONE = null;

    /** The feature colors are set in trace.marker.color */
    protected const FEATURE_COLORS_MARKER_COLOR = 'color';

    /** The feature colors are set in trace.marker.colors */
    protected const FEATURE_COLORS_MARKER_COLORS = 'colors';

    /**
     * The functions of the database aggregation, for each aggregate function.
     */
    private const DATABASE_FUNCTIONS = array(
        AggregateFunction::SUM => WFSAggregateRequest::SUM,
        AggregateFunction::COUNT => WFSAggregateRequest::COUNT,
        AggregateFunction::AVG => WFSAggregateRequest::AVG,
        AggregateFunction::MIN => WFSAggregateRequest::MIN,
        AggregateFunction::MAX => WFSAggregateRequest::MAX,
        AggregateFunction::FIRST => WFSAggregateRequest::FIRST,
        AggregateFunction::LAST => WFSAggregateRequest::LAST,
        AggregateFunction::STDDEV => WFSAggregateRequest::STDDEV,
        AggregateFunction::MEDIAN => WFSAggregateRequest::MEDIAN,
    );

    /** @var string The plot type */
    public const TYPE = '';

    /**
     * @var list<string> The other trace types which can be combined in a plot of this type.
     *                   Their plot class must implement getCombinedTraceTemplate().
     */
    protected const COMBINABLE_TRACE_TYPES = array();

    /** @var string When the values are aggregated */
    protected const AGGREGATION_MODE = self::AGGREGATION_OPTIONAL;

    /** @var null|string How the feature colors are given to Plotly */
    protected const FEATURE_COLORS = self::FEATURE_COLORS_NONE;

    /** @var bool The X field is mandatory */
    protected const X_MANDATORY = true;

    /** @var bool The Y field is mandatory */
    protected const Y_MANDATORY = true;

    /**
     * @var bool The features of a plot without aggregation are sorted by X, for example to draw
     *           lines. The aggregated values are always sorted by group (X value), ascending.
     */
    protected const SORT_BY_X = false;

    /** @var bool The traces can be displayed on a secondary value axis */
    protected const SECONDARY_AXIS = false;

    /**
     * @var bool The plot type displays the unit of the values. Not the histograms,
     *           which display numbers of features, nor the box and HTML plots.
     */
    protected const UNIT = false;

    /**
     * @var float The width of the stacked bars of each value axis, relative to the
     *            step between two categories, when bars are stacked on both axes
     */
    private const STACKED_BARS_WIDTH = 0.4;

    /** @var int The step between two dates, in milliseconds, when it can not be computed: one day */
    private const DEFAULT_DATE_STEP = 86400000;

    /**
     * @var bool The legend displays the trace names. Otherwise, for example for a pie,
     *           it displays the categories, and the unit is not added to the trace name.
     */
    protected const LEGEND_TRACE_NAMES = true;

    /** @var string Trace property containing the X values */
    protected const X_PROPERTY = 'x';

    /** @var string Trace property containing the Y values */
    protected const Y_PROPERTY = 'y';

    /** @var null|string Trace property containing the Z values */
    protected const Z_PROPERTY = null;

    protected Project $project;

    protected string $layerId;

    protected string $title;

    /** @var list<string> */
    protected array $xFields = array();

    /** @var list<string> */
    protected array $yFields = array();

    /** @var array<int, null|string> Z field of each trace */
    protected array $zFields = array();

    /** @var array<int, null|string> Color of each trace */
    protected array $colors = array();

    /** @var array<int, null|string> Field containing the feature color, for each trace */
    protected array $colorFields = array();

    /** @var array<int, null|string> Aggregate function of each trace, null if its values are not aggregated */
    protected array $aggregations = array();

    /** @var array<int, string> Type of each trace: the plot type, or a type combinable with it */
    protected array $traceTypes = array();

    /** @var array<int, null|string> Name of each trace, null to use the Y field alias */
    protected array $traceNames = array();

    /** @var array<int, null|string> Unit of the values of each trace, null if none */
    protected array $traceUnits = array();

    /** @var array<int, bool> True for the traces displayed on the secondary value axis */
    protected array $secondaryAxis = array();

    /** @var array<int, bool> True for the traces asking for a reversed value axis */
    protected array $reversedAxis = array();

    /** @var bool Display the legend */
    protected bool $displayLegend;

    /** @var bool Stack the bars of the traces */
    protected bool $stacked;

    /** @var bool Display horizontal bars */
    protected bool $horizontal;

    /** @var string The dataviz theme: dark or light */
    protected string $theme;

    /** @var array The Plotly layout */
    protected array $layout;

    /** @var array The Plotly traces, the long lists of values are JsonColumn */
    protected array $data = array();

    /** @var null|array<string, string> Cache of the layer field aliases */
    private ?array $aliases = null;

    /**
     * @var bool True if features expected sorted by group were not sorted: they
     *           are then aggregated by value, without relying on the order
     */
    private bool $unsortedFeatures = false;

    /**
     * Create the plot from its configuration.
     *
     * No data is fetched: call fetchData() or buildTraces() to build the traces.
     *
     * @param Project $project    the Lizmap project, the ACL must have been checked
     * @param array   $plotConfig the plot configuration, see Project::parseDatavizPlotConfig()
     */
    public function __construct(Project $project, array $plotConfig)
    {
        $this->project = $project;

        // Only the dark theme changes the plots: the text colors, and the colors of the hover box
        $this->theme = $project->getOption('theme') === 'dark' ? 'dark' : 'light';
        $this->parsePlotConfig($plotConfig);

        // Build the layout for the plot type
        $this->layout = $this->getLayoutTemplate();

        // Optional layout additional options (legacy code)
        if (!empty($plotConfig['plot']['layout_config']) && is_array($plotConfig['plot']['layout_config'])) {
            $this->layout = array_merge($this->layout, $plotConfig['plot']['layout_config']);
        }
    }

    /**
     * Get the plot type.
     *
     * @return string the plot type, for example "bar" or "pie"
     */
    public function getType(): string
    {
        return static::TYPE;
    }

    /**
     * Get the plot title.
     *
     * @return string the plot title
     */
    public function getTitle(): string
    {
        return $this->title;
    }

    /**
     * Get the identifier of the layer containing the data.
     *
     * @return string the QGIS layer identifier
     */
    public function getLayerId(): string
    {
        return $this->layerId;
    }

    /**
     * Get the Plotly traces with all their values.
     *
     * All the values are loaded in memory: for a large number of features,
     * prefer writeJson() which uses less memory.
     *
     * @return array the Plotly traces
     */
    public function getData(): array
    {
        // Encode then decode the traces, to replace the columns by arrays
        return json_decode(JsonStreamWriter::encode($this->data), true);
    }

    /**
     * Get the Plotly traces, in which the long lists of values are JsonColumn.
     *
     * The traces can be written with JsonStreamWriter.
     *
     * @return array the Plotly traces
     */
    public function getTraces(): array
    {
        return $this->data;
    }

    /**
     * Write the plot as JSON: title, data (traces) and layout.
     *
     * The values are copied from their temporary streams.
     *
     * @param resource $output     the output stream
     * @param array    $properties additional properties of the JSON object
     */
    public function writeJson($output, array $properties = array()): void
    {
        // The JSON object of the plot, with the additional properties
        $plot = array_merge(
            array(
                'title' => $this->getTitle(),
                'data' => $this->getTraces(),
                'layout' => $this->getLayout(),
            ),
            $properties
        );
        JsonStreamWriter::write($plot, $output);
    }

    /**
     * Get the Plotly layout.
     *
     * @return array the Plotly layout
     */
    public function getLayout(): array
    {
        return $this->layout;
    }

    /**
     * Get the aggregate function of each trace.
     *
     * @return array<int, null|string> the aggregate function of each trace, null if its values are not aggregated
     */
    public function getAggregations(): array
    {
        return $this->aggregations;
    }

    /**
     * Get the type of each trace.
     *
     * @return array<int, string> the type of each trace: the plot type, or a type combinable with it
     */
    public function getTraceTypes(): array
    {
        return $this->traceTypes;
    }

    /**
     * Tell if the values of at least one trace are aggregated by distinct X values.
     *
     * @return bool true if the values of a trace are aggregated
     */
    public function isAggregated(): bool
    {
        return count(array_filter($this->aggregations, fn (?string $function): bool => $function !== null)) > 0;
    }

    /**
     * Tell if the features of the raw traces of this plot type must be sorted by X,
     * for example to draw lines.
     *
     * @return bool true if the features must be sorted by X
     */
    public static function isSortedByX(): bool
    {
        return static::SORT_BY_X;
    }

    /**
     * Get the template of a trace of this type, combined in a plot of another type.
     *
     * Only the plot types listed in the COMBINABLE_TRACE_TYPES of another
     * plot type implement it.
     *
     * @param bool $horizontal the plot displays horizontal bars: the categories are on the Y axis
     *
     * @return array the Plotly trace properties, with empty data
     */
    public static function getCombinedTraceTemplate(bool $horizontal): array
    {
        throw new \LogicException('The '.static::TYPE.' traces can not be combined with another plot type');
    }

    /**
     * Fetch the layer data and build the plot traces.
     *
     * For aggregated plots, the values are aggregated by the database when
     * possible (PostgreSQL layers). Otherwise, or if the database aggregation
     * fails, all the features are requested with WFS and aggregated in PHP.
     *
     * @param string $expFilter a QGIS expression to filter the features
     *
     * @return bool false if the data cannot be fetched
     */
    public function fetchData(string $expFilter = ''): bool
    {
        // Do not request the data if the configuration is not valid
        if (!$this->hasMandatoryFields()) {
            return false;
        }

        // The aggregated traces and the raw traces are built separately,
        // each kind from its own request
        $reader = new WfsFeatureReader($this->project, $this->layerId);
        $traces = array();
        foreach ($this->getTraceKinds() as list($aggregated, $indexes)) {
            // Aggregate the values directly in the database when possible:
            // only the aggregated values are transferred
            if ($aggregated) {
                $kindTraces = $this->aggregateInDatabase($expFilter, $indexes);
                if ($kindTraces !== null) {
                    $traces += $kindTraces;

                    continue;
                }
            }

            // Otherwise, get all the features with WFS. Request only the fields used by the plot.
            // For the aggregation, the features are sorted by group, so the groups are ascending
            // and aggregated one after the other. Without aggregation, they are sorted by X if needed.
            $sortBy = array();
            if ($aggregated) {
                $sortBy = $this->getGroupFields();
            } elseif ($this->isRawSortedByX()) {
                $sortBy = $this->xFields;
            }
            $readFeatures = fn (): ?iterable => $reader->read($this->getPropertyNames(), $expFilter, $sortBy);
            $features = $readFeatures();
            if ($features === null) {
                return false;
            }
            $kindTraces = $this->buildTracesOfKind($features, $aggregated, $indexes);

            // The features were not sorted by group, for example if the server can not
            // sort by this field: read them again, to aggregate them by value
            if ($kindTraces === null && $aggregated && $this->unsortedFeatures) {
                $this->logDebug('the features are not sorted by group, they are aggregated by value');
                $features = $readFeatures();
                if ($features === null) {
                    return false;
                }
                $kindTraces = $this->buildTracesOfKind($features, $aggregated, $indexes);
            }
            if ($kindTraces === null) {
                return false;
            }
            $traces += $kindTraces;
        }
        $this->data = $this->finalizeTraces($traces);

        return true;
    }

    /**
     * Build the plot traces from the given features.
     *
     * The features are read only once, so they can be given by a generator,
     * unless the plot contains both aggregated and raw traces: the features
     * are then read twice, and the ones given by a generator are kept in memory.
     * For an aggregated trace, the features should be sorted by group (X value),
     * as requested by fetchData(): the aggregation is done group by group.
     * If they are not, an array of features is aggregated again by value; for a
     * generator, false is returned and the features must be given again.
     *
     * @param iterable $features GeoJSON features (objects)
     *
     * @return bool false if the features are not valid, or not sorted by group
     */
    public function buildTraces(iterable $features): bool
    {
        if (!$this->hasMandatoryFields()) {
            return false;
        }

        // Both aggregated and raw traces: the features are read twice
        $kinds = $this->getTraceKinds();
        if (count($kinds) > 1 && !is_array($features)) {
            $features = iterator_to_array($features, false);
        }

        // Aggregated values by X, and/or one value per feature
        $traces = array();
        foreach ($kinds as list($aggregated, $indexes)) {
            $kindTraces = $this->buildTracesOfKind($features, $aggregated, $indexes);
            if ($kindTraces === null) {
                return false;
            }
            $traces += $kindTraces;
        }
        $this->data = $this->finalizeTraces($traces);

        return true;
    }

    /**
     * Get the trace template of the plot type.
     *
     * @return array the Plotly trace properties, with empty data
     */
    abstract protected function getTraceTemplate(): array;

    /**
     * Customize the layout for the plot type.
     *
     * By default, the axis titles are the aliases of the X and Y fields,
     * when there is only one field for the axis.
     *
     * @param array $layout the default layout
     *
     * @return array the layout of the plot type
     */
    protected function customizeLayout(array $layout): array
    {
        // Use the field aliases as axis titles
        if (count($this->xFields) == 1) {
            $layout['xaxis']['title'] = $this->getFieldAlias($this->xFields[0]);
        }
        if (count($this->yFields) == 1) {
            $layout['yaxis']['title'] = $this->getFieldAlias($this->yFields[0]);
        }

        return $layout;
    }

    /**
     * Get the group of a feature for the aggregation.
     *
     * By default, the features are grouped by X value.
     *
     * @param object $properties the feature properties
     * @param mixed  $x          the feature X value, not null
     *
     * @return mixed the group value, a scalar or an array
     */
    protected function getGroup(object $properties, mixed $x): mixed
    {
        return $x;
    }

    /**
     * Get the fields grouping the features in the database aggregation.
     *
     * They must give the same groups as getGroup().
     *
     * @return list<string> the group fields, the X field by default
     */
    protected function getGroupFields(): array
    {
        return array($this->xFields[0]);
    }

    /**
     * Get the group from the values of the group fields returned by the database.
     *
     * @param list<mixed> $values the values of the fields given by getGroupFields()
     *
     * @return mixed the group value, as returned by getGroup()
     */
    protected function getGroupFromValues(array $values): mixed
    {
        return $values[0];
    }

    /**
     * Set the aggregated values in the trace.
     *
     * By default, the groups are the categories and the aggregated values
     * are the values of the trace.
     *
     * The groups and the values are usually JsonColumn, never loaded in
     * memory: a plot type processing them must read them with foreach. The
     * groups given by several fields (sunburst) are JsonRows.
     *
     * @param array                           $trace  the trace
     * @param JsonColumn|JsonRows|list<mixed> $groups the groups, sorted
     * @param JsonColumn|list<mixed>          $values the aggregated value of each group
     * @param null|array|JsonColumn           $colors the color of each group
     *
     * @return null|array|JsonColumn the colors of the trace values
     */
    protected function setAggregatedValues(array &$trace, array|JsonColumn|JsonRows $groups, array|JsonColumn $values, null|array|JsonColumn $colors): null|array|JsonColumn
    {
        list($categoryProperty, $valueProperty) = $this->getAxisProperties($trace);
        $trace[$categoryProperty] = $groups;
        $trace[$valueProperty] = $values;

        return $colors;
    }

    /**
     * Tell if the plot displays horizontal bars: the categories are then on the Y axis.
     *
     * @return bool true for a horizontal plot, false by default
     */
    protected function isHorizontal(): bool
    {
        return false;
    }

    /**
     * Get the field alias, or the field name if it has no alias.
     *
     * @param string $field the field name
     *
     * @return string the field alias or name
     */
    protected function getFieldAlias(string $field): string
    {
        // Get the aliases of the layer fields only once
        if ($this->aliases === null) {
            /** @var null|\qgisVectorLayer $layer */
            $layer = $this->project->getLayer($this->layerId);
            $this->aliases = $layer ? $layer->getAliasFields() : array();
        }

        return !empty($this->aliases[$field]) ? $this->aliases[$field] : $field;
    }

    /**
     * Read the plot configuration.
     *
     * @param array $plotConfig the plot configuration
     */
    private function parsePlotConfig(array $plotConfig): void
    {
        $this->layerId = (string) $plotConfig['layer_id'];
        $this->title = (string) ($plotConfig['title'] ?? '');
        $plot = $plotConfig['plot'];

        // Aggregation of the plot: sum by default when the property is missing (legacy)
        $plotAggregation = array_key_exists('aggregation', $plot) ? $plot['aggregation'] : AggregateFunction::SUM;

        // Since Lizmap 3.4, a traces property contains all Y/color/Z
        // Colors, color fields and Z fields are indexed like the Y fields
        $traceAggregations = array();
        $traceTypes = array();
        $traceAxes = array();
        if (array_key_exists('traces', $plot)) {
            if (!empty($plot['x_field'])) {
                $this->xFields[] = $plot['x_field'];
            }
            foreach ($plot['traces'] as $trace) {
                $trace = (object) $trace;
                $this->yFields[] = $trace->y_field;
                $this->colors[] = self::emptyToNull($trace->color ?? null);
                $this->colorFields[] = self::emptyToNull($trace->colorfield ?? null);
                $this->zFields[] = self::emptyToNull($trace->z_field ?? null);
                // Since Lizmap 3.11, each trace can have its own aggregation, type, name,
                // unit and value axis
                $traceAggregations[] = self::emptyToNull($trace->trace_aggregation ?? null);
                $traceTypes[] = self::emptyToNull($trace->trace_type ?? null);
                $this->traceNames[] = self::emptyToNull(trim((string) ($trace->trace_name ?? '')));
                // The unit is ignored by the plot types which do not display it
                $this->traceUnits[] = static::UNIT ? self::emptyToNull(trim((string) ($trace->trace_unit ?? ''))) : null;
                $traceAxes[] = ($trace->trace_axis ?? '') === 'secondary';
                $this->reversedAxis[] = in_array($trace->trace_axis_reversed ?? false, array(true, 'true', 'True', 1, '1'), true);
            }
        } else {
            // LEGACY CODE:  LIZMAP < 3.4
            // Comma separated fields, and at most two colors
            $this->xFields = self::splitFields($plot['x_field'] ?? '');
            $yFields = $plot['y_field'] ?? '';
            if (array_key_exists('y2_field', $plot)) {
                $yFields .= ','.$plot['y2_field'];
            }
            $this->yFields = self::splitFields($yFields);
            $this->zFields = self::splitFields($plot['z_field'] ?? '');
            $this->colors = array(
                self::emptyToNull($plot['color'] ?? null),
                self::emptyToNull($plot['color2'] ?? null),
            );
            $this->colorFields = array(
                self::emptyToNull($plot['colorfield'] ?? null),
                self::emptyToNull($plot['colorfield2'] ?? null),
            );
        }

        // The aggregation of each trace, the plot aggregation if the trace has none.
        // The type of each trace, the plot type if the trace type can not be combined with it.
        foreach ($this->yFields as $i => $yField) {
            $this->aggregations[$i] = $this->resolveAggregation($traceAggregations[$i] ?? $plotAggregation);
            $traceType = $traceTypes[$i] ?? null;
            $this->traceTypes[$i] = in_array($traceType, static::COMBINABLE_TRACE_TYPES, true) ? $traceType : static::TYPE;
            $this->secondaryAxis[$i] = static::SECONDARY_AXIS && ($traceAxes[$i] ?? false);
        }

        // Without trace on the primary axis, all the traces are on the primary axis
        if (!in_array(false, $this->secondaryAxis, true)) {
            $this->secondaryAxis = array_map(fn (bool $secondary): bool => false, $this->secondaryAxis);
        }

        // Display options
        $this->displayLegend = (bool) ($plot['display_legend'] ?? true);
        $this->stacked = (bool) ($plot['stacked'] ?? false);
        $this->horizontal = (bool) ($plot['horizontal'] ?? false);
    }

    /**
     * Get the aggregate function to use for this plot type.
     *
     * @param mixed $aggregation the aggregation from the plot config
     *
     * @return null|string the aggregate function, null if values must not be aggregated
     */
    private function resolveAggregation(mixed $aggregation): ?string
    {
        // The plot type displays a distribution of the raw values
        if (static::AGGREGATION_MODE === self::AGGREGATION_NEVER) {
            return null;
        }

        // The plot type can not display the raw values: sum by default
        $function = AggregateFunction::normalize($aggregation);
        if ($function === null && static::AGGREGATION_MODE === self::AGGREGATION_ALWAYS) {
            $function = AggregateFunction::SUM;
        }

        return $function;
    }

    /**
     * Get the layout of the plot.
     *
     * @return array the Plotly layout
     */
    private function getLayoutTemplate(): array
    {
        // Default layout, shared by all the plot types
        $layout = array(
            'showlegend' => $this->displayLegend,
            'legend' => array(
                'orientation' => 'h',
                'x' => '-0.1',
                'y' => '1.15',
            ),
            'autosize' => true,
            'plot_bgcolor' => 'rgba(0,0,0,0)',
            'paper_bgcolor' => 'rgba(0,0,0,0)',
            'margin' => array(
                't' => 10,
                'b' => 30,
                'l' => 30,
                'r' => 30,
                'pad' => 1,
            ),
            'xaxis' => array(
                'tickfont' => array(
                    'size' => 10,
                ),
                'automargin' => true,
            ),
            'yaxis' => array(
                'tickfont' => array(
                    'size' => 10,
                ),
                'automargin' => true,
            ),
        );

        $layout = $this->customizeLayout($layout);

        // The values of all the traces are displayed together when hovering a category,
        // even the values of a trace hidden by another one, for example a line under a bar
        if ($this->hasUnifiedHover()) {
            $layout['hovermode'] = $this->isHorizontal() ? 'y unified' : 'x unified';
            // The trace names, with their unit, are not truncated
            $layout['hoverlabel']['namelength'] = -1;
            // The box would be transparent, as the plot background: its colors follow the theme
            $dark = $this->theme === 'dark';
            $layout['hoverlabel']['bgcolor'] = $dark ? 'rgb(74, 74, 74)' : 'white';
            $layout['hoverlabel']['bordercolor'] = $dark ? 'rgb(140, 140, 140)' : 'rgb(200, 200, 200)';
            $layout['hoverlabel']['font'] = array('color' => $dark ? 'white' : 'rgb(51, 51, 51)');
        }

        // The axes of the values, when a secondary axis is used
        if (in_array(true, $this->secondaryAxis, true)) {
            $layout = $this->addSecondaryAxis($layout);
        }

        // The reversed value axes: an axis is reversed if one of its traces asks for it
        if (static::SECONDARY_AXIS) {
            $primary = $this->isHorizontal() ? 'xaxis' : 'yaxis';
            foreach ($this->reversedAxis as $i => $reversed) {
                if ($reversed) {
                    $axis = ($this->secondaryAxis[$i] ?? false) ? $primary.'2' : $primary;
                    $layout[$axis]['autorange'] = 'reversed';
                }
            }
        }

        return $layout;
    }

    /**
     * Add the secondary value axis to the layout, and the titles of the value axes.
     *
     * The secondary axis is on the right, or on the top for horizontal bars,
     * over the primary axis. The title of each axis contains the names of its
     * traces, and their unit if they have the same one. It has the color of
     * its trace, with the ticks, when the axis has only one trace with a color.
     *
     * @param array $layout the layout
     *
     * @return array the layout with the secondary axis
     */
    private function addSecondaryAxis(array $layout): array
    {
        $horizontal = $this->isHorizontal();
        $primary = $horizontal ? 'xaxis' : 'yaxis';
        $secondary = $primary.'2';

        // The secondary axis over the primary one, without its own grid
        $layout[$secondary] = array(
            'overlaying' => $horizontal ? 'x' : 'y',
            'side' => $horizontal ? 'top' : 'right',
            'showgrid' => false,
            'tickfont' => array(
                'size' => 10,
            ),
            'automargin' => true,
        );

        // The legend, above the plot area, would be over the secondary axis at the top:
        // it is placed at the top of the plot container, the margin is expanded by Plotly
        if ($horizontal) {
            $layout['legend']['yref'] = 'container';
            $layout['legend']['y'] = 1;
            $layout['legend']['yanchor'] = 'top';
        }

        // The title and the color of each axis, from its traces
        foreach (array($primary => false, $secondary => true) as $axis => $isSecondary) {
            $indexes = array_keys(array_filter($this->secondaryAxis, fn (bool $value): bool => $value === $isSecondary));

            // The names of the traces, and their unit if they have the same one
            $names = array_map(fn (int $i): string => $this->getTraceName($i), $indexes);
            $title = implode(', ', $names);
            $units = array_unique(array_map(fn (int $i): ?string => $this->traceUnits[$i] ?? null, $indexes));
            if (count($units) == 1 && $units[array_key_first($units)] !== null) {
                $title .= ' ('.$units[array_key_first($units)].')';
            }
            $layout[$axis]['title'] = array('text' => $title);

            // The color of the only trace of the axis
            $color = count($indexes) == 1 ? ($this->colors[$indexes[0]] ?? null) : null;
            if ($color !== null) {
                $layout[$axis]['title']['font'] = array('color' => $color);
                $layout[$axis]['tickfont']['color'] = $color;
            }
        }

        return $layout;
    }

    /**
     * Tell if the values of all the traces are displayed together when hovering a category.
     *
     * It is used by the plot types with cartesian axes which can combine
     * several trace types, when the plot has several traces.
     *
     * @return bool true if the hover displays the values of all the traces
     */
    private function hasUnifiedHover(): bool
    {
        return static::SECONDARY_AXIS && count($this->yFields) > 1;
    }

    /**
     * Get the name of a trace, without its unit.
     *
     * @param int $index the trace index in the configuration
     *
     * @return string the configured name, or the alias of the Y field, or its name
     */
    private function getTraceName(int $index): string
    {
        return $this->traceNames[$index] ?? $this->getFieldAlias($this->yFields[$index]);
    }

    /**
     * Tell if bars are displayed on both the primary and the secondary axes.
     *
     * @return bool true if there are bar traces on both axes
     */
    private function hasBarsOnBothAxes(): bool
    {
        $axes = array();
        foreach ($this->traceTypes as $i => $traceType) {
            if ($traceType === BarPlot::TYPE) {
                $axes[(int) ($this->secondaryAxis[$i] ?? false)] = true;
            }
        }

        return count($axes) == 2;
    }

    /**
     * Add the unit of the values in the hover template of the trace.
     *
     * The unit is added after the value in the template of the plot type,
     * or in a template displaying the category and the value.
     *
     * @param array  $trace the trace
     * @param string $unit  the unit of the values
     */
    private function addUnitToHoverTemplate(array &$trace, string $unit): void
    {
        // The unit is text, not HTML
        $unit = htmlspecialchars($unit, ENT_QUOTES);

        // After the value in the template of the plot type, for example pie
        $template = $trace['hovertemplate'] ?? null;
        if (is_string($template) && preg_match('/%\{value[^}]*\}/', $template)) {
            $trace['hovertemplate'] = preg_replace('/(%\{value[^}]*\})/', '$1 '.$unit, $template, 1);

            return;
        }

        // When the values of all the traces are displayed together, each value
        // follows the trace name, which contains the unit: the default hover is kept
        if ($this->hasUnifiedHover()) {
            return;
        }

        // Otherwise, the category and the value with its unit
        list($categoryProperty, $valueProperty) = $this->getAxisProperties($trace);
        $trace['hovertemplate'] = '%{'.$categoryProperty.'}<br>%{'.$valueProperty.'} '.$unit;
    }

    /**
     * Check that the configuration contains the fields needed by the plot type.
     *
     * @return bool true if the mandatory fields are configured
     */
    private function hasMandatoryFields(): bool
    {
        if (static::X_MANDATORY && !$this->xFields) {
            return false;
        }
        if (static::Y_MANDATORY && !$this->yFields) {
            return false;
        }
        // The aggregation is made by distinct X values
        if ($this->isAggregated() && !$this->xFields) {
            return false;
        }

        return true;
    }

    /**
     * Get the fields to request: the fields used by the plot.
     *
     * @return list<string> the fields to request, without duplicates
     */
    private function getPropertyNames(): array
    {
        $propertyNames = array_merge($this->xFields, $this->yFields, $this->colorFields);
        if (static::Z_PROPERTY !== null) {
            $propertyNames = array_merge($propertyNames, $this->zFields);
        }

        return array_values(array_unique(array_filter($propertyNames)));
    }

    /**
     * Check that the given feature contains the fields used by the plot.
     *
     * Only the first feature is checked.
     *
     * @param mixed $feature the GeoJSON feature
     *
     * @return bool true if the feature has properties containing the X and Y fields
     */
    private function isValidFeature(mixed $feature): bool
    {
        // A feature with properties
        if (!is_object($feature)
            || !property_exists($feature, 'properties')
            || !is_object($feature->properties)
        ) {
            return false;
        }
        // containing the X and Y fields (null values are allowed)
        foreach (array_merge($this->xFields, $this->yFields) as $field) {
            if (!property_exists($feature->properties, $field)) {
                return false;
            }
        }

        return true;
    }

    /**
     * Get the indexes of the aggregated traces and of the raw traces.
     *
     * @return list<array{0: bool, 1: list<int>}> for each kind of traces having at least one
     *                                            trace: true if they are aggregated, and their indexes
     */
    private function getTraceKinds(): array
    {
        $aggregated = array();
        $raw = array();
        foreach ($this->yFields as $i => $yField) {
            if (($this->aggregations[$i] ?? null) !== null) {
                $aggregated[] = $i;
            } else {
                $raw[] = $i;
            }
        }

        // Only the kinds having traces
        $kinds = array();
        if ($aggregated) {
            $kinds[] = array(true, $aggregated);
        }
        if ($raw) {
            $kinds[] = array(false, $raw);
        }

        return $kinds;
    }

    /**
     * Tell if the features of the raw traces must be sorted by X.
     *
     * They are sorted if the type of at least one trace of the plot needs it, even
     * an aggregated trace: Plotly orders the categories as they come in the first
     * traces, so raw bars not sorted by X would make an aggregated line zigzag. They
     * are also sorted for stacked bars on both axes, see getCategoryStep().
     *
     * @return bool true if the type of at least one trace needs features sorted by X
     */
    protected function isRawSortedByX(): bool
    {
        // The step between two categories is computed without keeping them in memory
        if ($this->hasStackedBarsOnBothAxes()) {
            return true;
        }
        foreach (array_keys($this->yFields) as $i) {
            $traceType = $this->traceTypes[$i] ?? static::TYPE;
            $sorted = $traceType === static::TYPE ? static::SORT_BY_X : PlotFactory::TYPES[$traceType]::isSortedByX();
            if ($sorted) {
                return true;
            }
        }

        return false;
    }

    /**
     * Build the aggregated traces or the raw traces from the given features.
     *
     * @param iterable  $features   the GeoJSON features
     * @param bool      $aggregated true to build the aggregated traces, false for the raw traces
     * @param list<int> $indexes    the indexes of the traces to build
     *
     * @return null|array<int, array> the traces by index, null if the features are not valid,
     *                                or not sorted by group
     */
    private function buildTracesOfKind(iterable $features, bool $aggregated, array $indexes): ?array
    {
        try {
            if (!$aggregated) {
                return $this->buildRawTraces($features, $indexes);
            }

            // Features not sorted by group: an array can be read again, to
            // aggregate the features by value
            $traces = $this->buildAggregatedTraces($features, $indexes);
            if ($traces === null && $this->unsortedFeatures && is_array($features)) {
                $traces = $this->buildAggregatedTraces($features, $indexes);
            }

            return $traces;
        } catch (\JsonException $e) {
            // Invalid or truncated GeoJSON
            return null;
        }
    }

    /**
     * Finalize the traces built by kind: place the stacked bars, then order the traces.
     *
     * @param array<int, array> $traces the traces by index
     *
     * @return list<array> the traces, in the order of their index
     */
    private function finalizeTraces(array $traces): array
    {
        if ($this->hasStackedBarsOnBothAxes()) {
            $traces = $this->placeStackedBars($traces);
        }

        return self::orderTraces($traces);
    }

    /**
     * Tell if bars are stacked on both the primary and the secondary axes.
     *
     * @return bool true for a stacked bar plot with bar traces on both axes
     */
    private function hasStackedBarsOnBothAxes(): bool
    {
        return $this->stacked && static::TYPE === BarPlot::TYPE && $this->hasBarsOnBothAxes();
    }

    /**
     * Place the stacks of bars of each value axis side by side.
     *
     * Plotly ignores the offset groups of stacked bars: the stack of the secondary
     * axis would be drawn over the stack of the primary axis. Each stack gets an
     * explicit width and offset instead, in the unit of the category axis: the stack
     * of the primary axis before the category, the one of the secondary axis after.
     *
     * @param array<int, array> $traces the traces by index
     *
     * @return array<int, array> the traces, with the width and the offset of the bars
     */
    private function placeStackedBars(array $traces): array
    {
        // The categories of the bars, to get the step between two of them. The raw and the
        // aggregated traces have the same distinct X values: the shortest column is read.
        $categories = null;
        foreach ($traces as $i => $trace) {
            if ($this->traceTypes[$i] === BarPlot::TYPE) {
                list($categoryProperty) = $this->getAxisProperties($trace);
                $column = $trace[$categoryProperty] ?? array();
                if ($categories === null || count($column) < count($categories)) {
                    $categories = $column;
                }
            }
        }
        $width = self::STACKED_BARS_WIDTH * self::getCategoryStep($categories ?? array());

        // The stack of the primary axis before the category, the other one after
        foreach ($traces as $i => $trace) {
            if ($this->traceTypes[$i] === BarPlot::TYPE) {
                $traces[$i]['width'] = $width;
                $traces[$i]['offset'] = ($this->secondaryAxis[$i] ?? false) ? 0 : -$width;
            }
        }

        return $traces;
    }

    /**
     * Get the step between two categories, in the unit of the category axis, as Plotly guesses it.
     *
     * Plotly displays numbers on a linear axis, dates on a date axis in milliseconds,
     * and other values as categories, one unit apart. For numbers and dates, the step
     * is the smallest gap between two distinct values.
     *
     * The values are read without being kept in memory, unless they are not sorted.
     *
     * @param array|JsonColumn $column the category values
     *
     * @return float the step between two categories
     */
    protected static function getCategoryStep(array|JsonColumn $column): float
    {
        // Read the values once: the kind of the axis, and the smallest gap,
        // as the values are usually sorted by X
        $kind = null;
        $step = null;
        $previous = null;
        $sorted = true;
        foreach ($column as $value) {
            list($valueKind, $number) = self::toAxisValue($value);
            if ($number === null) {
                continue;
            }
            // Text, or another kind than the previous values: categories, one unit apart
            if ($valueKind === null || ($kind !== null && $valueKind !== $kind)) {
                return 1.0;
            }
            $kind = $valueKind;
            if ($sorted && $previous !== null) {
                if ($number < $previous) {
                    $sorted = false;
                } elseif ($number > $previous && ($step === null || $number - $previous < $step)) {
                    $step = $number - $previous;
                }
            }
            $previous = $number;
        }

        // The values are not sorted: they are read again, and sorted
        if (!$sorted) {
            $numbers = array();
            foreach ($column as $value) {
                $number = self::toAxisValue($value)[1];
                if ($number !== null) {
                    $numbers[] = $number;
                }
            }
            sort($numbers);
            $step = self::getSmallestGap($numbers);
        }
        if ($step !== null) {
            return $step;
        }

        // A single value: one day for dates, one unit otherwise
        return $kind === 'date' ? (float) self::DEFAULT_DATE_STEP : 1.0;
    }

    /**
     * Convert a category value to a number in the unit of the axis, as Plotly guesses it.
     *
     * @param mixed $value the category value
     *
     * @return array{0: null|string, 1: null|float} the kind of the value, "number" or "date",
     *                                              null for text, and the number, dates in
     *                                              milliseconds, null for an empty value or text
     */
    private static function toAxisValue(mixed $value): array
    {
        if ($value === null || $value === '') {
            return array(null, null);
        }
        if (is_int($value) || is_float($value) || (is_string($value) && is_numeric($value))) {
            return array('number', (float) $value);
        }
        $milliseconds = is_string($value) ? self::dateToMilliseconds($value) : null;
        if ($milliseconds !== null) {
            return array('date', (float) $milliseconds);
        }

        // Text: a category
        return array(null, 0.0);
    }

    /**
     * Get the smallest gap between two distinct sorted numbers.
     *
     * @param list<float> $numbers the numbers, in ascending order
     *
     * @return null|float the smallest gap, null if there are less than two distinct numbers
     */
    private static function getSmallestGap(array $numbers): ?float
    {
        $step = null;
        for ($i = 1; $i < count($numbers); ++$i) {
            $gap = $numbers[$i] - $numbers[$i - 1];
            if ($gap > 0 && ($step === null || $gap < $step)) {
                $step = $gap;
            }
        }

        return $step;
    }

    /**
     * Convert a date, as read by Plotly, to milliseconds since 1970.
     *
     * The date may have a time, the fractional seconds and the time zone are ignored.
     *
     * @param string $value the value
     *
     * @return null|int the milliseconds, null if the value is not a valid date
     */
    private static function dateToMilliseconds(string $value): ?int
    {
        // The values are usually sorted: the same date is often converted several times in a row
        static $lastValue = null;
        static $lastResult = null;
        if ($value === $lastValue) {
            return $lastResult;
        }
        $lastValue = $value;
        $lastResult = self::parseDateToMilliseconds($value);

        return $lastResult;
    }

    /**
     * Parse a date, as read by Plotly, to milliseconds since 1970.
     *
     * @param string $value the value
     *
     * @return null|int the milliseconds, null if the value is not a valid date
     */
    private static function parseDateToMilliseconds(string $value): ?int
    {
        if (!preg_match('/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(:\d{2})?)?/', $value, $matches)) {
            return null;
        }
        $dateTime = $matches[1].' '.(($matches[2] ?? '') ?: '00:00').(($matches[3] ?? '') ?: ':00');
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $dateTime, self::getUtc());
        $errors = \DateTimeImmutable::getLastErrors();
        if ($date === false || ($errors !== false && $errors['warning_count'] > 0)) {
            return null;
        }

        return $date->getTimestamp() * 1000;
    }

    /**
     * Get the UTC time zone, created only once.
     *
     * @return \DateTimeZone the UTC time zone
     */
    private static function getUtc(): \DateTimeZone
    {
        static $utc = null;

        return $utc ??= new \DateTimeZone('UTC');
    }

    /**
     * Put the traces built by kind in the order of the configuration.
     *
     * @param array<int, array> $traces the traces by index
     *
     * @return list<array> the traces, in the order of their index
     */
    private static function orderTraces(array $traces): array
    {
        ksort($traces);

        return array_values($traces);
    }

    /**
     * Get the fields used by the given traces.
     *
     * The Z field is used only by the plot types having a Z property.
     *
     * @param null|list<int> $indexes the indexes of the traces, all the traces if null
     *
     * @return array<int, array{y: string, z: null|string, color: null|string}> the fields of each trace, by index
     */
    private function getTraceFields(?array $indexes = null): array
    {
        $fields = array();
        foreach ($this->yFields as $i => $yField) {
            if ($indexes !== null && !in_array($i, $indexes, true)) {
                continue;
            }
            $fields[$i] = array(
                'y' => $yField,
                'z' => static::Z_PROPERTY !== null ? ($this->zFields[$i] ?? null) : null,
                'color' => $this->colorFields[$i] ?? null,
            );
        }

        return $fields;
    }

    /**
     * Build the traces with one value per feature.
     *
     * The values are stored as JSON in temporary streams (JsonColumn),
     * so the memory used does not depend on the number of features.
     *
     * @param iterable  $features the GeoJSON features
     * @param list<int> $indexes  the indexes of the raw traces
     *
     * @return null|array<int, array> the traces by index, null if the features are not valid
     */
    private function buildRawTraces(iterable $features, array $indexes): ?array
    {
        $xField = count($this->xFields) == 1 ? $this->xFields[0] : null;
        $traceFields = $this->getTraceFields($indexes);

        // The X values are shared by all the traces
        $xValues = $xField !== null ? new JsonColumn() : null;

        // Create the traces and the columns of their values and colors
        $traces = array();
        $yValues = array();
        $colors = array();
        $defaultColors = array();
        $hasColors = array();
        foreach ($traceFields as $i => $fields) {
            $traces[$i] = $this->createTrace($i, $fields['y']);
            $yValues[$i] = new JsonColumn();
            // The colors are collected only if the plot type displays them
            $colors[$i] = null;
            if ($fields['color'] !== null && static::FEATURE_COLORS !== self::FEATURE_COLORS_NONE) {
                $colors[$i] = new JsonColumn();
            }
            // Use the trace color for the values without color
            $defaultColors[$i] = null;
            if (static::FEATURE_COLORS === self::FEATURE_COLORS_MARKER_COLOR) {
                $defaultColors[$i] = $traces[$i]['marker']['color'] ?? null;
            }
            $hasColors[$i] = false;
        }

        // Add the values of each feature
        $first = true;
        foreach ($features as $feature) {
            // Check the fields of the first feature only
            if ($first) {
                if (!$this->isValidFeature($feature)) {
                    return null;
                }
                $first = false;
            }
            $properties = $feature->properties;

            if ($xValues !== null) {
                $xValues->append($properties->{$xField} ?? null);
            }
            foreach ($traceFields as $i => $fields) {
                $yValues[$i]->append($properties->{$fields['y']} ?? null);
                // An empty color is replaced by the trace color
                if ($colors[$i] !== null) {
                    $color = $properties->{$fields['color']} ?? null;
                    if ($color === null || $color === '') {
                        $color = $defaultColors[$i];
                    } else {
                        $hasColors[$i] = true;
                    }
                    $colors[$i]->append($color);
                }
            }
        }

        // No feature: no trace
        if ($first) {
            return array();
        }

        // Set the columns in the traces
        foreach ($traces as $i => $trace) {
            list($categoryProperty, $valueProperty) = $this->getAxisProperties($trace);
            if ($xValues !== null) {
                // The same column can be used by several traces
                $trace[$categoryProperty] = $xValues;
            }
            $trace[$valueProperty] = $yValues[$i];

            // The colors are set only if at least one feature has a color
            if ($hasColors[$i]) {
                $this->setFeatureColors($trace, $colors[$i]);
            }
            $traces[$i] = $this->finalizeTrace($trace);
        }

        return $traces;
    }

    /**
     * Build the traces with one aggregated value per group (distinct X value).
     *
     * The features sorted by group are aggregated group by group, see
     * buildSortedAggregatedTraces(). Otherwise, the values are aggregated in a
     * single pass, keeping the state needed by the aggregate function for each
     * group, and the groups are then sorted.
     *
     * @param iterable  $features the GeoJSON features
     * @param list<int> $indexes  the indexes of the aggregated traces
     *
     * @return null|array<int, array> the traces by index, null if the features are not valid
     */
    private function buildAggregatedTraces(iterable $features, array $indexes): ?array
    {
        // The features sorted by group are aggregated group by group,
        // unless they turned out not to be sorted
        if (!$this->unsortedFeatures) {
            return $this->buildSortedAggregatedTraces($features, $indexes);
        }

        $xField = $this->xFields[0];
        $traceFields = $this->getTraceFields($indexes);

        // The groups are shared by all the traces, so the values are aligned.
        // Each trace has its own aggregate function.
        $groups = new GroupIndex();
        $aggregators = array();
        foreach ($traceFields as $i => $fields) {
            $aggregators[$i] = new TraceAggregator($this->aggregations[$i]);
        }

        // Aggregate the values of each feature
        $first = true;
        foreach ($features as $feature) {
            // Check the fields of the first feature only
            if ($first) {
                if (!$this->isValidFeature($feature)) {
                    return null;
                }
                $first = false;
            }
            $properties = $feature->properties;

            // Features without X value are ignored
            $x = $properties->{$xField} ?? null;
            if ($x === null) {
                continue;
            }

            // Add the feature values to its group, for each trace
            $group = $groups->positionOf($this->getGroup($properties, $x));

            foreach ($traceFields as $i => $fields) {
                $aggregators[$i]->add(
                    $group,
                    $properties->{$fields['y']} ?? null,
                    $fields['color'] !== null ? ($properties->{$fields['color']} ?? null) : null,
                );
            }
        }

        // No feature: no trace
        if ($first) {
            return array();
        }

        // Get the aggregated values and colors of each trace
        $groupCount = $groups->count();
        $values = array();
        $colors = array();
        foreach ($traceFields as $i => $fields) {
            $values[$i] = $aggregators[$i]->results($groupCount);
            $colors[$i] = $aggregators[$i]->colors($groupCount);
            // Free the aggregator memory as soon as possible
            $aggregators[$i] = null;
        }

        // Sort the groups, ascending as with the database, then the values and colors
        $groupValues = $groups->values();
        $order = array_keys($groupValues);
        usort($order, fn (int $a, int $b): int => self::compareGroups($groupValues[$a], $groupValues[$b]));
        $reorder = fn (?array $list): ?array => $list === null ? null : array_map(fn (int $p): mixed => $list[$p], $order);
        foreach ($traceFields as $i => $fields) {
            $values[$i] = $reorder($values[$i]);
            $colors[$i] = $reorder($colors[$i]);
        }

        return $this->createAggregatedTraces($reorder($groupValues), $values, $colors, $indexes);
    }

    /**
     * Compare two groups, to sort them as the database does.
     *
     * The groups are compared value by value when they are lists (sunburst:
     * parent, label). The null values are after the others, as with ORDER BY
     * ascending. The texts are compared by bytes, which may differ from the
     * collation of the database: this order is only used when the features
     * were not sorted by the server.
     *
     * @param mixed $a the first group
     * @param mixed $b the second group
     *
     * @return int negative, 0 or positive if $a is before, equal to or after $b
     */
    protected static function compareGroups(mixed $a, mixed $b): int
    {
        // Lists: compare value by value
        if (is_array($a) && is_array($b)) {
            foreach ($a as $i => $value) {
                $comparison = self::compareGroups($value, $b[$i] ?? null);
                if ($comparison !== 0) {
                    return $comparison;
                }
            }

            return count($a) <=> count($b);
        }

        // Null values last
        if ($a === null || $b === null) {
            return ($a === null) <=> ($b === null);
        }

        return $a <=> $b;
    }

    /**
     * Build the traces with one aggregated value per group, from features sorted by group.
     *
     * The features of a group are consecutive: only the state of the current
     * group is kept. When the group changes, its aggregated values are written
     * in JsonColumn, so the memory does not depend on the number of groups.
     * It gives the same traces as buildAggregatedTraces() with sorted features.
     *
     * The order is checked: if a group appears again after another one, the
     * features are not sorted (the server could not sort them). The
     * unsortedFeatures property is then set, and null is returned so that the
     * features are aggregated by value instead. To keep a low memory usage,
     * the groups already seen are kept as 64-bit hashes: a hash collision
     * only makes the aggregation by value used, which is always right.
     *
     * @param iterable  $features the GeoJSON features, sorted by group
     * @param list<int> $indexes  the indexes of the aggregated traces
     *
     * @return null|array<int, array> the traces by index, null if the features are not valid
     *                                or not sorted by group
     */
    private function buildSortedAggregatedTraces(iterable $features, array $indexes): ?array
    {
        $xField = $this->xFields[0];
        $traceFields = $this->getTraceFields($indexes);

        // The groups are shared by all the traces, so the values are aligned.
        // Each trace has its aggregator, with its own aggregate function,
        // and columns for its values and colors.
        $groups = new JsonColumn();
        $aggregators = array();
        $values = array();
        $colors = array();
        $defaultColors = array();
        $hasColors = array();
        foreach ($traceFields as $i => $fields) {
            $aggregators[$i] = new TraceAggregator($this->aggregations[$i]);
            $values[$i] = new JsonColumn();
            // The colors are collected only if the plot type displays them
            $colors[$i] = null;
            if ($fields['color'] !== null && static::FEATURE_COLORS !== self::FEATURE_COLORS_NONE) {
                $colors[$i] = new JsonColumn();
            }
            // Use the trace color for the groups without color, as applyColors() does
            $defaultColors[$i] = $this->getDefaultFeatureColor($i, $fields['y']);
            $hasColors[$i] = false;
        }

        // Write the aggregated values of the current group in the columns,
        // then forget its state
        $currentKey = null;
        $currentGroup = null;
        $writeGroup = function () use (&$currentGroup, $groups, $traceFields, $aggregators, $values, $colors, $defaultColors, &$hasColors): void {
            $groups->append($currentGroup);
            foreach ($traceFields as $i => $fields) {
                $values[$i]->append($aggregators[$i]->result(0));
                if ($colors[$i] !== null) {
                    $color = $aggregators[$i]->color(0);
                    if ($color === null) {
                        $color = $defaultColors[$i];
                    } else {
                        $hasColors[$i] = true;
                    }
                    $colors[$i]->append($color);
                }
                $aggregators[$i]->reset();
            }
        };

        // Hashes of the groups already seen, to check the order
        $seenGroups = array();

        // Aggregate the values of each feature in the current group
        $first = true;
        foreach ($features as $feature) {
            // Check the fields of the first feature only
            if ($first) {
                if (!$this->isValidFeature($feature)) {
                    return null;
                }
                $first = false;
            }
            $properties = $feature->properties;

            // Features without X value are ignored
            $x = $properties->{$xField} ?? null;
            if ($x === null) {
                continue;
            }

            // A new group: write the previous one
            $group = $this->getGroup($properties, $x);
            $key = GroupIndex::keyOf($group);
            if ($key !== $currentKey) {
                if ($currentKey !== null) {
                    $writeGroup();
                }

                // A group already seen: the features are not sorted by group
                $hash = unpack('q', hash('xxh3', $key, true))[1];
                if (isset($seenGroups[$hash])) {
                    $this->unsortedFeatures = true;

                    return null;
                }
                $seenGroups[$hash] = true;
                $currentKey = $key;
                $currentGroup = $group;
            }

            // Add the feature values to the current group (position 0), for each trace
            foreach ($traceFields as $i => $fields) {
                $aggregators[$i]->add(
                    0,
                    $properties->{$fields['y']} ?? null,
                    $fields['color'] !== null ? ($properties->{$fields['color']} ?? null) : null,
                );
            }
        }

        // No feature: no trace
        if ($first) {
            return array();
        }

        // Write the last group
        if ($currentKey !== null) {
            $writeGroup();
        }

        // The colors are set only if at least one group has a color
        foreach ($traceFields as $i => $fields) {
            if (!$hasColors[$i]) {
                $colors[$i] = null;
            }
        }

        return $this->createAggregatedTraces($groups, $values, $colors, $indexes);
    }

    /**
     * Aggregate the values in the database, without getting the features.
     *
     * The same features as with WFS are aggregated: same filters, including
     * the filter by login and by polygon, and same groups and functions.
     *
     * PostgreSQL returns the groups and the aggregated values as JSON arrays,
     * which are copied in JsonColumn without being decoded: the memory does
     * not depend on the number of groups.
     *
     * @param string    $expFilter a QGIS expression to filter the features
     * @param list<int> $indexes   the indexes of the aggregated traces
     *
     * @return null|array<int, array> the traces by index, null if the aggregation can not be done
     *                                by the database (not a PostgreSQL layer, error...)
     */
    private function aggregateInDatabase(string $expFilter, array $indexes): ?array
    {
        /** @var null|\qgisVectorLayer $layer */
        $layer = $this->project->getLayer($this->layerId);
        if (!$layer) {
            return null;
        }
        $traceFields = $this->getTraceFields($indexes);

        // The aggregate function of each trace, then the first color of each
        // group if the trace has a color field displayed by the plot type.
        // Keep the index of the aggregates of each trace.
        $aggregates = array();
        $valueIndexes = array();
        $colorIndexes = array();
        foreach ($traceFields as $i => $fields) {
            $valueIndexes[$i] = count($aggregates);
            $aggregates[] = array(self::DATABASE_FUNCTIONS[$this->aggregations[$i]], $fields['y']);

            $colorIndexes[$i] = null;
            if ($fields['color'] !== null && static::FEATURE_COLORS !== self::FEATURE_COLORS_NONE) {
                $colorIndexes[$i] = count($aggregates);
                $aggregates[] = array(WFSAggregateRequest::FIRST_NOT_EMPTY, $fields['color']);
            }
        }

        // Select the features as the WFS request does
        $params = array('TYPENAME' => $layer->getWfsTypeName());
        if ($expFilter !== '') {
            $params['EXP_FILTER'] = $expFilter;
        }
        $request = new WFSAggregateRequest($this->project, $params, \lizmap::getServices());

        // Group by X (and parent for sunburst), ignoring the features
        // without X value. The groups are ascending, as with WFS.
        $columns = $request->aggregateColumns(
            $this->getGroupFields(),
            $aggregates,
            array($this->xFields[0]),
        );
        if ($columns === null) {
            $this->logDebug('the aggregation is not done by the database: '.$request->getFailureReason());

            return null;
        }
        $this->logDebug('the aggregation is done by the database');

        // No feature: no trace
        $count = $columns['count'];
        if ($count === 0) {
            return array();
        }

        // The groups and the values, copied in JsonColumn without being decoded.
        // The groups given by several fields (sunburst) are read row by row.
        $groupColumns = array_map(fn (string $json): JsonColumn => JsonColumn::fromJson($json, $count), $columns['groups']);
        $groups = $groupColumns[0];
        if (count($groupColumns) > 1) {
            $groups = new JsonRows($groupColumns, fn (array $values): mixed => $this->getGroupFromValues($values));
        }
        $values = array();
        $colors = array();
        foreach ($traceFields as $i => $fields) {
            $values[$i] = JsonColumn::fromJson($columns['aggregates'][$valueIndexes[$i]], $count);

            // The colors, with the trace color for the groups without color,
            // as with the aggregation in PHP. No color at all: keep the trace color.
            $colors[$i] = null;
            if ($colorIndexes[$i] !== null) {
                $colors[$i] = self::getColorColumn(
                    JsonColumn::fromJson($columns['aggregates'][$colorIndexes[$i]], $count),
                    $this->getDefaultFeatureColor($i, $fields['y']),
                );
            }
        }
        unset($columns);

        return $this->createAggregatedTraces($groups, $values, $colors, $indexes);
    }

    /**
     * Get the colors of the groups of a trace, from a column of colors.
     *
     * The colors are read one by one, so the memory does not depend on the
     * number of groups. The groups without color get the default color.
     *
     * @param JsonColumn  $column       the color of each group, null if none
     * @param null|string $defaultColor the color of the groups without color, null to keep them without color
     *
     * @return null|JsonColumn the colors, null if no group has a color
     */
    protected static function getColorColumn(JsonColumn $column, ?string $defaultColor): ?JsonColumn
    {
        // Without default color, only check that a group has a color
        if ($defaultColor === null) {
            foreach ($column as $color) {
                if ($color !== null) {
                    return $column;
                }
            }

            return null;
        }

        // Otherwise copy the colors, with the default color for the groups without color
        $colors = new JsonColumn();
        $hasColor = false;
        foreach ($column as $color) {
            $hasColor = $hasColor || $color !== null;
            $colors->append($color ?? $defaultColor);
        }

        return $hasColor ? $colors : null;
    }

    /**
     * Get the color of the groups without color of a trace.
     *
     * Only the plot types with one color per value (marker.color) use the
     * trace color for these groups. The others keep them without color.
     *
     * @param int    $index  the trace index in the configuration
     * @param string $yField the trace Y field
     *
     * @return null|string the trace color, null if none or not used
     */
    private function getDefaultFeatureColor(int $index, string $yField): ?string
    {
        if (static::FEATURE_COLORS !== self::FEATURE_COLORS_MARKER_COLOR) {
            return null;
        }

        return $this->createTrace($index, $yField)['marker']['color'] ?? null;
    }

    /**
     * Create the traces from the aggregated values of the groups.
     *
     * Used by the aggregation in PHP and in the database.
     *
     * @param JsonColumn|JsonRows|list<mixed>    $groups  the groups, as returned by getGroup()
     * @param array<int, JsonColumn|list<mixed>> $values  for each trace, the aggregated value of each group
     * @param array<int, null|array|JsonColumn>  $colors  for each trace, the color of each group, null if none
     * @param list<int>                          $indexes the indexes of the aggregated traces
     *
     * @return array<int, array> the traces by index
     */
    private function createAggregatedTraces(array|JsonColumn|JsonRows $groups, array $values, array $colors, array $indexes): array
    {
        $traces = array();
        foreach ($this->getTraceFields($indexes) as $i => $fields) {
            $trace = $this->createTrace($i, $fields['y']);
            $traceColors = $this->setAggregatedValues($trace, $groups, $values[$i], $colors[$i]);
            $this->applyColors($trace, $traceColors);
            $traces[$i] = $this->finalizeTrace($trace);
        }

        return $traces;
    }

    /**
     * Log a message in the Lizmap admin log, in debug mode only.
     *
     * @param string $message the message
     */
    private function logDebug(string $message): void
    {
        if (\lizmap::getServices()->debugMode == '1') {
            \jLog::log('Dataviz - '.$this->getLayerId().' - '.$message, 'lizmapadmin');
        }
    }

    /**
     * Create a trace from the template of its type: the plot type, or a type combined with it.
     *
     * @param int    $index  the trace index in the configuration
     * @param string $yField the trace Y field
     *
     * @return array the trace, with its name and color, without data
     */
    private function createTrace(int $index, string $yField): array
    {
        $traceType = $this->traceTypes[$index] ?? static::TYPE;
        $trace = $traceType === static::TYPE
            ? $this->getTraceTemplate()
            : PlotFactory::TYPES[$traceType]::getCombinedTraceTemplate($this->isHorizontal());

        // Set trace name: the configured name, or the QGIS field alias if present,
        // with the unit of the values if the legend displays it. The unit is
        // also added after the values when hovering.
        $trace['name'] = $this->getTraceName($index);
        $unit = $this->traceUnits[$index] ?? null;
        if ($unit !== null) {
            if (static::LEGEND_TRACE_NAMES) {
                $trace['name'] .= ' ('.$unit.')';
            }
            $this->addUnitToHoverTemplate($trace, $unit);
        }

        // Display the trace on the secondary value axis
        if ($this->secondaryAxis[$index] ?? false) {
            $trace[$this->isHorizontal() ? 'xaxis' : 'yaxis'] = $this->isHorizontal() ? 'x2' : 'y2';
        }

        // Bars on both axes would be drawn over each other: each trace is in its own
        // group to draw them side by side. Stacked bars are placed by placeStackedBars().
        if ($traceType === BarPlot::TYPE && $this->hasBarsOnBothAxes() && !$this->hasStackedBarsOnBothAxes()) {
            $trace['offsetgroup'] = (string) $index;
        }

        // Set the trace color, in the property used by the plot type
        $color = $this->colors[$index] ?? null;
        if ($color !== null) {
            if (array_key_exists('marker', $trace)) {
                $trace['marker']['color'] = $color;
            }
            if (array_key_exists('fillcolor', $trace)) {
                $trace['fillcolor'] = $color;
            }
        }

        return $trace;
    }

    /**
     * Get the properties of the trace containing the categories (X field)
     * and the values (Y field). They are reverted for horizontal plots,
     * for all the traces, whatever their type.
     *
     * @param array $trace the trace
     *
     * @return array{0: string, 1: string} the category and the value properties
     */
    private function getAxisProperties(array $trace): array
    {
        if ($this->isHorizontal()) {
            return array(static::Y_PROPERTY, static::X_PROPERTY);
        }

        return array(static::X_PROPERTY, static::Y_PROPERTY);
    }

    /**
     * Set the aggregated colors in the trace.
     *
     * A JsonColumn already contains the trace color for the values without color.
     *
     * @param array                 $trace  the trace
     * @param null|array|JsonColumn $colors the color of each value, null if none
     */
    private function applyColors(array &$trace, null|array|JsonColumn $colors): void
    {
        // No color: keep the trace color
        if ($colors === null) {
            return;
        }
        if (is_array($colors) && static::FEATURE_COLORS === self::FEATURE_COLORS_MARKER_COLOR) {
            // Use the trace color for the values without color
            $traceColor = $trace['marker']['color'] ?? null;
            foreach ($colors as $i => $color) {
                if ($color === null) {
                    $colors[$i] = $traceColor;
                }
            }
        }
        $this->setFeatureColors($trace, $colors);
    }

    /**
     * Set the feature colors in the trace property used by the plot type.
     *
     * @param array            $trace  the trace
     * @param array|JsonColumn $colors the color of each value
     */
    private function setFeatureColors(array &$trace, array|JsonColumn $colors): void
    {
        // Pie like plots use marker.colors, the others marker.color
        if (static::FEATURE_COLORS === self::FEATURE_COLORS_MARKER_COLORS) {
            $trace['marker']['colors'] = $colors;
            unset($trace['marker']['color']);
        } elseif (static::FEATURE_COLORS === self::FEATURE_COLORS_MARKER_COLOR) {
            $trace['marker']['color'] = $colors;
        }
    }

    /**
     * Replace empty data arrays or columns by null.
     *
     * @param array $trace the trace
     *
     * @return array the trace
     */
    private function finalizeTrace(array $trace): array
    {
        foreach (array(static::X_PROPERTY, static::Y_PROPERTY, static::Z_PROPERTY) as $property) {
            $values = $property !== null ? ($trace[$property] ?? null) : null;
            if ((is_array($values) || $values instanceof JsonColumn) && count($values) == 0) {
                $trace[$property] = null;
            }
        }

        return $trace;
    }

    /**
     * Replace an empty string by null.
     *
     * @param mixed $value the value
     *
     * @return mixed the value, or null if it is empty
     */
    private static function emptyToNull(mixed $value): mixed
    {
        return ($value === '' || $value === null) ? null : $value;
    }

    /**
     * Split a comma separated list of fields.
     *
     * @param string $fields a comma separated list of fields
     *
     * @return list<string> the fields, without empty ones
     */
    private static function splitFields(string $fields): array
    {
        return array_values(array_filter(array_map('trim', explode(',', $fields)), 'strlen'));
    }
}
