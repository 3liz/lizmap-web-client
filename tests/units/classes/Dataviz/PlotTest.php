<?php

use Lizmap\Project\Project;
use LizmapDataviz\Json\JsonColumn;
use LizmapDataviz\Plot\AbstractPlot;
use LizmapDataviz\Plot\BarPlot;
use LizmapDataviz\Plot\BoxPlot;
use LizmapDataviz\Plot\PiePlot;
use LizmapDataviz\Plot\PlotFactory;
use LizmapDataviz\Plot\ScatterPlot;
use LizmapDataviz\Plot\SunburstPlot;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Tests of the dataviz plots: creation from the configuration, traces built
 * from GeoJSON features (raw or aggregated values), layout and JSON output.
 *
 * The features are given directly to buildTraces(), without WFS request.
 *
 * @internal
 *
 * @coversNothing
 */
class PlotTest extends TestCase
{
    /**
     * Get a mock of the Lizmap project.
     *
     * The layer is not found, so the field names are used instead of aliases.
     *
     * @param string $theme the dataviz theme option of the project
     *
     * @return Project the project mock
     */
    private function getProject(string $theme = 'light'): Project
    {
        $project = $this->createMock(Project::class);
        $project->method('getOption')->willReturnMap(array(array('theme', $theme)));
        $project->method('getLayer')->willReturn(null);

        return $project;
    }

    /**
     * Get a plot configuration with one trace.
     *
     * The trace uses all the fields of the test features: X "category",
     * Y "value", color "color" and Z "parent" (used by sunburst only).
     *
     * @param string $type        the plot type
     * @param string $aggregation the aggregation
     * @param array  $plot        plot properties overriding the default ones
     *
     * @return array the plot configuration
     */
    private static function getPlotConfig(string $type, string $aggregation, array $plot = array()): array
    {
        return array(
            'layer_id' => 'layer',
            'title' => 'Title',
            'plot' => array_merge(array(
                'type' => $type,
                'x_field' => 'category',
                'aggregation' => $aggregation,
                'traces' => array(
                    (object) array(
                        'y_field' => 'value',
                        'color' => 'green',
                        'colorfield' => 'color',
                        'z_field' => 'parent',
                    ),
                ),
                'display_legend' => true,
                'stacked' => false,
                'horizontal' => false,
            ), $plot),
        );
    }

    /**
     * Get the test features, as decoded from GeoJSON.
     *
     * Category A has two features (values 1 and 3) with different parents,
     * B has a numeric string value and an empty color, "1.5" is a numeric
     * string category, and the last feature has no category.
     *
     * @return array the features
     */
    private static function getFeatures(): array
    {
        $features = array();
        foreach (array(
            // category, value, color, parent
            array('A', 1, 'red', 'P1'),
            array('B', '2', '', 'P1'),
            array('A', 3, 'blue', 'P2'),
            array('1.5', 4, null, null),
            array(null, 9, null, null),
        ) as list($category, $value, $color, $parent)) {
            $features[] = (object) array(
                'type' => 'Feature',
                'properties' => (object) array(
                    'category' => $category,
                    'value' => $value,
                    'color' => $color,
                    'parent' => $parent,
                ),
            );
        }

        return $features;
    }

    /**
     * Get the test features sorted by category, as requested by fetchData()
     * for the plot types sorted by X: "1.5", "A", "A", "B", then no category.
     *
     * @return array the features
     */
    private static function getSortedFeatures(): array
    {
        $features = self::getFeatures();
        $order = array('1.5' => 0, 'A' => 1, 'B' => 2);
        usort($features, fn ($a, $b): int => ($order[$a->properties->category] ?? 3) <=> ($order[$b->properties->category] ?? 3));

        return $features;
    }

    /**
     * Create a plot and build its traces, checking that it succeeds.
     *
     * @param array         $plotConfig the plot configuration
     * @param null|iterable $features   the features, the test features by default
     *
     * @return AbstractPlot the plot with its traces
     */
    private function buildPlot(array $plotConfig, ?iterable $features = null): AbstractPlot
    {
        $plot = PlotFactory::create($this->getProject(), $plotConfig);
        $this->assertNotNull($plot);
        $this->assertTrue($plot->buildTraces($features ?? self::getFeatures()));

        return $plot;
    }

    /**
     * Test that the factory creates the plot class of the configured type,
     * and nothing for an unknown type.
     */
    public function testFactory(): void
    {
        $plot = PlotFactory::create($this->getProject(), self::getPlotConfig('pie', 'sum'));
        $this->assertInstanceOf(PiePlot::class, $plot);
        $this->assertEquals('Title', $plot->getTitle());

        $this->assertNull(PlotFactory::create($this->getProject(), self::getPlotConfig('unknown', 'sum')));
    }

