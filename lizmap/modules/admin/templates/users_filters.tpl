<form action="{formurl 'admin~users:index'}" method="get" class="users-filters-form" role="search">
    {formurlparam 'admin~users:index'}
    {if $showKeyword}
    <div class="users-filter">
        <label for="users-filter-keyword" class="form-label">{@jauthdb_admin~crud.search.form.keyword.label@}</label>
        <input type="search" class="form-control" name="filter" id="users-filter-keyword" value="{$filters['filter']|eschtml}" />
    </div>
    {/if}
    <div class="users-filter">
        <label for="users-filter-name" class="form-label">{@admin~user.list.filter.name@}</label>
        <input type="search" class="form-control" name="name" id="users-filter-name" value="{$filters['name']|eschtml}" />
    </div>
    <div class="users-filter">
        <label for="users-filter-status" class="form-label">{@admin~user.list.filter.status@}</label>
        <select class="form-select" name="status" id="users-filter-status">
            <option value="">{@admin~user.list.filter.all@}</option>
            {foreach $statuses as $value => $label}
            <option value="{$value}"{if $filters['status'] === $value} selected{/if}>{$label|eschtml}</option>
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
        <a href="{jurl 'admin~users:index'}" class="btn">{@admin~user.list.filter.reset@}</a>
        {/if}
    </div>
</form>
