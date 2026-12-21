<?php

/**
 * Bar plot, vertical or horizontal.
 *
 * @author    3liz
 * @copyright 2017-2026 3liz
 *
 * @see      https://3liz.com
 *
 * @license    Mozilla Public License
 */

namespace LizmapDataviz\Plot;

class BarPlot extends AbstractPlot
{
    public const TYPE = 'bar';

    /** The unit of the values is displayed */
    protected const UNIT = true;

    protected const FEATURE_COLORS = self::FEATURE_COLORS_MARKER_COLOR;

    /** The bars can be combined with lines */
    protected const COMBINABLE_TRACE_TYPES = array(ScatterPlot::TYPE);

    /** The traces can be displayed on a secondary value axis */
    protected const SECONDARY_AXIS = true;

    /**
     * Get the trace template of the plot type.
     *
     * @return array the Plotly trace properties, with empty data
     */
    protected function getTraceTemplate(): array
    {
        return self::getBarTraceTemplate($this->horizontal);
    }

    /**
     * Get the template of a bar trace combined in a plot of another type.
     *
     * @param bool $horizontal the plot displays horizontal bars: the categories are on the Y axis
     *
     * @return array the Plotly trace properties, with empty data
     */
    public static function getCombinedTraceTemplate(bool $horizontal): array
    {
        return self::getBarTraceTemplate($horizontal);
    }

    /**
     * Tell if the plot displays horizontal bars: the categories are then on the Y axis.
     *
     * @return bool true if the horizontal option is set
     */
    protected function isHorizontal(): bool
    {
        return $this->horizontal;
    }

    /**
     * Get the template of a bar trace.
     *
     * @param bool $horizontal true for horizontal bars
     *
     * @return array the Plotly trace properties, with empty data
     */
    private static function getBarTraceTemplate(bool $horizontal): array
    {
        return array(
            'type' => 'bar',
            'name' => '',
            'y' => array(),
            'x' => array(),
            'ids' => null,
            'text' => array(),
            'marker' => array(
                'color' => 'orange',
                'colorscale' => null,
                'showscale' => false,
                'reversescale' => false,
                'colorbar' => array(
                    'len' => '0.8',
                ),
                'line' => array(
                    'color' => null,
                    'width' => null,
                ),
            ),
            'textinfo' => 'none',
            'orientation' => $horizontal ? 'h' : 'v',
        );
    }

    /**
     * Customize the layout for the plot type.
     *
     * No axis title is displayed.
     *
     * @param array $layout the default layout
     *
     * @return array the layout of the plot type
     */
    protected function customizeLayout(array $layout): array
    {
        // Stack the bars of the traces if configured, when there are several bar traces
        $barTraces = array_filter($this->traceTypes, fn (string $type): bool => $type === self::TYPE);
        if (count($barTraces) > 1 && $this->stacked) {
            $layout['barmode'] = 'stack';
        }

        return $layout;
    }
}