    /**
     * Test that pie values are always aggregated, with a sum when
     * no aggregation is configured.
     */
    public function testPieAlwaysAggregated(): void
    {
        foreach (array('sum', 'no', '') as $aggregation) {
            // Pie plots are sorted by X
            $plot = $this->buildPlot(self::getPlotConfig('pie', $aggregation), self::getSortedFeatures());
            $this->assertTrue($plot->isAggregated());
            $trace = $plot->getData()[0];

            // One slice per category, the feature without category is ignored
            $this->assertSame(array('1.5', 'A', 'B'), $trace['labels']);
            $this->assertSame(array(4, 4, 2), $trace['values']);

            // Pie colors are in marker.colors: the first color of each category
            $this->assertSame(array(null, 'red', null), $trace['marker']['colors']);
            $this->assertArrayNotHasKey('color', $trace['marker']);
        }
    }

    /**
     * Test the median aggregation in a plot.
     */
    public function testPieMedian(): void
    {
        // Median of A (1, 3) is 2, B and 1.5 have a single value
        $plot = $this->buildPlot(self::getPlotConfig('pie', 'median'), self::getSortedFeatures());
        $this->assertSame(array(4, 2, 2), $plot->getData()[0]['values']);
    }

    /**
     * Get the aggregate functions to compare the aggregation of sorted features
     * group by group with the aggregation of all the groups at once.
     *
     * @return array<array{0: string}> the aggregate functions
     */
    public static function aggregationProvider(): array
    {
        return array_map(
            fn ($function): array => array($function),
            array('sum', 'count', 'avg', 'min', 'max', 'stddev', 'median', 'first', 'last'),
        );
    }

    /**
     * Test that the features sorted by X are aggregated group by group,
     * with the same result as the aggregation of all the groups at once.
     *
     * The scatter plot is sorted by X and the bar plot is not: they use
     * the two aggregations, with the same trace properties.
     *
     * @param string $function the aggregate function
     */
    #[DataProvider('aggregationProvider')]
    public function testSortedAggregation(string $function): void
    {
        $scatter = $this->buildPlot(self::getPlotConfig('scatter', $function), self::getSortedFeatures());
        $bar = $this->buildPlot(self::getPlotConfig('bar', $function), self::getSortedFeatures());

        // The values of the scatter plot are written in columns
        $this->assertInstanceOf(JsonColumn::class, $scatter->getTraces()[0]['x']);
        $this->assertInstanceOf(JsonColumn::class, $scatter->getTraces()[0]['y']);

        // Same groups, values and colors
        $scatterTrace = $scatter->getData()[0];
        $barTrace = $bar->getData()[0];
        $this->assertSame(array('1.5', 'A', 'B'), $scatterTrace['x']);
        $this->assertSame($barTrace['x'], $scatterTrace['x']);
        $this->assertSame($barTrace['y'], $scatterTrace['y']);

        // The trace color is used for the groups without color
        $this->assertSame(array('green', 'red', 'green'), $scatterTrace['marker']['color']);
        $this->assertSame($barTrace['marker']['color'], $scatterTrace['marker']['color']);
    }

    /**
     * Test that features which should be sorted by X but are not, for example
     * if the server can not sort by the X field, are aggregated by value:
     * each X value appears once, the groups are sorted, and the values are
     * the same as with sorted features.
     */
    public function testUnsortedFeaturesAggregatedByValue(): void
    {
        // The test features are not sorted: A, B, A, "1.5"
        $unsorted = $this->buildPlot(self::getPlotConfig('scatter', 'sum'), self::getFeatures());
        $sorted = $this->buildPlot(self::getPlotConfig('scatter', 'sum'), self::getSortedFeatures());

        // Each group once, sorted, with the same values and colors
        $unsortedTrace = $unsorted->getData()[0];
        $sortedTrace = $sorted->getData()[0];
        $this->assertSame(array('1.5', 'A', 'B'), $unsortedTrace['x']);
        $this->assertSame($sortedTrace['y'], $unsortedTrace['y']);
        $this->assertSame($sortedTrace['marker']['color'], $unsortedTrace['marker']['color']);
    }

    /**
     * Test that unsorted features given by a generator, which can not be
     * read again, make buildTraces() fail instead of repeating groups.
     */
    public function testUnsortedFeaturesGenerator(): void
    {
        $plot = PlotFactory::create($this->getProject(), self::getPlotConfig('pie', 'sum'));
        $features = (function () {
            yield from self::getFeatures();
        })();
        $this->assertFalse($plot->buildTraces($features));

        // The features given again are aggregated by value, then sorted
        $this->assertTrue($plot->buildTraces(self::getFeatures()));
        $this->assertSame(array('1.5', 'A', 'B'), $plot->getData()[0]['labels']);
    }

