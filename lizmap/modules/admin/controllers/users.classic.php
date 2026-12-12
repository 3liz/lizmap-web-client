<?php

/**
 * Lizmap administration: sorting of the users list.
 *
 * The users list is displayed by jauthdb_admin~default:index, with the
 * admin~users_list zone. Its sorting is cumulative (each clicked column is added
 * after the previous ones), so the column headers of the zone use this action,
 * which sorts the list on one column at a time.
 *
 * @author    3liz
 * @copyright 2026 3liz
 *
 * @see      http://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */

use LizmapAdmin\UsersList;

class usersCtrl extends jController
{
    public $pluginParams = array(
        'sort' => array('jacl2.right' => 'auth.users.list'),
    );

    /**
     * Sort the users list on one column, then display the list, keeping the filters.
     *
     * @return jResponseRedirect
     */
    public function sort()
    {
        /** @var jResponseRedirect $rep */
        $rep = $this->getResponse('redirect');
        $rep->action = 'jauthdb_admin~default:index';
        $rep->params = UsersList::activeFilters(UsersList::filtersFromRequest(function ($name) {
            return $this->param($name, '');
        }));

        $storedOrder = isset($_SESSION[UsersList::LIST_ORDER_SESSION_KEY]) ? $_SESSION[UsersList::LIST_ORDER_SESSION_KEY] : null;
        $order = UsersList::sortOn($storedOrder, (string) $this->param('column', ''));
        if ($order !== null) {
            $_SESSION[UsersList::LIST_ORDER_SESSION_KEY] = $order;
        }

        return $rep;
    }
}
