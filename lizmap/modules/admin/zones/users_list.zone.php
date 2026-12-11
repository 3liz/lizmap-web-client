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
        $authConfig = self::authConfig();
        $request = jApp::coord()->request;

        $filters = UsersList::filtersFromRequest(function ($name) use ($request) {
            return $request->getParam($name, '');
        });
        $offset = intval($request->getParam('offset', 0));
        if ($offset < 0) {
            $offset = 0;
        }

        $storedOrder = isset($_SESSION[UsersList::LIST_ORDER_SESSION_KEY]) ? $_SESSION[UsersList::LIST_ORDER_SESSION_KEY] : null;
        $listOrder = UsersList::listOrder($storedOrder);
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

        $dao = jDao::get($authConfig['dao'], $authConfig['profile']);
        if ($hasResults) {
            $list = $dao->findBy($cond, $offset, UsersList::PAGE_SIZE);
            $recordCount = $dao->countBy($cond);
        } else {
            $list = array();
            $recordCount = 0;
        }
        $activeFilters = UsersList::activeFilters($filters);
        $totalCount = count($activeFilters) ? $dao->countAll() : $recordCount;

        $labels = array();
        $form = jForms::create($authConfig['form'], '___$$$___');
        foreach (UsersList::COLUMNS as $col) {
            $control = $form->getControl($col);
            $labels[$col] = $control ? $control->label : $col;
        }
        jForms::destroy($authConfig['form'], '___$$$___');

        $this->_tpl->assign('list', $list);
        $this->_tpl->assign('columns', UsersList::COLUMNS);
        $this->_tpl->assign('labels', $labels);
        $this->_tpl->assign('filters', $filters);
        $this->_tpl->assign('filterParams', $activeFilters);
        $this->_tpl->assign('listOrder', $listOrder);
        $this->_tpl->assign('sortedColumn', key($listOrder));
        $this->_tpl->assign('listPageSize', UsersList::PAGE_SIZE);
        $this->_tpl->assign('page', $offset);
        $this->_tpl->assign('recordCount', $recordCount);
        $this->_tpl->assign('totalCount', $totalCount);
        $this->_tpl->assign('cancreate', jAcl2::check('auth.users.create'));
        $this->_tpl->assign('canview', jAcl2::check('auth.users.view'));
    }

    /**
     * Configuration of the auth driver used by jauthdb_admin.
     *
     * The zone is only displayed by jauthdb_admin~default:index, which checks that
     * the users are stored in a database and that a form is defined.
     *
     * @return array
     */
    public static function authConfig()
    {
        $plugin = jApp::coord()->getPlugin('auth');
        $config = $plugin->config[$plugin->config['driver']];
        if (!isset($config['profile'])) {
            $config['profile'] = '';
        }

        return $config;
    }
}