    /**
     * Test the aggregation group by group with many groups, written in
     * temporary files, and consecutive features in the same group.
     */
    public function testSortedAggregationManyGroups(): void
    {
        // 100000 groups with two features each, the second one without color.
        // The JSON of the groups (about 900 KB) is written in a temporary file.
        $features = (function () {
            for ($i = 0; $i < 200000; ++$i) {
                yield (object) array(
                    'type' => 'Feature',
                    'properties' => (object) array(
                        'category' => sprintf('%06d', intdiv($i, 2)),
                        'value' => $i,
                        'color' => $i % 2 ? null : 'red',
                        'parent' => null,
                    ),
                );
            }
        })();
        $plot = $this->buildPlot(self::getPlotConfig('scatter', 'sum'), $features);
        $trace = $plot->getData()[0];

        // The sum of each group: 2i + (2i + 1)
        $this->assertCount(100000, $trace['x']);
        $this->assertSame('099999', $trace['x'][99999]);
        $this->assertSame(1, $trace['y'][0]);
        $this->assertSame(399997, $trace['y'][99999]);
        $this->assertSame(array('red'), array_values(array_unique($trace['marker']['color'])));
    }

    /**
     * Test a bar plot without aggregation: one value per feature,
     * and no Plotly aggregate transform anymore.
     */
    public function testBarRaw(): void
    {
        $plot = $this->buildPlot(self::getPlotConfig('bar', 'no'));
        $this->assertFalse($plot->isAggregated());
        $trace = $plot->getData()[0];

        // The values of all the features, in the same order
        $this->assertSame(array('A', 'B', 'A', '1.5', null), $trace['x']);
        $this->assertSame(array(1, '2', 3, 4, 9), $trace['y']);

        // The trace color is used for features without color
        $this->assertSame(array('red', 'green', 'blue', 'green', 'green'), $trace['marker']['color']);
        $this->assertArrayNotHasKey('transforms', $trace);
    }

    /**
     * Test a horizontal bar plot: the categories are on the Y axis, sorted,
     * and the aggregated values on the X axis.
     */
    public function testHorizontalBarAggregated(): void
    {
        $plot = $this->buildPlot(self::getPlotConfig('bar', 'count', array('horizontal' => true)));
        $trace = $plot->getData()[0];
        $this->assertEquals('h', $trace['orientation']);
        $this->assertSame(array('1.5', 'A', 'B'), $trace['y']);
        $this->assertSame(array(1, 2, 1), $trace['x']);
    }

    /**
     * Get a plot configuration with two traces, using the same Y field,
     * each one with its own type and aggregation.
     *
     * @param string $type   the plot type
     * @param array  $first  the properties of the first trace
     * @param array  $second the properties of the second trace
     * @param array  $plot   plot properties overriding the default ones
     *
     * @return array the plot configuration
     */
    private static function getTwoTracesPlotConfig(string $type, array $first, array $second, array $plot = array()): array
    {
        $traces = array();
        foreach (array($first, $second) as $properties) {
            $traces[] = (object) array_merge(array(
                'y_field' => 'value',
                'color' => 'green',
                'colorfield' => '',
                'z_field' => '',
            ), $properties);
        }

        return self::getPlotConfig($type, 'sum', array_merge(array('traces' => $traces), $plot));
    }

    /**
     * Test that each trace has its own aggregation, the plot aggregation
     * being used by the traces without aggregation.
     */
    public function testTraceAggregations(): void
    {
        // Count for the first trace, the plot aggregation (sum) for the second one
        $plotConfig = self::getTwoTracesPlotConfig(
            'bar',
            array('trace_aggregation' => 'count'),
            array('trace_aggregation' => ''),
        );
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        $this->assertSame(array('count', 'sum'), $plot->getAggregations());
        $this->assertTrue($plot->isAggregated());

        // The aggregated traces share the same groups
        list($countTrace, $sumTrace) = $plot->getData();
        $this->assertSame(array('1.5', 'A', 'B'), $countTrace['x']);
        $this->assertSame($countTrace['x'], $sumTrace['x']);
        $this->assertSame(array(1, 2, 1), $countTrace['y']);
        $this->assertSame(array(4, 4, 2), $sumTrace['y']);

        // The same aggregations with unsorted features, aggregated by value
        $plot = $this->buildPlot($plotConfig, self::getFeatures());
        $this->assertSame(array(array(1, 2, 1), array(4, 4, 2)), array_column($plot->getData(), 'y'));

        // A box plot never aggregates its values, whatever the trace aggregation
        $plot = $this->buildPlot(self::getTwoTracesPlotConfig(
            'box',
            array('trace_aggregation' => 'count'),
            array(),
        ));
        $this->assertSame(array(null, null), $plot->getAggregations());
        $this->assertFalse($plot->isAggregated());
    }

    /**
     * Test a plot with an aggregated trace and a raw trace: the features
     * are read twice, even when given by a generator, and the traces keep
     * the order of the configuration.
     */
    public function testAggregatedAndRawTraces(): void
    {
        // A raw trace, then an aggregated one
        $plotConfig = self::getTwoTracesPlotConfig(
            'bar',
            array('trace_aggregation' => 'no'),
            array('trace_aggregation' => 'max'),
        );
        $features = (function () {
            yield from self::getSortedFeatures();
        })();
        $plot = $this->buildPlot($plotConfig, $features);
        $this->assertSame(array(null, 'max'), $plot->getAggregations());
        list($rawTrace, $maxTrace) = $plot->getData();

        // One value per feature for the raw trace
        $this->assertSame(array('1.5', 'A', 'A', 'B', null), $rawTrace['x']);
        $this->assertSame(array(4, 1, 3, '2', 9), $rawTrace['y']);

        // One value per category for the aggregated trace
        $this->assertSame(array('1.5', 'A', 'B'), $maxTrace['x']);
        $this->assertSame(array(4, 3, 2), $maxTrace['y']);
    }

