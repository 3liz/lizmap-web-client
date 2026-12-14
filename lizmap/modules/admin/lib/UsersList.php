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
 * The filters and the sorting are request parameters, so a filtered and sorted list
 * can be bookmarked.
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
     * Statuses of the users (see the status list of the lizmap~account_admin form):
     * condition on the status property, label and class of the badge.
     */
    public const STATUSES = array(
        'valid' => array('operator' => '>=', 'value' => 1, 'label' => 'jcommunity~account.form.status.valid', 'badge' => 'text-bg-success'),
        'new' => array('operator' => '=', 'value' => 0, 'label' => 'jcommunity~account.form.status.newuser', 'badge' => 'text-bg-warning'),
        'deactivated' => array('operator' => '=', 'value' => -1, 'label' => 'jcommunity~account.form.status.deactivate', 'badge' => 'text-bg-secondary'),
        'deleted' => array('operator' => '=', 'value' => -2, 'label' => 'jcommunity~account.form.status.deleted', 'badge' => 'text-bg-danger'),
    );

    /**
     * Names of the request parameters of the filters.
     */
    public const FILTER_PARAMETERS = array('filter', 'name', 'status', 'group');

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
        if (!array_key_exists($filters['status'], self::STATUSES)) {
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
     * Sorting of the list, from the sort and dir request parameters.
     *
     * The list is sorted on one column. The login is kept as a second criteria,
     * so users with the same value are always displayed in the same order.
     *
     * @param mixed $column    sorted column, the login if it is not a column of the list
     * @param mixed $direction asc or desc
     *
     * @return array<string, string> property => asc|desc
     */
    public static function listOrder($column, $direction)
    {
        if (!in_array($column, self::COLUMNS, true)) {
            $column = 'login';
        }
        $order = array($column => ($direction === 'desc' ? 'desc' : 'asc'));
        if ($column !== 'login') {
            $order['login'] = 'asc';
        }

        return $order;
    }

    /**
     * Status of a user, as a key of STATUSES.
     *
     * @param int|string $value value of the status property
     *
     * @return string
     */
    public static function statusKey($value)
    {
        foreach (self::STATUSES as $key => $status) {
            if ($status['operator'] === '>=' ? $value >= $status['value'] : $value == $status['value']) {
                return $key;
            }
        }

        return 'deleted';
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
            $status = self::STATUSES[$filters['status']];
            $cond->addCondition('status', $status['operator'], $status['value']);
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
