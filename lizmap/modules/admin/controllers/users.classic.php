<?php

/**
 * Lizmap administration: list of users, with filters and sorting on one column.
 *
 * The list of the jauthdb_admin module only has a text search and keeps a
 * cumulative sorting (each clicked column is added after the previous ones, so
 * sorting on another column than the login has no visible effect).
 * This controller displays the same list, with the same template
 * (jauthdb_admin~crud_list), but:
 * - with filters on the status, the group and the first and last name,
 *   in addition to the text search,
 * - sorted on one column at a time,
 * - with a number of records that takes the filters into account, for the pagination.
 *
 * @author    3liz
 * @copyright 2026 3liz
 *
 * @see      http://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */
class usersCtrl extends jController
{
    public $pluginParams = array(
        'index' => array('jacl2.right' => 'auth.users.list'),
        'sort' => array('jacl2.right' => 'auth.users.list'),
    );

    /**
     * Name of the session variable used by jauthdb_admin to store the sorting of the list.
     * It is shared, so the list keeps the same sorting in both modules.
     */
    public const LIST_ORDER_SESSION_KEY = 'AUTHDB_CRUD_LISTORDER';

    /**
     * Values of the status filter, and the matching condition on the status property
     * (see the status list of the lizmap~account_admin form).
     */
    public const STATUS_FILTERS = array(
        'valid' => array('>=', 1),
        'new' => array('=', 0),
        'deactivated' => array('=', -1),
        'deleted' => array('=', -2),
    );

    /**
     * Names of the request parameters of the filters.
     */
    public const FILTER_PARAMETERS = array('filter', 'name', 'status', 'group');

    protected $listPageSize = 20;

    /**
     * List of users, filtered and sorted.
     *
     * @return jResponseHtml|jResponseRedirect
     */
    public function index()
    {
        $authConfig = $this->authConfig();
        if ($authConfig === null || !isset($authConfig['form'])) {
            // not a database authentication, or no form: let jauthdb_admin display its message
            return $this->redirect('jauthdb_admin~default:index');
        }

        $filters = $this->filtersFromRequest();
        $offset = $this->intParam('offset', 0, true);
        $propertiesList = $this->propertiesList($authConfig, 'listProperties');
        $filteredProperties = $this->propertiesList($authConfig, 'filteredProperties');

        $listOrder = $this->listOrder($propertiesList);
        $cond = jDao::createConditions();
        foreach ($listOrder as $name => $order) {
            $cond->addItemOrder($name, $order);
        }

        $hasResults = $this->addFilterConditions($cond, $filters, $filteredProperties);

        $dao = jDao::get($authConfig['dao'], $authConfig['profile']);
        if ($hasResults) {
            $list = $dao->findBy($cond, $offset, $this->listPageSize);
            $recordCount = $dao->countBy($cond);
        } else {
            $list = array();
            $recordCount = 0;
        }
        // total number of users, displayed with the number of users matching the filters
        $totalCount = count(array_filter($filters, 'strlen')) ? $dao->countAll() : $recordCount;

        $tpl = new jTpl();
        $tpl->assign('list', $list);
        $tpl->assign('primarykey', 'login');
        $tpl->assign('showfilter', count($filteredProperties));
        $tpl->assign('filter', $filters['filter']);
        $tpl->assign('filters', $filters);
        $tpl->assign('filterParams', array_filter($filters, 'strlen'));
        $tpl->assign('listAction', 'admin~users:index');
        $tpl->assign('listOrder', $listOrder);
        $tpl->assign('propertiesList', $propertiesList);
        $tpl->assign('controls', jForms::create($authConfig['form'], '___$$$___')->getControls());
        $tpl->assign('listPageSize', $this->listPageSize);
        $tpl->assign('page', $offset);
        $tpl->assign('recordCount', $recordCount);
        $tpl->assign('totalCount', $totalCount);
        $tpl->assign('cancreate', jAcl2::check('auth.users.create'));
        $tpl->assign('canview', jAcl2::check('auth.users.view'));

        /** @var jResponseHtml $rep */
        $rep = $this->getResponse('html');
        $rep->body->assign('MAIN', $tpl->fetch('jauthdb_admin~crud_list'));
        $rep->body->assign('selectedMenuItem', 'users');
        jForms::destroy($authConfig['form'], '___$$$___');

        return $rep;
    }

