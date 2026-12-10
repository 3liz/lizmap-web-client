<?php

/**
 * Filters of the users list: text search, first and last name, status and group.
 *
 * It is displayed by the template of the users list (jauthdb_admin~crud_list),
 * whether the list comes from jauthdb_admin or from admin~users:index,
 * and the form is always sent to admin~users:index, which applies all the filters.
 *
 * @author    3liz
 * @copyright 2026 3liz
 *
 * @see      http://3liz.com
 *
 * @license    Mozilla Public License : http://www.mozilla.org/MPL/
 */
class users_filtersZone extends jZone
{
    protected $_tplname = 'users_filters';

    protected function _prepareTpl()
    {
        $filters = array_merge(
            array('filter' => '', 'name' => '', 'status' => '', 'group' => ''),
            (array) $this->param('filters', array())
        );

        $statuses = array(
            'valid' => jLocale::get('jcommunity~account.form.status.valid'),
            'new' => jLocale::get('jcommunity~account.form.status.newuser'),
            'deactivated' => jLocale::get('jcommunity~account.form.status.deactivate'),
            'deleted' => jLocale::get('jcommunity~account.form.status.deleted'),
        );

        $groups = array();
        foreach (jAcl2DbUserGroup::getGroupList() as $group) {
            $groups[$group->id_aclgrp] = $group->name;
        }

        $this->_tpl->assign('filters', $filters);
        $this->_tpl->assign('showKeyword', (bool) $this->param('showKeyword', true));
        $this->_tpl->assign('statuses', $statuses);
        $this->_tpl->assign('groups', $groups);
        $this->_tpl->assign('hasFilters', count(array_filter($filters, 'strlen')) > 0);
    }
}
