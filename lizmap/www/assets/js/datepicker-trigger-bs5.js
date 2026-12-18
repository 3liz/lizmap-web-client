$(document).on('jFormsActivateControl', 'input', function (e, enabled) {
    if ($(this).hasClass('hasDatepicker')) { /* datepicker is ready */ 
        const icons = $(this).parent().children('img.ui-datepicker-trigger, img.ui-datepicker-reset');
        // the event fires again on each enable/disable: wrap only once
        if (icons.length) {
            icons.wrapAll('<span class="input-group-text"></span>');
        }
    }
});