    /**
     * Test the trace types combined in a plot: a line in a bar plot,
     * horizontal or not, and the trace types which can not be combined.
     */
    public function testTraceTypes(): void
    {
        // A bar trace and a line, both aggregated
        $plotConfig = self::getTwoTracesPlotConfig(
            'bar',
            array('trace_type' => 'bar'),
            array('trace_type' => 'scatter', 'trace_aggregation' => 'avg'),
            array('stacked' => true),
        );
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        $this->assertInstanceOf(BarPlot::class, $plot);
        $this->assertSame(array('bar', 'scatter'), $plot->getTraceTypes());
        list($barTrace, $lineTrace) = $plot->getData();
        $this->assertEquals('bar', $barTrace['type']);
        $this->assertEquals('scattergl', $lineTrace['type']);
        $this->assertSame(array(4, 4, 2), $barTrace['y']);
        $this->assertSame(array(4, 2, 2), $lineTrace['y']);

        // The line is above the bars: only one bar trace, nothing to stack
        $this->assertArrayNotHasKey('barmode', $plot->getLayout());

        // Horizontal bars: the categories of all the traces are on the Y axis
        $plotConfig['plot']['horizontal'] = true;
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        list($barTrace, $lineTrace) = $plot->getData();
        $this->assertEquals('h', $barTrace['orientation']);
        $this->assertSame(array('1.5', 'A', 'B'), $lineTrace['y']);
        $this->assertSame(array(4, 2, 2), $lineTrace['x']);

        // Bars in a scatter plot, without trace type for the line
        $plot = $this->buildPlot(self::getTwoTracesPlotConfig(
            'scatter',
            array(),
            array('trace_type' => 'bar'),
        ), self::getSortedFeatures());
        $this->assertSame(array('scatter', 'bar'), $plot->getTraceTypes());
        $this->assertSame(array('scattergl', 'bar'), array_column($plot->getData(), 'type'));
        $this->assertEquals('v', $plot->getData()[1]['orientation']);

        // A type which can not be combined is replaced by the plot type
        $plot = PlotFactory::create($this->getProject(), self::getTwoTracesPlotConfig(
            'bar',
            array('trace_type' => 'pie'),
            array('trace_type' => 'unknown'),
        ));
        $this->assertSame(array('bar', 'bar'), $plot->getTraceTypes());
        $plot = PlotFactory::create($this->getProject(), self::getTwoTracesPlotConfig(
            'pie',
            array('trace_type' => 'bar'),
            array(),
        ));
        $this->assertSame(array('pie', 'pie'), $plot->getTraceTypes());
    }

    /**
     * Test the name of the traces: the configured name, or the Y field
     * alias (here its name) when the trace has no name.
     */
    public function testTraceNames(): void
    {
        $plot = $this->buildPlot(self::getTwoTracesPlotConfig(
            'bar',
            array('trace_name' => ' Precipitation '),
            array('trace_name' => ''),
        ));
        $this->assertSame(array('Precipitation', 'value'), array_column($plot->getData(), 'name'));
    }

