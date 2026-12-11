<?php

/**
 * Lizmap administration: list of users, with filters and sorting on one column.
 *
 * @author    3liz
 * @copyright 2026 3liz
 *
 * @see      http://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */

namespace LizmapAdmin;

/**
 * Columns, filters and sorting of the users list.
 *
 * The list is displayed by the jauthdb_admin~default:index action, whose template
 * (crud_list) is overridden by the Lizmap theme to display the admin~users_list zone.
 * The columns are defined here, so the authentication configuration
 * (listProperties and filteredProperties options of jauthdb_admin) is not needed.
 */
class UsersList
{
    /**
     * Columns of the list, in display order. The login is always the first one.
     */
    public const COLUMNS = array('login', 'firstname', 'lastname', 'organization', 'email', 'phonenumber', 'status');

    /**
     * Properties used by the text search.
     */
    public const SEARCH_COLUMNS = array('login', 'firstname', 'lastname', 'organization', 'email', 'phonenumber');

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

    /**
     * Name of the session variable used by jauthdb_admin to store the sorting of the list.
     */
    public const LIST_ORDER_SESSION_KEY = 'AUTHDB_CRUD_LISTORDER';

    /**
     * Number of users displayed on a page.
     */
    public const PAGE_SIZE = 20;

    /**
     * Values of the filters, from the request parameters. Unknown values are ignored.
     *
     * @param callable $getParam function returning the value of a request parameter, from its name
     *
     * @return array<string, string>
     */
    public static function filtersFromRequest(callable $getParam)
    {
        $filters = array();
        foreach (self::FILTER_PARAMETERS as $name) {
            $value = $getParam($name);
            $filters[$name] = is_string($value) ? trim($value) : '';
        }
        if (!array_key_exists($filters['status'], self::STATUS_FILTERS)) {
            $filters['status'] = '';
        }

        return $filters;
    }

    /**
     * Filters which have a value, to keep them in the URLs of the list.
     *
     * @param array<string, string> $filters
     *
     * @return array<string, string>
     */
    public static function activeFilters(array $filters)
    {
        return array_filter($filters, 'strlen');
    }

    /**
     * Sorting of the list, from the value stored in the session.
     *
     * Only the columns of the list are kept, so a sorting stored by jauthdb_admin
     * on other properties is ignored.
     *
     * @param mixed $storedOrder value stored in the session
     *
     * @return array<string, string> property => asc|desc
     */
    public static function listOrder($storedOrder)
    {
        $listOrder = array();
        if (is_array($storedOrder)) {
            foreach ($storedOrder as $name => $order) {
                if (in_array($name, self::COLUMNS, true) && in_array($order, array('asc', 'desc'), true)) {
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
     * New sorting of the list, after a click on a column.
     *
     * A click on the column used for the sorting reverses the order, a click on another
     * column sorts the list on it, in ascending order. The login is kept as a second
     * criteria, so users with the same value are always displayed in the same order.
     *
     * @param mixed  $storedOrder value stored in the session
     * @param string $column      clicked column
     *
     * @return null|array<string, string> null if the column is not a column of the list
     */
    public static function sortOn($storedOrder, $column)
    {
        if (!in_array($column, self::COLUMNS, true)) {
            return null;
        }

        $currentOrder = self::listOrder($storedOrder);
        $direction = 'asc';
        if (key($currentOrder) === $column && current($currentOrder) === 'asc') {
            $direction = 'desc';
        }

        $order = array($column => $direction);
        if ($column !== 'login') {
            $order['login'] = 'asc';
        }

        return $order;
    }

    /**
     * Add the conditions of the filters.
     *
     * @param \jDaoConditions       $cond
     * @param array<string, string> $filters     values of the filters
     * @param null|string[]         $groupLogins logins of the users of the group filter,
     *                                           null if there is no group filter
     *
     * @return bool false if no user can match the filters
     */
    public static function addFilterConditions($cond, array $filters, $groupLogins = null)
    {
        // Text search: in any of the searched properties
        if ($filters['filter'] !== '') {
            $cond->startGroup('OR');
            foreach (self::SEARCH_COLUMNS as $prop) {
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
        if ($groupLogins !== null) {
            if (!count($groupLogins)) {
                return false;
            }
            $cond->addCondition('login', 'IN', $groupLogins);
        }

        return true;
    }
}
