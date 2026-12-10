{meta_html assets 'jauthdb_admin'}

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

{* Columns: the properties listed in listProperties (auth configuration), login first *}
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
        <a class="sort-link{if isset($listOrder[$col])} sorted-{$listOrder[$col]}{/if}"
           href="{jurl 'jauthdb_admin~default:index', array('listorder'=>$col, 'filter'=>$filter)}">{$label|eschtml}</a>
        {else}
        {$label|eschtml}
        {/if}
    </th>
    {/foreach}
    <th scope="col"><span class="visually-hidden">{@jauthdb_admin~crud.link.view.record@}</span></th>
</tr>
</thead>
<tbody>
{foreach $list as $record}
<tr>
    {foreach $columns as $col}
    <td class="users-list-{$col}{if $col != 'login' && $col != 'email'} d-none d-lg-table-cell{/if}">
    {if $col == 'login'}
        {if !empty($record->firstname) || !empty($record->lastname)}{assign $initials = mb_substr(strval($record->firstname), 0, 1).mb_substr(strval($record->lastname), 0, 1)}{else}{assign $initials = mb_substr($record->login, 0, 1)}{/if}
        {if $canview}
        <a class="users-list-name" href="{jurl 'jauthdb_admin~default:view',array('j_user_login'=>$record->login)}">
            <span class="user-initials" aria-hidden="true">{=mb_strtoupper($initials)|eschtml}</span>
            <span>{$record->login|eschtml}</span>
        </a>
        {else}
        <span class="users-list-name">
            <span class="user-initials" aria-hidden="true">{=mb_strtoupper($initials)|eschtml}</span>
            <span>{$record->login|eschtml}</span>
        </span>
        {/if}
    {elseif $col == 'email'}
        {if !empty($record->email)}<a href="mailto:{$record->email|eschtml}">{$record->email|eschtml}</a>{/if}
    {elseif $col == 'status'}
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
    <td class="text-end">
        {if $canview}
        <a href="{jurl 'jauthdb_admin~default:view',array('j_user_login'=>$record->login)}" class="btn btn-sm">{@jauthdb_admin~crud.link.view.record@}</a>
        {/if}
    </td>
</tr>
{/foreach}
</tbody>
</table>
</div>

{if $recordCount > $listPageSize}
<div class="record-pages-list mt-3">{pagelinks_bootstrap 'jauthdb_admin~default:index', array('filter'=>$filter), $recordCount, $page, $listPageSize, 'offset' }</div>
{/if}