    /**
     * Test the secondary value axis: the traces on it, the axes with their
     * title and color, and the unit of the values in the names and hovers.
     */
    public function testSecondaryAxis(): void
    {
        // Precipitation bars on the primary axis, a temperature line on the secondary axis
        $plotConfig = self::getTwoTracesPlotConfig(
            'bar',
            array('trace_name' => 'Precipitation', 'trace_unit' => 'mm', 'color' => 'blue'),
            array('trace_name' => 'Temperature', 'trace_unit' => '°C', 'color' => 'red',
                'trace_type' => 'scatter', 'trace_aggregation' => 'avg', 'trace_axis' => 'secondary'),
        );
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        list($bars, $line) = $plot->getData();
        $this->assertArrayNotHasKey('yaxis', $bars);
        $this->assertEquals('y2', $line['yaxis']);

        // The unit in the names and the hovers
        $this->assertEquals('Precipitation (mm)', $bars['name']);
        $this->assertEquals('Temperature (°C)', $line['name']);
        // The values of all the traces are displayed together when hovering a category,
        // each one after the name of its trace, containing the unit: no hover template
        $this->assertEquals('x unified', $plot->getLayout()['hovermode']);
        $this->assertEquals(-1, $plot->getLayout()['hoverlabel']['namelength']);
        // The box of the hover is not transparent: light colors with the light theme
        $this->assertEquals('white', $plot->getLayout()['hoverlabel']['bgcolor']);
        $this->assertEquals(array('color' => 'rgb(51, 51, 51)'), $plot->getLayout()['hoverlabel']['font']);
        $this->assertArrayNotHasKey('hovertemplate', $bars);
        $this->assertArrayNotHasKey('hovertemplate', $line);

        // The secondary axis on the right, over the primary one. The axes have the
        // names and the units of their traces, and the color of their only trace.
        $layout = $plot->getLayout();
        $this->assertEquals('y', $layout['yaxis2']['overlaying']);
        $this->assertEquals('right', $layout['yaxis2']['side']);
        $this->assertEquals('Precipitation (mm)', $layout['yaxis']['title']['text']);
        $this->assertEquals('blue', $layout['yaxis']['title']['font']['color']);
        $this->assertEquals('Temperature (°C)', $layout['yaxis2']['title']['text']);
        $this->assertEquals('red', $layout['yaxis2']['tickfont']['color']);

        // Horizontal bars: the secondary axis is the top X axis
        $plotConfig['plot']['horizontal'] = true;
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        $this->assertEquals('x2', $plot->getData()[1]['xaxis']);
        $this->assertEquals('y unified', $plot->getLayout()['hovermode']);
        $this->assertEquals('x', $plot->getLayout()['xaxis2']['overlaying']);
        $this->assertEquals('top', $plot->getLayout()['xaxis2']['side']);

        // The legend is at the top of the container, not over the top axis
        $this->assertEquals('container', $plot->getLayout()['legend']['yref']);
        $this->assertArrayNotHasKey('yaxis2', $plot->getLayout());
    }

    /**
     * Test the reversed value axes: the axis of the trace asking for it,
     * and nothing for the plot types without value axis option.
     */
    public function testReversedAxis(): void
    {
        // Rain bars hanging from the top on the secondary axis, the temperature line below
        $plotConfig = self::getTwoTracesPlotConfig(
            'scatter',
            array(),
            array('trace_type' => 'bar', 'trace_axis' => 'secondary', 'trace_axis_reversed' => true),
        );
        $layout = PlotFactory::create($this->getProject(), $plotConfig)->getLayout();
        $this->assertEquals('reversed', $layout['yaxis2']['autorange']);
        $this->assertArrayNotHasKey('autorange', $layout['yaxis']);

        // The primary axis, given as a string by an older configuration
        $plotConfig = self::getTwoTracesPlotConfig('bar', array('trace_axis_reversed' => 'True'), array());
        $layout = PlotFactory::create($this->getProject(), $plotConfig)->getLayout();
        $this->assertEquals('reversed', $layout['yaxis']['autorange']);

        // Horizontal bars: the value axis is the X axis
        $plotConfig['plot']['horizontal'] = true;
        $layout = PlotFactory::create($this->getProject(), $plotConfig)->getLayout();
        $this->assertEquals('reversed', $layout['xaxis']['autorange']);
        $this->assertArrayNotHasKey('autorange', $layout['yaxis']);

        // Not for a pie
        $plotConfig = self::getTwoTracesPlotConfig('pie', array('trace_axis_reversed' => true), array());
        $this->assertArrayNotHasKey('autorange', PlotFactory::create($this->getProject(), $plotConfig)->getLayout()['yaxis']);
    }

    /**
     * Test the cases without secondary axis, and the bars on both axes.
     */
    public function testSecondaryAxisSpecialCases(): void
    {
        // Without trace on the secondary axis: no secondary axis, no axis title for bars
        $plot = PlotFactory::create($this->getProject(), self::getTwoTracesPlotConfig('bar', array(), array()));
        $this->assertArrayNotHasKey('yaxis2', $plot->getLayout());
        $this->assertArrayNotHasKey('title', $plot->getLayout()['yaxis']);

        // All the traces on the secondary axis: they are on the primary axis
        $secondary = array('trace_axis' => 'secondary');
        $plot = $this->buildPlot(self::getTwoTracesPlotConfig('bar', $secondary, $secondary));
        $this->assertArrayNotHasKey('yaxis2', $plot->getLayout());
        $this->assertArrayNotHasKey('yaxis', $plot->getData()[1]);

        // A plot type without secondary axis, the unit is added in its hover template
        $plot = $this->buildPlot(self::getTwoTracesPlotConfig(
            'pie',
            array('trace_unit' => 'mm', 'trace_axis' => 'secondary'),
            array(),
        ), self::getSortedFeatures());
        $this->assertArrayNotHasKey('yaxis2', $plot->getLayout());
        $this->assertEquals('%{label}<br>%{value:.1f} mm<br>%{percent:,.0%}', $plot->getData()[0]['hovertemplate']);
        // The legend displays the categories: no unit in the trace name
        $this->assertEquals('value', $plot->getData()[0]['name']);

        // Same for a sunburst plot
        $plot = $this->buildPlot(self::getPlotConfig('sunburst', 'sum', array(
            'traces' => array((object) array('y_field' => 'value', 'z_field' => 'parent', 'trace_unit' => 'mm')),
        )));
        $this->assertEquals('%{label}<br>%{value:.1f} mm<br>%{percentEntry:,.0%}', $plot->getData()[0]['hovertemplate']);
        $this->assertEquals('value', $plot->getData()[0]['name']);

        // Bars on both axes are side by side: one group per trace
        $plotConfig = self::getTwoTracesPlotConfig('bar', array(), $secondary);
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        $this->assertSame(array('0', '1'), array_column($plot->getData(), 'offsetgroup'));

        // Stacked bars: Plotly ignores the groups, each stack has its width and offset,
        // in categories: the primary axis before the category, the secondary one after
        $plotConfig['plot']['stacked'] = true;
        $plot = $this->buildPlot($plotConfig, self::getSortedFeatures());
        $this->assertSame(array(), array_column($plot->getData(), 'offsetgroup'));
        $this->assertSame(array(0.4, 0.4), array_column($plot->getData(), 'width'));
        $this->assertSame(array(-0.4, 0), array_column($plot->getData(), 'offset'));

        // The unit is text, not HTML
        // A single trace: the hover of the trace, with the category and the value
        $plot = $this->buildPlot(self::getPlotConfig('bar', 'sum', array(
            'traces' => array((object) array('y_field' => 'value', 'trace_unit' => '<b>')),
        )));
        $this->assertEquals('%{x}<br>%{y} &lt;b&gt;', $plot->getData()[0]['hovertemplate']);
        $this->assertArrayNotHasKey('hovermode', $plot->getLayout());
    }

