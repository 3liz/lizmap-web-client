<?php

/**
 * Scatter plot.
 *
 * @author    3liz
 * @copyright 2017-2026 3liz
 *
 * @see      https://3liz.com
 *
 * @license    Mozilla Public License
 */

namespace LizmapDataviz\Plot;

class ScatterPlot extends AbstractPlot
{
    public const TYPE = 'scatter';

    /** The unit of the values is displayed */
    protected const UNIT = true;

    protected const FEATURE_COLORS = self::FEATURE_COLORS_MARKER_COLOR;

    protected const SORT_BY_X = true;

    /** The lines can be combined with bars */
    protected const COMBINABLE_TRACE_TYPES = array(BarPlot::TYPE);

    /** The traces can be displayed on a secondary value axis */
    protected const SECONDARY_AXIS = true;

    /**
     * Get the trace template of the plot type.
     *
     * @return array the Plotly trace properties, with empty data
     */
    protected function getTraceTemplate(): array
    {
        return self::getCombinedTraceTemplate(false);
    }

    /**
     * Get the template of a scatter trace, also used when it is combined in a plot of another type.
     *
     * The orientation of the plot does not change the template: the values
     * are set in the right properties by the plot.
     *
     * @param bool $horizontal the plot displays horizontal bars, not used
     *
     * @return array the Plotly trace properties, with empty data
     */
    public static function getCombinedTraceTemplate(bool $horizontal): array
    {
        return array(
            'type' => 'scattergl',
            'name' => '',
            'y' => array(),
            'x' => array(),
            'text' => array(),
            'marker' => array(
                'color' => 'orange',
                'colorscale' => null,
                'showscale' => false,
                'reversescale' => false,
                'colorbar' => array(
                    'len' => '0.8',
                ),
                'size' => null,
                'symbol' => null,
                'line' => array(
                    'color' => null,
                    'width' => null,
                ),
            ),
            'mode' => 'lines',
            'textinfo' => 'none',
            'opacity' => null,
        );
    }
}
