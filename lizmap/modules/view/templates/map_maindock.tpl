<div id="main-dock-content">
{foreach $dockable as $dock}
    <div class="hide" id="{$dock->id}">
        {$dock->fetchContent()}
    </div>
{/foreach}
</div>

<button id="main-dock-close" class="btn" title="{@view~map.maindock.close@}" aria-label="{@view~map.maindock.close@}"></button>