    /**
     * Test the stacked bars on both axes, with dates as categories: the width
     * of the stacks is in milliseconds, from the smallest gap between two dates.
     */
    public function testStackedBarsOnBothAxesWithDates(): void
    {
        $features = array();
        foreach (array('2026-01-01', '2026-02-01', '2026-03-01') as $date) {
            $features[] = (object) array(
                'type' => 'Feature',
                'properties' => (object) array('category' => $date, 'value' => 1, 'color' => null, 'parent' => null),
            );
        }
        $plotConfig = self::getTwoTracesPlotConfig('bar', array(), array('trace_axis' => 'secondary'), array('stacked' => true));
        $plot = $this->buildPlot($plotConfig, $features);

        // 40 % of February, the smallest gap: 28 days
        $width = 0.4 * (28 * 86400000);
        $this->assertEquals(array($width, $width), array_column($plot->getData(), 'width'));
        $this->assertEquals(array(-$width, 0), array_column($plot->getData(), 'offset'));
    }

    /**
     * Test the step between two categories, as guessed by Plotly from the type of the values.
     */
    public function testCategoryStep(): void
    {
        // Text: categories, one unit apart
        $this->assertSame(1.0, PlotForTests::getCategoryStepForTests(array('A', 'B', null)));

        // Numbers, read in a column without keeping them
        $column = new JsonColumn();
        foreach (array(10, 30, 50) as $value) {
            $column->append($value);
        }
        $this->assertSame(20.0, PlotForTests::getCategoryStepForTests($column));

        // Numbers not sorted, also as strings: sorted first
        $this->assertSame(5.0, PlotForTests::getCategoryStepForTests(array('35', 30, 10, 30)));

        // Dates, with a time: in milliseconds
        $this->assertSame(3600000.0, PlotForTests::getCategoryStepForTests(array('2026-01-01T10:00:00', '2026-01-01 11:00', '2026-01-02')));

        // A single value: one day for a date, one unit for a number
        $this->assertSame(86400000.0, PlotForTests::getCategoryStepForTests(array('2026-01-01')));
        $this->assertSame(1.0, PlotForTests::getCategoryStepForTests(array(2026)));
        $this->assertSame(1.0, PlotForTests::getCategoryStepForTests(array()));

        // Numbers and dates mixed, or an invalid date: categories
        $this->assertSame(1.0, PlotForTests::getCategoryStepForTests(array(10, '2026-01-01')));
        $this->assertSame(1.0, PlotForTests::getCategoryStepForTests(array('2026-13-45', '2026-01-01')));
    }

    /**
     * Test that the features of the raw traces are sorted by X when a trace
     * of the plot needs it, as a line: raw or aggregated, as Plotly orders
     * the categories as they come in the first traces.
     */
    public function testRawLineSortedByX(): void
    {
        $this->assertTrue(ScatterPlot::isSortedByX());
        $this->assertFalse(BarPlot::isSortedByX());

        // Raw bars alone are not sorted
        $plot = new PlotForTests($this->getProject(), self::getTwoTracesPlotConfig(
            'bar',
            array('trace_aggregation' => 'no'),
            array('trace_aggregation' => 'no'),
        ));
        $this->assertFalse($plot->isRawSortedByXForTests());

        // With a raw line
        $plot = new PlotForTests($this->getProject(), self::getTwoTracesPlotConfig(
            'bar',
            array('trace_aggregation' => 'no'),
            array('trace_type' => 'scatter', 'trace_aggregation' => 'no'),
        ));
        $this->assertTrue($plot->isRawSortedByXForTests());

        // Raw stacked bars on both axes, to compute the step between two categories
        $plot = new PlotForTests($this->getProject(), self::getTwoTracesPlotConfig(
            'bar',
            array('trace_aggregation' => 'no'),
            array('trace_aggregation' => 'no', 'trace_axis' => 'secondary'),
            array('stacked' => true),
        ));
        $this->assertTrue($plot->isRawSortedByXForTests());

        // With an aggregated line, after the raw bars
        $plot = new PlotForTests($this->getProject(), self::getTwoTracesPlotConfig(
            'bar',
            array('trace_aggregation' => 'no'),
            array('trace_type' => 'scatter', 'trace_aggregation' => 'avg'),
        ));
        $this->assertTrue($plot->isRawSortedByXForTests());
    }

