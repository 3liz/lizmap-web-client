{assign $fullname = trim(strval($form->getData('firstname')).' '.strval($form->getData('lastname')))}
{assign $email = $form->getData('email')}
{if $fullname}{assign $initials = mb_substr(strval($form->getData('firstname')), 0, 1).mb_substr(strval($form->getData('lastname')), 0, 1)}{else}{assign $initials = mb_substr($id, 0, 1)}{/if}

<div class="user-view-header">
    <span class="user-initials user-initials-lg" aria-hidden="true">{=mb_strtoupper($initials)|eschtml}</span>
    <div>
        <h1>{@jauthdb_admin~crud.title.view@} {$id}</h1>
        <p class="user-view-meta">
            {if $fullname}<span>{$fullname|eschtml}</span>{/if}
            {if $email}<a href="mailto:{$email|eschtml}">{$email|eschtml}</a>{/if}
        </p>
    </div>
    <div class="admin-actions crud-links-list">
        {if $canUpdate}
            <a href="{jurl 'jauthdb_admin~default:preupdate', array('j_user_login'=>$id)}" class="crud-link btn btn-primary">{@jauthdb_admin~crud.link.edit.record@}</a>
        {/if}
        {if $canChangePass}
            <a href="{jurl 'jauthdb_admin~password:index', array('j_user_login'=>$id)}" class="crud-link btn">{@jauthdb_admin~crud.link.change.password@}</a>
        {/if}
        {foreach $otherLinks as $link}
            <a href="{$link['url']|eschtml}" class="crud-link btn">{$link['label']|eschtml}</a>
        {/foreach}
        {if $canDelete}
            <a href="{jurl 'jauthdb_admin~default:confirmdelete', array('j_user_login'=>$id)}" class="crud-link btn btn-danger">{@jauthdb_admin~crud.link.delete.record@}</a>
        {/if}
    </div>
</div>

{formdata $form, 'htmlbootstrap', $formOptions}
<div class="row g-3">
    <div class="col-md-6 col-xl-4">
        <section class="admin-section card h-100">
            <h2 class="card-header">{@admin~user.view.section.account@}</h2>
            <dl class="card-body user-view-fields">
            {formcontrols array('login', 'email', 'status', 'create_date', 'request_date', 'keyactivate')}
                <dt>{ctrl_label}</dt><dd>{ctrl_value}</dd>
            {/formcontrols}
            </dl>
        </section>
    </div>
    <div class="col-md-6 col-xl-4">
        <section class="admin-section card h-100">
            <h2 class="card-header">{@admin~user.view.section.personal@}</h2>
            <dl class="card-body user-view-fields">
            {formcontrols array('firstname', 'lastname', 'organization', 'phonenumber')}
                <dt>{ctrl_label}</dt><dd>{ctrl_value}</dd>
            {/formcontrols}
            </dl>
        </section>
    </div>
    <div class="col-md-6 col-xl-4">
        <section class="admin-section card h-100">
            <h2 class="card-header">{@admin~user.view.section.address@}</h2>
            <dl class="card-body user-view-fields">
            {formcontrols array('street', 'postcode', 'city', 'country')}
                <dt>{ctrl_label}</dt><dd>{ctrl_value}</dd>
            {/formcontrols}
            </dl>
        </section>
    </div>

    {* Blocks added by modules through the jauthdbAdminGetViewInfo event (groups of the user...) *}
    {foreach $otherInfo as $info}
    <div class="col-md-6 col-xl-4">
        <section class="admin-section card h-100">
            <h2 class="card-header">{@admin~user.view.section.groups@}</h2>
            <div class="card-body">{$info}</div>
        </section>
    </div>
    {/foreach}

    {* Comment and any other field of the form (custom fields...) *}
    <div class="col-12 col-xl-8">
        <section class="admin-section card h-100">
            <h2 class="card-header">{@admin~user.view.section.other@}</h2>
            <dl class="card-body user-view-fields">
            {formcontrols}
                <dt>{ctrl_label}</dt><dd>{ctrl_value}</dd>
            {/formcontrols}
            </dl>
        </section>
    </div>
</div>
{/formdata}

<p class="mt-3"><a href="{jurl 'jauthdb_admin~default:index'}" class="crud-link btn">{@jauthdb_admin~crud.link.return.to.list@}</a></p>
