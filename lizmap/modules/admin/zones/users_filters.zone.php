<?php

/**
 * Filters of the users list: text search, first and last name, status and group.
 *
 * It is displayed by the admin~users_list zone, and the form is sent to
 * jauthdb_admin~default:index, which displays this zone.
 *
 * @author    3liz
 * @copyright 2026 3liz
 *
 * @see      http://3liz.com
 *
 * @license    Mozilla Public License : http://www.mozilla.org/MPL/
 */

use LizmapAdmin\UsersList;

class users_filtersZone extends jZone
{
    protected $_tplname = 'users_filters';

    protected function _prepareTpl()
    {
        // values of all the filters, from UsersList::filtersFromRequest()
        $filters = $this->param('filters');

        $groups = array();
        foreach (jAcl2DbUserGroup::getGroupList() as $group) {
            $groups[$group->id_aclgrp] = $group->name;
        }

        $this->_tpl->assign('filters', $filters);
        // the sorting of the list is kept when the filters change
        $this->_tpl->assign('sort', $this->param('sort'));
        $this->_tpl->assign('dir', $this->param('dir'));
        $this->_tpl->assign('statuses', UsersList::STATUSES);
        $this->_tpl->assign('groups', $groups);
        $this->_tpl->assign('hasFilters', count(UsersList::activeFilters($filters)) > 0);
    }
}
