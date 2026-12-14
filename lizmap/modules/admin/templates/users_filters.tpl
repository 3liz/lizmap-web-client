<form action="{formurl 'jauthdb_admin~default:index'}" method="get" class="users-filters-form" role="search">
    {formurlparam 'jauthdb_admin~default:index'}
    <input type="hidden" name="sort" value="{$sort|eschtml}" />
    <input type="hidden" name="dir" value="{$dir|eschtml}" />
    <div class="users-filter">
        <label for="users-filter-keyword" class="form-label">{@jauthdb_admin~crud.search.form.keyword.label@}</label>
        <input type="search" class="form-control" name="filter" id="users-filter-keyword" value="{$filters['filter']|eschtml}" />
    </div>
    <div class="users-filter">
        <label for="users-filter-name" class="form-label">{@admin~user.list.filter.name@}</label>
        <input type="search" class="form-control" name="name" id="users-filter-name" value="{$filters['name']|eschtml}" />
    </div>
    <div class="users-filter">
        <label for="users-filter-status" class="form-label">{@admin~user.list.filter.status@}</label>
        <select class="form-select" name="status" id="users-filter-status">
            <option value="">{@admin~user.list.filter.all@}</option>
            {foreach $statuses as $value => $status}
            <option value="{$value}"{if $filters['status'] === $value} selected{/if}>{jlocale $status['label']}</option>
            {/foreach}
        </select>
    </div>
    <div class="users-filter">
        <label for="users-filter-group" class="form-label">{@admin~user.list.filter.group@}</label>
        <select class="form-select" name="group" id="users-filter-group">
            <option value="">{@admin~user.list.filter.all@}</option>
            {foreach $groups as $id => $name}
            <option value="{$id|eschtml}"{if $filters['group'] === strval($id)} selected{/if}>{$name|eschtml}</option>
            {/foreach}
        </select>
    </div>
    <div class="users-filter users-filter-actions">
        <button type="submit" class="btn btn-primary">{@admin~user.list.filter.submit@}</button>
        {if $hasFilters}
        <a href="{jurl 'jauthdb_admin~default:index'}" class="btn">{@admin~user.list.filter.reset@}</a>
        {/if}
    </div>
</form>
