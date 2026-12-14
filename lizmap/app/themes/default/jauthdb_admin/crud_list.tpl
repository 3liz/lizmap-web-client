{meta_html assets 'jauthdb_admin'}
{* List of users of jauthdb_admin~default:index. Columns: properties of the listProperties
   parameter, search on the properties of filteredProperties ([jauthdb_admin] section of the
   configuration), the login being always the first column *}

<div class="admin-page-header">
    <h1>{@jauthdb_admin~crud.title.list@}</h1>
    {if $cancreate}
    <a href="{jurl 'jauthdb_admin~default:precreate'}" class="crud-link btn btn-primary">{@jauthdb_admin~crud.link.create.record@}</a>
    {/if}
</div>

<div class="users-filters">
{if $showfilter}
    <form action="{formurl 'jauthdb_admin~default:index'}" method="get" role="search">
        <div class="input-group">
            <label for="user-list-filter" class="input-group-text">{@jauthdb_admin~crud.search.form.keyword.label@}</label>
            <input type="search" class="form-control" name="filter" value="{$filter|eschtml}" id="user-list-filter" />
            <button type="submit" class="btn">{@jauthdb_admin~crud.search.button.label@}</button>
        </div>
    </form>
{/if}

{if $canview}
    <form action="{formurl 'jauthdb_admin~default:view'}" method="get">
        <div class="input-group">
            <label for="search-login" class="input-group-text">{@jauthdb_admin~crud.title.view@}</label>
            <input id="search-login" name="j_user_login" class="form-control" data-link="{jurl 'jauthdb_admin~default:autocomplete'}">
            <button type="submit" class="btn">{@jauthdb_admin~crud.link.view.record@}</button>
        </div>
    </form>
{/if}
</div>

{* totalRecordCount: number of all users, when jauthdb_admin provides it *}
<p class="users-list-count">
{if $filter && isset($totalRecordCount) && $recordCount < $totalRecordCount}
    {jlocale 'admin~user.list.count.filtered', array($recordCount, $totalRecordCount)}
{else}
    {jlocale 'admin~user.list.count', array($recordCount)}
{/if}
</p>

{* the arrow of the sorting is displayed on the first sorted column only *}
{assign $sortedColumn = key($listOrder)}
{assign $columns = $propertiesList}
{if !in_array('login', $columns)}{assign $columns = array_merge(array('login'), $columns)}{/if}
<div class="card table-responsive">
<table class="records-list users-list table table-striped table-hover">
<thead>
<tr>
    {foreach $columns as $col}
    <th scope="col" class="users-list-{$col}{if $col != 'login' && $col != 'email'} d-none d-lg-table-cell{/if}">
        {if isset($controls[$col])}{assign $label = $controls[$col]->label}{else}{assign $label = $col}{/if}
        {if in_array($col, $propertiesList)}
        <a class="sort-link{if $col == $sortedColumn} sorted-{$listOrder[$col]}{/if}"
           href="{jurl 'jauthdb_admin~default:index', array('listorder'=>$col, 'filter'=>$filter)}">{$label|eschtml}</a>
        {else}
        {$label|eschtml}
        {/if}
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
        {* the login is a link to the user page, with the initials of the user *}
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
        {* statuses of the lizmap~account_admin form *}
        {if $record->status >= 1}
        <span class="badge text-bg-success">{@jcommunity~account.form.status.valid@}</span>
        {elseif $record->status == 0}
        <span class="badge text-bg-warning">{@jcommunity~account.form.status.newuser@}</span>
        {elseif $record->status == -1}
        <span class="badge text-bg-secondary">{@jcommunity~account.form.status.deactivate@}</span>
        {else}
        <span class="badge text-bg-danger">{@jcommunity~account.form.status.deleted@}</span>
        {/if}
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
<div class="record-pages-list mt-3">{pagelinks_bootstrap 'jauthdb_admin~default:index', array('filter'=>$filter), $recordCount, $page, $listPageSize, 'offset' }</div>
{/if}
