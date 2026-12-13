<?php

/**
 * Construct the toolbar content.
 *
 * @author    3liz
 * @copyright 2014 3liz
 *
 * @see      http://3liz.com
 *
 * @license    Mozilla Public License : http://www.mozilla.org/MPL/
 */
class map_dockZone extends jZone
{
    protected $_tplname = 'map_dock';

    protected function _prepareTpl()
    {
        // ID of the left panel rendered opened, the layers panel by default
        $this->_tpl->assign('openedDock', $this->param('openedDock') ?? 'switcher');
    }
}
