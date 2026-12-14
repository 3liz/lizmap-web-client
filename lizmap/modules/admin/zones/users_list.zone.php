<?php

/**
 * List of users, with filters, sorting on one column and pagination.
 *
 * It is displayed by the template of the jauthdb_admin users list (crud_list),
 * overridden by the Lizmap theme, so the list is the same whatever the page which
 * leads to it (menu, or redirection after a creation or a deletion by jauthdb_admin).
 *
 * @author    3liz
 * @copyright 2026 3liz
 *
 * @see      http://3liz.com
 *
 * @license    Mozilla Public License : http://www.mozilla.org/MPL/
 */

use LizmapAdmin\UsersList;

class users_listZone extends jZone
{
    protected $_tplname = 'users_list';

    protected function _prepareTpl()
    {
        // The zone is only displayed by jauthdb_admin~default:index, which checks that
        // the users are stored in a database and that a form is defined
        $authConfig = jAuth::getDriverConfig();
        $profile = isset($authConfig['profile']) ? $authConfig['profile'] : '';
        $request = jApp::coord()->request;

        $filters = UsersList::filtersFromRequest(function ($name) use ($request) {
            return $request->getParam($name, '');
        });
        $offset = max(0, intval($request->getParam('offset', 0)));
        $listOrder = UsersList::listOrder($request->getParam('sort'), $request->getParam('dir'));

        $cond = jDao::createConditions();
        foreach ($listOrder as $name => $order) {
            $cond->addItemOrder($name, $order);
        }

        $groupLogins = null;
        if ($filters['group'] !== '') {
            $groupLogins = array();
            foreach (jAcl2DbUserGroup::getUsersList($filters['group']) as $userGroup) {
                $groupLogins[] = $userGroup->login;
            }
        }
        $hasResults = UsersList::addFilterConditions($cond, $filters, $groupLogins);

        $dao = jDao::get($authConfig['dao'], $profile);
        $list = array();
        $userStatus = array();
        $recordCount = 0;
        if ($hasResults) {
            foreach ($dao->findBy($cond, $offset, UsersList::PAGE_SIZE) as $record) {
                $list[] = $record;
                $userStatus[$record->login] = UsersList::statusKey($record->status);
            }
            $recordCount = $dao->countBy($cond);
        }
        $activeFilters = UsersList::activeFilters($filters);
        $totalCount = count($activeFilters) ? $dao->countAll() : $recordCount;

        $labels = array();
        $controls = jForms::create($authConfig['form'], '___$$$___')->getControls();
        foreach (UsersList::COLUMNS as $col) {
            $labels[$col] = isset($controls[$col]) ? $controls[$col]->label : $col;
        }
        jForms::destroy($authConfig['form'], '___$$$___');

        $sortedColumn = key($listOrder);
        $this->_tpl->assign('list', $list);
        $this->_tpl->assign('columns', UsersList::COLUMNS);
        $this->_tpl->assign('labels', $labels);
        $this->_tpl->assign('statuses', UsersList::STATUSES);
        $this->_tpl->assign('userStatus', $userStatus);
        $this->_tpl->assign('filters', $filters);
        $this->_tpl->assign('filterParams', $activeFilters);
        // parameters of the pagination links: filters and sorting
        $this->_tpl->assign('listParams', array_merge($activeFilters, array('sort' => $sortedColumn, 'dir' => $listOrder[$sortedColumn])));
        $this->_tpl->assign('sortedColumn', $sortedColumn);
        $this->_tpl->assign('sortDirection', $listOrder[$sortedColumn]);
        $this->_tpl->assign('listPageSize', UsersList::PAGE_SIZE);
        $this->_tpl->assign('page', $offset);
        $this->_tpl->assign('recordCount', $recordCount);
        $this->_tpl->assign('totalCount', $totalCount);
        $this->_tpl->assign('cancreate', jAcl2::check('auth.users.create'));
        $this->_tpl->assign('canview', jAcl2::check('auth.users.view'));
    }
}
