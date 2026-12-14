{* Block of the user page (jauthdbAdminGetViewInfo event), with its own title *}
<section class="admin-section card h-100">
<h2 class="card-header">{@admin~user.view.section.groups@}</h2>
<div class="card-body">
{if count($usergroups)}
<table class="records-list user-groups-list table table-sm">
    <tbody>
    {foreach $usergroups as $group}
        <tr>
            <td>{$group->name}</td>
            <td class="text-end">
               <a class="crud-link btn btn-sm" href="{jurl 'admin~acl:removegroup', array('user'=>$user, 'grpid'=>$group->id_aclgrp)}"
                  title="{@jacl2db_admin~acl2.remove.group.tooltip@}">{@admin~user.acl.form.remove.from.group@}</a>
            </td>
        </tr>
    {/foreach}
    </tbody>
</table>
{else}
    <p>{@admin~user.acl.no.group@}</p>
{/if}

{if count($groups)}
<form action="{formurl 'admin~acl:addgroup', array('user'=>$user)}" method="post">
    {formurlparam}
    <label for="user-add-group" class="form-label">{@admin~user.acl.form.add.to.group@}</label>
    <div class="input-group">
        <select name="grpid" id="user-add-group" class="form-select">
            {foreach $groups as $group}
                <option value="{$group->id_aclgrp}">{$group->name}</option>
            {/foreach}
        </select>
        <input type="submit" class="btn btn-primary" value="{@admin~user.acl.form.add@}" />
    </div>
</form>
{/if}
</div>
</section>
