
$(function() {
    $('ul.tab-nav li .button').each(function() {
        this.setAttribute('aria-controls', this.dataset.ref.slice(1));
        this.setAttribute('aria-pressed', this.classList.contains('active'));
    }).click(function() {
        var href = $(this).attr('data-ref');

        $('li .active.button', $(this).parent().parent()).removeClass('active').attr('aria-pressed', 'false');
        $(this).addClass('active').attr('aria-pressed', 'true');

        $('.tab-pane.active', $(href).parent()).removeClass('active');
        $(href).addClass('active');

        /*
        var toScroll = $(this).parent().parent().parent().parent();

        $('html, body').animate({
    		scrollTop: toScroll.offset().top
		}, 1000);
		*/

        return false;
    });
});
