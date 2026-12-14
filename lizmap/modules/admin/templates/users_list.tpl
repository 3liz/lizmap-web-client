<div class="admin-page-header">
    <h1>{@jauthdb_admin~crud.title.list@}</h1>
    {if $cancreate}
    <a href="{jurl 'jauthdb_admin~default:precreate'}" class="crud-link btn btn-primary">{@jauthdb_admin~crud.link.create.record@}</a>
    {/if}
</div>

<div class="users-filters">
    {zone 'admin~users_filters', array('filters'=>$filters, 'sort'=>$sortedColumn, 'dir'=>$sortDirection)}

{if $canview}
    <form action="{formurl 'jauthdb_admin~default:view'}" method="get" class="users-view-form">
        <label for="search-login" class="form-label">{@jauthdb_admin~crud.title.view@}</label>
        <div class="input-group">
            <input id="search-login" name="j_user_login" class="form-control" data-link="{jurl 'jauthdb_admin~default:autocomplete'}">
            <button type="submit" class="btn">{@jauthdb_admin~crud.link.view.record@}</button>
        </div>
    </form>
{/if}
</div>

{* Columns defined by LizmapAdmin\UsersList. The list is sorted on one column (sort and dir
   parameters), the login being only a second criteria *}
<p class="users-list-count">
{if $recordCount < $totalCount}
    {jlocale 'admin~user.list.count.filtered', array($recordCount, $totalCount)}
{else}
    {jlocale 'admin~user.list.count', array($recordCount)}
{/if}
</p>

<div class="card table-responsive">
<table class="records-list users-list table table-striped table-hover">
<thead>
<tr>
    {foreach $columns as $col}
    {if $col == $sortedColumn && $sortDirection == 'asc'}{assign $nextDirection = 'desc'}{else}{assign $nextDirection = 'asc'}{/if}
    <th scope="col" class="users-list-{$col}{if $col != 'login' && $col != 'email'} d-none d-lg-table-cell{/if}">
        <a class="sort-link{if $col == $sortedColumn} sorted-{$sortDirection}{/if}"
           href="{jurl 'jauthdb_admin~default:index', array_merge($filterParams, array('sort'=>$col, 'dir'=>$nextDirection))}">{$labels[$col]|eschtml}</a>
    </th>
    {/foreach}
</tr>
</thead>
<tbody>
{foreach $list as $record}
<tr>
    {foreach $columns as $col}
    <td class="users-list-{$col}{if $col != 'login' && $col != 'email'} d-none d-lg-table-cell{/if}">
    {if $col == 'login'}
        {if !empty($record->firstname) || !empty($record->lastname)}{assign $initials = mb_substr(strval($record->firstname), 0, 1).mb_substr(strval($record->lastname), 0, 1)}{else}{assign $initials = mb_substr($record->login, 0, 1)}{/if}
        {if $canview}<a class="users-list-name" href="{jurl 'jauthdb_admin~default:view',array('j_user_login'=>$record->login)}">{else}<span class="users-list-name">{/if}
            <span class="user-initials" aria-hidden="true">{=mb_strtoupper($initials)|eschtml}</span>
            <span>{$record->login|eschtml}</span>
        {if $canview}</a>{else}</span>{/if}
    {elseif $col == 'email'}
        {if !empty($record->email)}<a href="mailto:{$record->email|eschtml}">{$record->email|eschtml}</a>{/if}
    {elseif $col == 'phonenumber'}
        {if !empty($record->phonenumber)}<a href="tel:{=preg_replace('/[^0-9+]/', '', strval($record->phonenumber))}">{$record->phonenumber|eschtml}</a>{/if}
    {elseif $col == 'status'}
        {assign $status = $statuses[$userStatus[$record->login]]}
        <span class="badge {$status['badge']}">{jlocale $status['label']}</span>
    {elseif isset($record->$col)}
        {$record->$col|eschtml}
    {/if}
    </td>
    {/foreach}
</tr>
{/foreach}
{if $recordCount == 0}
<tr><td colspan="{=count($columns)}" class="users-list-empty">{@admin~user.list.no.result@}</td></tr>
{/if}
</tbody>
</table>
</div>

{if $recordCount > $listPageSize}
<div class="record-pages-list mt-3">{pagelinks_bootstrap 'jauthdb_admin~default:index', $listParams, $recordCount, $page, $listPageSize, 'offset' }</div>
{/if}