    /**
     * Sort the users list on one column.
     *
     * A click on the column used for the sorting reverses the order, a click on another
     * column sorts the list on it, in ascending order. The login is kept as a second
     * criteria, so users with the same value are always displayed in the same order.
     *
     * @return jResponseRedirect
     */
    public function sort()
    {
        /** @var jResponseRedirect $rep */
        $rep = $this->getResponse('redirect');
        $rep->action = 'admin~users:index';
        $rep->params = array_filter($this->filtersFromRequest(), 'strlen');

        $authConfig = $this->authConfig();
        $column = $this->param('column', '');
        if ($authConfig === null || !in_array($column, $this->propertiesList($authConfig, 'listProperties'), true)) {
            return $rep;
        }

        $currentOrder = array();
        if (isset($_SESSION[self::LIST_ORDER_SESSION_KEY]) && is_array($_SESSION[self::LIST_ORDER_SESSION_KEY])) {
            $currentOrder = $_SESSION[self::LIST_ORDER_SESSION_KEY];
        }
        $direction = 'asc';
        if (key($currentOrder) === $column && current($currentOrder) === 'asc') {
            $direction = 'desc';
        }

        $order = array($column => $direction);
        if ($column !== 'login') {
            $order['login'] = 'asc';
        }
        $_SESSION[self::LIST_ORDER_SESSION_KEY] = $order;

        return $rep;
    }

    /**
     * Configuration of the auth driver, if the users are stored in a database
     * (same rules as jauthdb_admin).
     *
     * @return null|array
     */
    protected function authConfig()
    {
        $plugin = jApp::coord()->getPlugin('auth');
        $driver = $plugin->config['driver'];
        if (!isset($plugin->config[$driver]['dao'])) {
            return null;
        }
        $config = $plugin->config[$driver];
        if ($driver != 'Db' && !(isset($config['compatiblewithdb']) && $config['compatiblewithdb'])) {
            return null;
        }
        if (!isset($config['profile'])) {
            $config['profile'] = '';
        }

        return $config;
    }

    /**
     * List of properties given by an option of the auth configuration.
     *
     * @param array  $authConfig
     * @param string $option     listProperties or filteredProperties
     *
     * @return string[]
     */
    protected function propertiesList($authConfig, $option)
    {
        if (isset($authConfig[$option]) && trim($authConfig[$option]) !== '') {
            return preg_split('/ *, */', trim($authConfig[$option]));
        }

        return array('login');
    }

    /**
     * Values of the filters, from the request. Unknown values are ignored.
     *
     * @return array<string, string>
     */
    protected function filtersFromRequest()
    {
        $filters = array();
        foreach (self::FILTER_PARAMETERS as $name) {
            $filters[$name] = trim((string) $this->param($name, ''));
        }
        if (!array_key_exists($filters['status'], self::STATUS_FILTERS)) {
            $filters['status'] = '';
        }

        return $filters;
    }

    /**
     * Sorting of the list, stored in the session, limited to the listed properties.
     *
     * @param string[] $propertiesList
     *
     * @return array<string, string>
     */
    protected function listOrder($propertiesList)
    {
        $listOrder = array();
        if (isset($_SESSION[self::LIST_ORDER_SESSION_KEY]) && is_array($_SESSION[self::LIST_ORDER_SESSION_KEY])) {
            foreach ($_SESSION[self::LIST_ORDER_SESSION_KEY] as $name => $order) {
                if (in_array($name, $propertiesList, true) && in_array($order, array('asc', 'desc'), true)) {
                    $listOrder[$name] = $order;
                }
            }
        }
        if (!count($listOrder)) {
            $listOrder = array('login' => 'asc');
        }

        return $listOrder;
    }

    /**
     * Add the conditions of the filters.
     *
     * @param jDaoConditions $cond
     * @param array          $filters
     * @param string[]       $filteredProperties properties used by the text search
     *
     * @return bool false if no user can match the filters
     */
    protected function addFilterConditions($cond, $filters, $filteredProperties)
    {
        // Text search, as in jauthdb_admin: in any of the filtered properties
        if ($filters['filter'] !== '' && count($filteredProperties)) {
            $cond->startGroup('OR');
            foreach ($filteredProperties as $prop) {
                $cond->addCondition($prop, 'LIKE', '%'.$filters['filter'].'%');
            }
            $cond->endGroup();
        }

        // First and last name: each word must be found in the first name or in the last name
        if ($filters['name'] !== '') {
            foreach (preg_split('/\s+/', $filters['name']) as $word) {
                $cond->startGroup('OR');
                $cond->addCondition('firstname', 'LIKE', '%'.$word.'%');
                $cond->addCondition('lastname', 'LIKE', '%'.$word.'%');
                $cond->endGroup();
            }
        }

        if ($filters['status'] !== '') {
            list($operator, $value) = self::STATUS_FILTERS[$filters['status']];
            $cond->addCondition('status', $operator, $value);
        }

        // Group: the groups can be stored in another database, so filter on the logins of its users
        if ($filters['group'] !== '') {
            $logins = array();
            foreach (jAcl2DbUserGroup::getUsersList($filters['group']) as $userGroup) {
                $logins[] = $userGroup->login;
            }
            if (!count($logins)) {
                return false;
            }
            $cond->addCondition('login', 'IN', $logins);
        }

        return true;
    }
}