    /**
     * Test that the unit is ignored by the plot types which do not display it,
     * as the histograms displaying numbers of features.
     */
    public function testUnitIgnored(): void
    {
        foreach (array('histogram', 'histogram2d', 'box') as $type) {
            $plotConfig = self::getPlotConfig($type, 'no', array(
                'traces' => array((object) array('y_field' => 'value', 'trace_unit' => 'mm')),
            ));
            $plot = $this->buildPlot($plotConfig);
            $trace = $plot->getData()[0];
            $this->assertEquals('value', $trace['name'], $type);
            $this->assertStringNotContainsString('mm', $trace['hovertemplate'] ?? '', $type);
        }
    }

    /**
     * Test that box plots are never aggregated, as they display
     * the distribution of the values.
     */
    public function testBoxNeverAggregated(): void
    {
        $plot = $this->buildPlot(self::getPlotConfig('box', 'count'));
        $this->assertInstanceOf(BoxPlot::class, $plot);
        $this->assertFalse($plot->isAggregated());
        $trace = $plot->getData()[0];
        $this->assertCount(5, $trace['y']);

        // The trace color is the box fill color
        $this->assertEquals('green', $trace['fillcolor']);
    }

    /**
     * Test the sunburst hierarchy: the root, the parents and the groups
     * aggregated by (parent, label).
     */
    public function testSunburst(): void
    {
        $plot = $this->buildPlot(self::getPlotConfig('sunburst', 'sum'));
        $trace = $plot->getData()[0];
        $root = SunburstPlot::ROOT;

        // The nodes are written as columns, the groups being read one by one
        $this->assertInstanceOf(JsonColumn::class, $plot->getTraces()[0]['ids']);

        // Nodes: the groups, then the parents P1 and P2, then the root. The label A
        // is used twice, under P1 and P2. "1.5" has no parent: it is under the root.
        $this->assertSame(array('A', 'B', 'A', '1.5', 'P1', 'P2', $root), $trace['labels']);

        // A parent value is the sum of its children values,
        // the root value is the sum of all values
        $this->assertSame(array(1, 2, 3, 4, 3, 3, 10), $trace['values']);

        // The parents are given by node ids, as the labels are not unique
        $this->assertSame(
            array($root.'/p0', $root.'/p0', $root.'/p1', $root, $root, $root, ''),
            $trace['parents']
        );
        $this->assertCount(7, array_unique($trace['ids']));

        // A parent has the color of its first child, white root
        $this->assertSame(array('red', null, 'blue', null, 'red', 'blue', 'white'), $trace['marker']['colors']);
    }

    /**
     * Test the sunburst nodes when the first feature has no parent and the
     * features are not sorted by parent. Each group appears once, so the
     * features are aggregated in their order: the group without parent is
     * the first group, at position 0 as the first parent. The ids of the
     * parents and of the groups are still unique, and the hierarchy is right.
     */
    public function testSunburstGroupWithoutParentFirst(): void
    {
        // The feature without parent first, then the features with parents
        $features = self::getFeatures();
        array_unshift($features, array_splice($features, 3, 1)[0]);
        $plot = $this->buildPlot(self::getPlotConfig('sunburst', 'sum'), $features);
        $trace = $plot->getData()[0];
        $root = SunburstPlot::ROOT;

        // All the node ids are unique, "c" for the groups and "p" for the parents
        $this->assertSame(array($root.'/c0', $root.'/p0/c1', $root.'/p0/c2', $root.'/p1/c3', $root.'/p0', $root.'/p1', $root), $trace['ids']);

        // The group without parent is under the root, the others under their parent
        $this->assertSame(array('1.5', 'A', 'B', 'A', 'P1', 'P2', $root), $trace['labels']);
        $this->assertSame(array($root, $root.'/p0', $root.'/p0', $root.'/p1', $root, $root, ''), $trace['parents']);
        $this->assertSame(array(4, 1, 2, 3, 3, 3, 10), $trace['values']);
    }

