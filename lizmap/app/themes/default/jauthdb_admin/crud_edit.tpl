{* Used to create a user ($id === null) and to modify a user.
   Same layout as the user page (crud_view.tpl): fields grouped on several columns *}
{if $id === null}
    {assign $formAction = 'default:savecreate'}
    {assign $formParams = array()}
{else}
    {assign $formAction = 'default:saveupdate'}
    {assign $formParams = array('j_user_login'=>$id)}
{/if}

<div class="user-view-header">
    <h1>{if $id === null}{@jauthdb_admin~crud.title.create@}{else}{@jauthdb_admin~crud.title.update@} {$id}{/if}</h1>
</div>

{form $form, $formAction, $formParams, 'htmlbootstrap', $formOptions}
{* Same sections as the user page (crud_view.tpl) *}
{assign $sections = array(
    'account' => array('login', 'email', 'password', 'password_confirm', 'status'),
    'personal' => array('firstname', 'lastname', 'organization', 'phonenumber'),
    'address' => array('street', 'postcode', 'city', 'country'),
)}
<div class="row g-3 user-edit-fields">
    {foreach $sections as $section => $fields}
    <div class="col-md-6 col-xl-4">
        <section class="admin-section card h-100">
            <h2 class="card-header">{jlocale 'admin~user.view.section.'.$section}</h2>
            <div class="card-body">
            {formcontrols $fields}
                <div class="mb-3">{ctrl_label}{ctrl_control}</div>
            {/formcontrols}
            </div>
        </section>
    </div>
    {/foreach}

    {* Comment, dates and any other field of the form (custom fields...) *}
    <div class="col-12">
        <section class="admin-section card">
            <h2 class="card-header">{@admin~user.view.section.other@}</h2>
            <div class="card-body">
            {formcontrols}
                <div class="mb-3">{ctrl_label}{ctrl_control}</div>
            {/formcontrols}
            </div>
        </section>
    </div>
</div>

{if $id === null && $randomPwd}
    <p class="mt-3">{@jauthdb_admin~crud.form.random.password@} {$randomPwd}</p>
{/if}

<div class="admin-actions">
    {formsubmit}
    {if $id === null}
    <a href="{jurl 'default:index'}" class="crud-link btn">{@jauthdb_admin~crud.link.return.to.list@}</a>
    {else}
    <a href="{jurl 'default:view', array('j_user_login'=>$id)}" class="crud-link btn">{@jauthdb_admin~crud.link.return.to.view@}</a>
    {/if}
</div>
{/form}

{foreach $otherInfo as $info}
    {$info}
{/foreach}
