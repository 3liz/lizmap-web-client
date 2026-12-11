<?php

use LizmapAdmin\UsersList;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\TestCase;

/**
 * Tests of the columns, filters and sorting of the users list.
 *
 * @internal
 */
#[CoversNothing]
class UsersListTest extends TestCase
{
    /**
     * Function returning request parameters from an array, as the zone and the controller do.
     *
     * @param array<string, mixed> $params
     *
     * @return callable
     */
    protected static function params(array $params)
    {
        return function ($name) use ($params) {
            return array_key_exists($name, $params) ? $params[$name] : '';
        };
    }

    public function testColumns(): void
    {
        $this->assertSame('login', UsersList::COLUMNS[0]);
        // the text search only uses columns of the list
        $this->assertSame(array(), array_diff(UsersList::SEARCH_COLUMNS, UsersList::COLUMNS));
        $this->assertNotContains('status', UsersList::SEARCH_COLUMNS);
    }

    public function testFiltersFromRequest(): void
    {
        $filters = UsersList::filtersFromRequest(self::params(array(
            'filter' => '  rossi ',
            'name' => 'Maria',
            'status' => 'new',
            'group' => 'admins',
            'other' => 'ignored',
        )));
        $this->assertSame(
            array('filter' => 'rossi', 'name' => 'Maria', 'status' => 'new', 'group' => 'admins'),
            $filters
        );

        // unknown status, missing and non-string parameters
        $filters = UsersList::filtersFromRequest(self::params(array(
            'status' => 'unknown',
            'group' => array('admins'),
        )));
        $this->assertSame(
            array('filter' => '', 'name' => '', 'status' => '', 'group' => ''),
            $filters
        );
    }

    public function testActiveFilters(): void
    {
        $this->assertSame(
            array('name' => 'Maria', 'group' => '0'),
            UsersList::activeFilters(array('filter' => '', 'name' => 'Maria', 'status' => '', 'group' => '0'))
        );
    }

    public function testListOrder(): void
    {
        $this->assertSame(array('login' => 'asc'), UsersList::listOrder(null));
        $this->assertSame(array('login' => 'asc'), UsersList::listOrder('login'));
        $this->assertSame(array('login' => 'asc'), UsersList::listOrder(array()));
        $this->assertSame(
            array('email' => 'desc', 'login' => 'asc'),
            UsersList::listOrder(array('email' => 'desc', 'login' => 'asc'))
        );
        // properties which are not columns of the list, and bad directions, are ignored
        $this->assertSame(
            array('lastname' => 'asc'),
            UsersList::listOrder(array('password' => 'asc', 'email' => 'up', 'lastname' => 'asc'))
        );
        $this->assertSame(array('login' => 'asc'), UsersList::listOrder(array('password' => 'asc')));
    }

    public function testSortOn(): void
    {
        // a click on another column: ascending order, the login as a second criteria
        $this->assertSame(
            array('email' => 'asc', 'login' => 'asc'),
            UsersList::sortOn(null, 'email')
        );
        // a second click on the same column: descending order
        $this->assertSame(
            array('email' => 'desc', 'login' => 'asc'),
            UsersList::sortOn(array('email' => 'asc', 'login' => 'asc'), 'email')
        );
        // a third click: ascending order again
        $this->assertSame(
            array('email' => 'asc', 'login' => 'asc'),
            UsersList::sortOn(array('email' => 'desc', 'login' => 'asc'), 'email')
        );
        // the sorting is not cumulative
        $this->assertSame(
            array('lastname' => 'asc', 'login' => 'asc'),
            UsersList::sortOn(array('email' => 'desc', 'login' => 'asc'), 'lastname')
        );
        // the login alone
        $this->assertSame(array('login' => 'desc'), UsersList::sortOn(null, 'login'));
        $this->assertSame(array('login' => 'asc'), UsersList::sortOn(array('login' => 'desc'), 'login'));
        // not a column of the list
        $this->assertNull(UsersList::sortOn(null, 'password'));
        $this->assertNull(UsersList::sortOn(null, ''));
    }

    public function testAddFilterConditionsNoFilter(): void
    {
        $cond = new jDaoConditions();
        $filters = array('filter' => '', 'name' => '', 'status' => '', 'group' => '');
        $this->assertTrue(UsersList::addFilterConditions($cond, $filters));
        $this->assertFalse($cond->hasConditions());
    }

    public function testAddFilterConditions(): void
    {
        $cond = new jDaoConditions();
        $filters = array('filter' => 'kiss', 'name' => 'User  Testa', 'status' => 'valid', 'group' => 'group_a');
        $this->assertTrue(UsersList::addFilterConditions($cond, $filters, array('user_in_group_a')));

        $groups = $cond->condition->group;
        // text search: one OR group on the searched columns
        $this->assertSame('OR', $groups[0]->glueOp);
        $this->assertSame(
            UsersList::SEARCH_COLUMNS,
            array_column($groups[0]->conditions, 'field_id')
        );
        $this->assertSame('%kiss%', $groups[0]->conditions[0]['value']);
        // name: one OR group (first name or last name) for each word
        $this->assertCount(3, $groups);
        $this->assertSame(array('firstname', 'lastname'), array_column($groups[1]->conditions, 'field_id'));
        $this->assertSame('%User%', $groups[1]->conditions[0]['value']);
        $this->assertSame('%Testa%', $groups[2]->conditions[1]['value']);
        // status and group
        $conditions = $cond->condition->conditions;
        $this->assertSame(array('status', '>=', 1), array($conditions[0]['field_id'], $conditions[0]['operator'], $conditions[0]['value']));
        $this->assertSame(array('login', 'IN', array('user_in_group_a')), array($conditions[1]['field_id'], $conditions[1]['operator'], $conditions[1]['value']));
    }

    public function testAddFilterConditionsEmptyGroup(): void
    {
        $cond = new jDaoConditions();
        $filters = array('filter' => '', 'name' => '', 'status' => '', 'group' => 'empty_group');
        $this->assertFalse(UsersList::addFilterConditions($cond, $filters, array()));
    }
}