    /**
     * Test the colors of the groups aggregated by the database: read from a
     * column, with the default color for the groups without color, and no
     * colors at all when no group has a color.
     */
    public function testColorColumn(): void
    {
        $column = JsonColumn::fromJson('["red", null, "blue"]', 3);

        // The default color for the groups without color
        $this->assertSame(array('red', 'green', 'blue'), PlotForTests::getColorColumnForTests($column, 'green')->jsonSerialize());

        // Without default color, the same column
        $this->assertSame($column, PlotForTests::getColorColumnForTests($column, null));

        // No color at all: no colors, with or without default color
        $empty = JsonColumn::fromJson('[null, null]', 2);
        $this->assertNull(PlotForTests::getColorColumnForTests($empty, 'green'));
        $this->assertNull(PlotForTests::getColorColumnForTests($empty, null));
    }

    /**
     * Test the order of the groups sorted in PHP: as the database, with the
     * null values last, and value by value for the lists (parent, label).
     */
    public function testCompareGroups(): void
    {
        $groups = array(array('P2', 'A'), array(null, 'B'), array('P1', 'B'), array('P1', 'A'), array(null, 'A'));
        usort($groups, fn ($a, $b): int => PlotForTests::compareGroupsForTests($a, $b));
        $this->assertSame(
            array(array('P1', 'A'), array('P1', 'B'), array('P2', 'A'), array(null, 'A'), array(null, 'B')),
            $groups
        );

        // Numbers in their order
        $values = array(10, 9, 1.5, 100);
        usort($values, fn ($a, $b): int => PlotForTests::compareGroupsForTests($a, $b));
        $this->assertSame(array(1.5, 9, 10, 100), $values);
    }

    /**
     * Test that there is no trace when there is no feature.
     */
    public function testNoFeature(): void
    {
        $plot = $this->buildPlot(self::getPlotConfig('pie', 'sum'), array());
        $this->assertSame(array(), $plot->getData());
    }

    /**
     * Test that features without the configured fields are rejected.
     */
    public function testInvalidFeature(): void
    {
        $plot = PlotFactory::create($this->getProject(), self::getPlotConfig('pie', 'sum'));
        $feature = (object) array('properties' => (object) array('other' => 1));
        $this->assertFalse($plot->buildTraces(array($feature)));
    }

    /**
     * Test that a configuration without a mandatory field is rejected.
     */
    public function testMissingMandatoryField(): void
    {
        // Bar plots need an X field
        $plot = PlotFactory::create($this->getProject(), self::getPlotConfig('bar', 'sum', array('x_field' => '')));
        $this->assertFalse($plot->buildTraces(self::getFeatures()));
    }

    /**
     * Test the layout customized by the plot types.
     */
    public function testLayout(): void
    {
        // Pie without legend: small bottom margin and no axis title
        $plot = PlotFactory::create($this->getProject(), self::getPlotConfig('pie', 'sum', array('display_legend' => false)));
        $layout = $plot->getLayout();
        $this->assertFalse($layout['showlegend']);
        $this->assertEquals(10, $layout['margin']['b']);
        $this->assertArrayNotHasKey('title', $layout['xaxis']);

        // Scatter: the X axis title is the X field alias (here its name)
        $plot = PlotFactory::create($this->getProject(), self::getPlotConfig('scatter', 'sum'));
        $this->assertEquals('category', $plot->getLayout()['xaxis']['title']);
    }

    /**
     * Test that the dark theme of the project changes the text color, and the colors of the hover box.
     */
    public function testDarkTheme(): void
    {
        $plot = PlotFactory::create($this->getProject('dark'), self::getPlotConfig('pie', 'sum'));
        $plot->buildTraces(self::getFeatures());
        $this->assertEquals(array('color' => 'white'), $plot->getData()[0]['outsidetextfont']);

        // The hover of several traces: white text in a dark box
        $plot = PlotFactory::create($this->getProject('dark'), self::getTwoTracesPlotConfig('bar', array(), array()));
        $this->assertEquals('rgb(74, 74, 74)', $plot->getLayout()['hoverlabel']['bgcolor']);
        $this->assertEquals(array('color' => 'white'), $plot->getLayout()['hoverlabel']['font']);
    }

    /**
     * Test that the streamed JSON contains the same plot as getData(),
     * for raw values (stored in columns) and aggregated values.
     */
    public function testWriteJson(): void
    {
        foreach (array(array('bar', 'no'), array('pie', 'sum'), array('sunburst', 'count')) as list($type, $aggregation)) {
            // Write the plot JSON with an additional property
            $plot = $this->buildPlot(self::getPlotConfig($type, $aggregation));
            $output = fopen('php://memory', 'r+');
            $plot->writeJson($output, array('plotly' => array('script' => 'plotly.js')));
            rewind($output);
            $json = json_decode(stream_get_contents($output), true);

            // Same title, traces and layout, plus the additional property
            $this->assertEquals('Title', $json['title']);
            $this->assertSame($plot->getData(), $json['data']);
            $this->assertEquals($plot->getLayout(), $json['layout']);
            $this->assertEquals(array('script' => 'plotly.js'), $json['plotly']);
        }
    }
}
