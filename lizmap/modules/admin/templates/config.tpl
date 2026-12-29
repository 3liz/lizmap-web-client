{jmessage_bootstrap}

<h1>{@admin~admin.configuration.h1@}</h1>

<div>
  <section class="admin-section card">
    <h2 class="card-header">{@admin~admin.generic.h2@}</h2>
    <table class="table services-table">
      <tr><th>{@admin~admin.generic.version.number.label@}</th><td>{$version}</td></tr>
    </table>
  </section>

  {ifacl2 'lizmap.admin.services.view'}
  <!--Services-->
  {formdata $servicesForm ,'htmlbootstrap', array()}
        <section class="admin-section card">
            <h2 class="card-header">{@admin~admin.configuration.services.section.interface.label@}</h2>
            <table class="table services-table">
                {formcontrols array('appName', 'onlyMaps', 'projectSwitcher', 'projectFilterMinProjects', 'googleTag')}
                    <tr>
                        <th>{ctrl_label}</th><td>{ctrl_value}</td>
                    </tr>
                {/formcontrols}
            </table>
        </section>

        <section class="admin-section card">
            <h2 class="card-header">{@admin~admin.configuration.services.section.emails.label@}</h2>
            <table class="table services-table">
                {formcontrols array( 'adminSenderEmail', 'adminSenderName', 'allowUserAccountRequests', 'adminContactEmail')}
                    <tr>
                        <th>{ctrl_label}</th><td>{ctrl_value}</td>
                    </tr>
                {/formcontrols}
            </table>
        </section>

        <section class="admin-section card">
            <h2 class="card-header">{@admin~admin.configuration.services.section.projects.label@}</h2>
            <table class="table services-table">
                {formcontrols array('defaultRepository', 'defaultProject', 'rootRepositories')}
                    <tr>
                        <th>{ctrl_label}</th><td>{ctrl_value}</td>
                    </tr>
                {/formcontrols}
            </table>
        </section>

      <section class="admin-section card">
          <h2 class="card-header">{@admin~admin.configuration.services.section.features.label@}</h2>
          <table class="table services-table">
              {formcontrols array('uploadedImageMaxWidthHeight')}
                  <tr>
                      <th>{ctrl_label}</th><td>{ctrl_value}</td>
                  </tr>
              {/formcontrols}
          </table>
      </section>



        {if $showSystem}
        <section class="admin-section card">
            <h2 class="card-header">{@admin~admin.configuration.services.section.cache.label@}</h2>
            <table class="table services-table">
                {formcontrols array('cacheStorageType', 'cacheRootDirectory', 'cacheRedisHost', 'cacheRedisPort', 'cacheRedisDb', 'cacheRedisKeyPrefix', 'cacheExpiration')}
                    <tr>
                        <th>{ctrl_label}</th><td>{ctrl_value}</td>
                    </tr>
                {/formcontrols}
            </table>
        </section>

        <section class="admin-section card">
            <h2 class="card-header">{@admin~admin.configuration.services.section.qgis.label@}</h2>
            <table class="table services-table">
                {formcontrols array('wmsServerURL', 'wmsPublicUrlList', 'relativeWMSPath', 'wmsMaxWidth', 'wmsMaxHeight', 'lizmapPluginAPIURL')}
                    <tr>
                        <th>{ctrl_label}</th><td>{ctrl_value}</td>
                    </tr>
                {/formcontrols}
            </table>
        </section>


        <section class="admin-section card">
            <h2 class="card-header">{@admin~admin.configuration.services.section.system.label@}</h2>
            <table class="table services-table">
                {formcontrols array('debugMode', 'requestProxyEnabled')}
                    <tr>
                        {ifctrl 'requestProxyEnabled'}
                            {ifctrl_value '0'}
                                <th>{ctrl_label}</th><td>{ctrl_value}</td>
                            {else}
                                <td colspan="2">
                                    {ctrl_value}
                                </td>
                            {/ifctrl_value}
                        {else}
                        <th>{ctrl_label}</th><td>{ctrl_value}</td>
                        {/ifctrl}
                    </tr>
                {/formcontrols}
            </table>
        </section>
        {/if}
      {* be sure all remaining controls not in the previous loops are displayed here *}
        <table class="table services-table">
            {formcontrols}
                <tr>
                    <th>{ctrl_label}</th><td>{ctrl_value}</td>
                </tr>
            {/formcontrols}
        </table>

    {/formdata}
    <!-- Modify -->
    {ifacl2 'lizmap.admin.services.update'}
    <div class="admin-actions">
    <a class="btn btn-primary" href="{jurl 'admin~config:modifyServices'}">
      {@admin~admin.configuration.button.modify.service.label@}
    </a>
    </div>
    {/ifacl2}
  {/ifacl2}
</div>
