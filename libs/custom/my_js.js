$(document).ready(function() {

  // Variables
  var $nav = $('.navbar'),
      $body = $('body'),
      $window = $(window),
      navOffsetTop = $nav.offset().top;

  function init() {
    $window.on('scroll', onScroll)
    $window.on('resize', resize)
    $('a[href^="#"], .navbar-link').on('click', smoothScroll)

    onScroll();
    buildTOC();
  }

  function sectionScrollTop(section) {
    var inset = $nav.is(':visible') ? $nav.outerHeight() + 16 : 16;
    var scroller = document.scrollingElement || document.documentElement;
    var maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    return Math.max(0, Math.min($(section).offset().top - inset, maxScroll));
  }

  function smoothScroll(e) {
    if ($(this).closest('.project-contents').length) return;
    var target = this.hash;
    // Project links have their own modal handler, not a matching section ID.
    if (!target || target.indexOf('#side-project-') === 0) return;
    var section = document.getElementById(target.slice(1));
    if (!section) return;
    e.preventDefault();
    // The duration used to be 0, which is a jump, not a scroll. The hash is set
    // with replaceState rather than location.hash so the browser does not undo
    // the animation by snapping to the anchor at the end.
    $('html, body').stop().animate({
        'scrollTop': sectionScrollTop(section)
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600, 'swing', function () {
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', target);
        } else {
          window.location.hash = target;
        }
        $window.trigger('toc:update');
    });
  }

  function resize() {
    if ($body.hasClass('has-overlay')) return;
    $body.removeClass('has-docked-nav')
    navOffsetTop = $nav.offset().top
    onScroll()
  }

  function onScroll() {
    if ($body.hasClass('has-overlay')) return;
    if(navOffsetTop < $window.scrollTop() && !$body.hasClass('has-docked-nav')) {
      $body.addClass('has-docked-nav')
    }
    if(navOffsetTop > $window.scrollTop() && $body.hasClass('has-docked-nav')) {
      $body.removeClass('has-docked-nav')
    }
  }

  function buildTOC() {
    // No heading: the list of section names is its own label, and a "Contents"
    // title only costs height in a panel that is already small.
    var toc = $('<nav id="floating-toc" aria-label="Contents"><ul></ul></nav>');
    var $sections = $('.docs-section').filter(function() {
      return this.id && $(this).find('h4').length;
    });
    
    if ($sections.length === 0) return;

    $sections.each(function() {
      var id = $(this).attr('id');
      var title = $(this).find('h4').first().text();
      if (id && title) {
        toc.find('ul').append('<li><a href="#' + id + '">' + title + '</a></li>');
      }
    });

    $('body').append(toc);

    // Smooth scroll for TOC links
    $('#floating-toc a').on('click', smoothScroll);

    // Highlight active section and shift TOC on scroll
    var lastScrollTop = 0;
    function updateTOC() {
      var scrollTop = $window.scrollTop();

      // Subtle vertical shift based on scroll direction
      var delta = scrollTop - lastScrollTop;
      var shift = Math.max(-8, Math.min(8, delta * 0.3));
      var $toc = $('#floating-toc');
      $toc.css('transform', 'translateY(calc(-50% + ' + shift + 'px))');

      // Highlight active section
      var currentId = '';
      $sections.each(function(i) {
        // Use the same reachable position as a TOC click. Short final sections
        // cannot always reach the top of the viewport, especially when folded.
        //
        // The first section reaches back to the top of the page: the header and
        // the navbar above it are still part of the section you are reading, so
        // Bio is current from the very first pixel rather than only once its own
        // heading is reached - which otherwise left nothing marked at all.
        var sectionTop = i === 0 ? 0 : sectionScrollTop(this);
        if (scrollTop + 2 >= sectionTop) {
          currentId = $(this).attr('id');
        }
      });

      $toc.find('a').removeClass('active').removeAttr('aria-current');
      if (currentId) {
        $toc.find('a[href="#' + currentId + '"]').addClass('active').attr('aria-current', 'location');
      }

      lastScrollTop = scrollTop;
    }
    $window.on('scroll resize toc:update', updateTOC);
    if (window.ResizeObserver) {
      var tocObserver = new ResizeObserver(updateTOC);
      tocObserver.observe(document.querySelector('.container'));
    }
    updateTOC();
  }


  // A viewport overlay must live outside the horizontally scrolling card rail.
  // In particular, iOS can clip fixed descendants of a touch scroller.
  $('.side-project-modal').appendTo($body).each(function() {
    const body = this.querySelector('.side-project-modal-body');
    const headings = body.querySelectorAll('h2');
    if (!headings.length) return;
    const nav = document.createElement('nav');
    nav.className = 'project-contents';
    nav.setAttribute('aria-label', 'Project contents');
    nav.innerHTML = '<strong>Contents</strong><ol></ol>';
    headings.forEach((heading, i) => {
      heading.id = 'section-' + this.id + '-' + (i + 1);
      heading.tabIndex = -1;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + heading.id;
      link.textContent = heading.textContent.replace(/^\d+\.\s*/, '');
      link.addEventListener('click', function(e) {
        e.preventDefault();
        heading.focus({preventScroll: true});
        body.scrollTo({
          top: body.scrollTop + heading.getBoundingClientRect().top - body.getBoundingClientRect().top - 16,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        });
      });
      item.append(link);
      nav.lastElementChild.append(item);
    });
    headings[0].before(nav);
  });

  // Fade the clipped edges of the horizontal side-projects rail only when more
  // cards lie off-screen in that direction, and drive its custom pill scrollbar.
  var projectRail = document.querySelector('.side-projects-grid');
  if (projectRail) {
    var railBar = document.querySelector('.side-projects-scrollbar');
    var railTrack = railBar && railBar.querySelector('.side-projects-scrollbar-track');
    var railThumb = railBar && railBar.querySelector('.side-projects-scrollbar-thumb');

    function sizeProjectRail() {
      var railStyle = getComputedStyle(projectRail);
      var cardCount = projectRail.querySelectorAll('.side-project-card').length;
      var gap = parseFloat(railStyle.columnGap || railStyle.gap) || 20;
      var padX = (parseFloat(railStyle.paddingLeft) || 0) + (parseFloat(railStyle.paddingRight) || 0);
      var innerW = Math.max(0, projectRail.clientWidth - padX);
      var minCard = parseFloat(railStyle.getPropertyValue('--rail-card-min'));
      var minFitW = cardCount * minCard + Math.max(0, cardCount - 1) * gap;
      var needsScroll = cardCount > 0 && innerW < minFitW;
      if (needsScroll) {
        // The trailing padding is visible until the rail reaches its end.
        var available = innerW + parseFloat(railStyle.paddingRight);
        var peekMin = Math.min(minCard, 215);
        var whole = Math.max(1, Math.floor((available - peekMin / 2) / (peekMin + gap)));
        var width = (available - whole * gap) / (whole + 0.5);
        // On small phones leave a narrower peek to keep titles readable.
        width = Math.max(width, Math.min(205, innerW));
        projectRail.style.setProperty('--rail-card-width', width + 'px');
      }
      projectRail.classList.toggle('is-overflowing', needsScroll);
      updateProjectRailUI();
    }

    function updateProjectRailUI() {
      var railStyle = getComputedStyle(projectRail);
      var fade = parseFloat(railStyle.getPropertyValue('--rail-fade')) || 56;
      var clientW = projectRail.clientWidth;
      var scrollW = projectRail.scrollWidth;
      var maxScroll = Math.max(0, scrollW - clientW);
      var left = Math.max(0, Math.min(maxScroll, projectRail.scrollLeft));
      var right = Math.max(0, maxScroll - left);
      var edgeLeft = maxScroll <= 1 ? 1 : Math.max(0, 1 - left / fade);
      var edgeRight = maxScroll <= 1 ? 1 : Math.max(0, 1 - right / fade);
      projectRail.style.setProperty('--rail-edge-left', edgeLeft.toFixed(3));
      projectRail.style.setProperty('--rail-edge-right', edgeRight.toFixed(3));

      if (!railBar || !railTrack || !railThumb) return;
      if (maxScroll <= 1) {
        railBar.hidden = true;
        return;
      }
      railBar.hidden = false;
      var trackW = railTrack.clientWidth;
      var thumbW = Math.max(36, Math.min(trackW, (clientW / scrollW) * trackW));
      var travel = Math.max(0, trackW - thumbW);
      var offset = maxScroll > 0 ? (left / maxScroll) * travel : 0;
      railThumb.style.width = thumbW.toFixed(1) + 'px';
      railThumb.style.transform = 'translateX(' + offset.toFixed(1) + 'px)';
    }

    var railHideTimer = 0;
    function showProjectRailBar() {
      if (!railBar || railBar.hidden) return;
      railBar.classList.add('is-active');
      clearTimeout(railHideTimer);
      railHideTimer = setTimeout(function() {
        railBar.classList.remove('is-active');
      }, 900);
    }

    if (railBar && railTrack && railThumb) {
      var dragState = null;

      railBar.addEventListener('pointerdown', function(e) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        var maxScroll = projectRail.scrollWidth - projectRail.clientWidth;
        if (maxScroll <= 1) return;
        var trackRect = railTrack.getBoundingClientRect();
        var thumbRect = railThumb.getBoundingClientRect();
        var thumbW = thumbRect.width;
        var travel = Math.max(1, trackRect.width - thumbW);
        var hitThumb = e.clientX >= thumbRect.left && e.clientX <= thumbRect.right;

        if (!hitThumb) {
          var clickX = e.clientX - trackRect.left - thumbW / 2;
          var ratio = Math.max(0, Math.min(1, clickX / travel));
          showProjectRailBar();
          projectRail.scrollTo({ left: ratio * maxScroll, behavior: 'smooth' });
          return;
        }

        e.preventDefault();
        railBar.setPointerCapture(e.pointerId);
        railBar.classList.add('is-dragging');
        projectRail.classList.add('is-dragging');
        dragState = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startScroll: projectRail.scrollLeft,
          scale: maxScroll / travel
        };
      });

      railBar.addEventListener('pointermove', function(e) {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        projectRail.scrollLeft = dragState.startScroll + (e.clientX - dragState.startX) * dragState.scale;
      });

      function endRailDrag(e) {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        dragState = null;
        railBar.classList.remove('is-dragging');
        projectRail.classList.remove('is-dragging');
        showProjectRailBar();
      }
      railBar.addEventListener('pointerup', endRailDrag);
      railBar.addEventListener('pointercancel', endRailDrag);
    }

    projectRail.addEventListener('scroll', function() {
      updateProjectRailUI();
      showProjectRailBar();
    }, { passive: true });
    if (window.ResizeObserver) {
      new ResizeObserver(sizeProjectRail).observe(projectRail);
    }
    $window.on('resize load', sizeProjectRail);
    sizeProjectRail();
  }

  // A phone hides and shows its toolbars as you scroll, so the height the page
  // is laid out at is not the height you can see. iOS reports the taller one for
  // 100vh, and has no dvh at all before 16.4, which leaves an overlay sized that
  // way hanging off both ends of the screen. Measure the visible viewport and
  // let the overlays follow it.
  var visualViewport = window.visualViewport;
  function syncOverlayViewport() {
    var height = visualViewport ? visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--overlay-viewport', height + 'px');
  }
  if (visualViewport) {
    visualViewport.addEventListener('resize', syncOverlayViewport);
    visualViewport.addEventListener('scroll', syncOverlayViewport);
  }
  $window.on('resize orientationchange', syncOverlayViewport);
  syncOverlayViewport();

  // One scroll lock for every overlay. Hiding the body's overflow does not stop
  // an iOS page scrolling underneath, so the body is pinned at the offset it was
  // read at and put back there on the way out.
  var lockedScrollTop = 0;
  var lockedBodyTop = '';
  function lockPageScroll() {
    if ($body.hasClass('has-overlay')) return;
    $('html, body').stop();
    syncOverlayViewport();
    lockedScrollTop = $window.scrollTop();
    lockedBodyTop = document.body.style.top;
    $body.css('top', -lockedScrollTop + 'px').addClass('has-overlay');
  }
  function unlockPageScroll() {
    if (!$body.hasClass('has-overlay')) return;
    $body.removeClass('has-overlay').css('top', lockedBodyTop);
    window.scrollTo(0, lockedScrollTop);
    resize();
  }

  var projectTrigger = null;

  function openProjectModal(index, trigger) {
    var $modal = $('#side-project-modal-' + index);
    if (!$modal.length || $('.side-project-modal.open').length) return;
    lockPageScroll();
    projectTrigger = trigger;
    $modal.addClass('open').attr('aria-hidden', 'false');
    // Move the live canvas, preserving the same WebGL context and animation.
    $modal.find('.project-hero .amd-bubbles').before($('.side-project-card .amd-ngl'));
    $modal.find('.side-project-modal-body').scrollTop(0);
    $modal.find('.side-project-modal-close')[0].focus({ preventScroll: true });
  }

  function closeProjectModal() {
    if (!$('.side-project-modal.open').length) return;
    var molecule = document.querySelector('.side-project-modal.open .amd-ngl');
    if (molecule) {
      molecule.dispatchEvent(new Event('amd-reset'));
      $('.side-project-card .amd-bubbles').before(molecule);
    }
    $('.side-project-modal.open').removeClass('open').attr('aria-hidden', 'true');
    unlockPageScroll();
    if (projectTrigger) projectTrigger.focus({ preventScroll: true });
    projectTrigger = null;
  }

  // Handle links that open a side project modal (e.g. #side-project-amd)
  $(document).on('click', 'a[href^="#side-project-"]', function(e) {
    e.preventDefault();
    var slug = $(this).attr('href').replace('#side-project-', '').toLowerCase();
    var $card = $('.side-project-card').filter(function() {
      return $(this).data('project-slug') === slug;
    });
    if ($card.length) {
      openProjectModal($card.data('project-index'), this);
    }
  });

  // Side project modals
  $('.side-project-open').on('click', function() {
    openProjectModal($(this).closest('.side-project-card').data('project-index'), this);
  });

  // The cards sit in a horizontal, snapping scroller, which on a touch screen
  // can swallow a tap: a few pixels of finger travel count as a scroll and no
  // click is ever dispatched. Recognise the tap ourselves, with the tolerance a
  // browser would use. openProjectModal ignores the second call if the click
  // does arrive after all.
  var cardTap = null;
  $('.side-project-card').on('pointerdown', function(e) {
    var native = e.originalEvent || e;
    if (native.pointerType === 'mouse') return;
    cardTap = { card: this, x: e.clientX, y: e.clientY, at: Date.now() };
  });
  $('.side-project-card').on('pointerup', function(e) {
    var tap = cardTap;
    cardTap = null;
    if (!tap || tap.card !== this) return;
    var travel = Math.abs(e.clientX - tap.x) + Math.abs(e.clientY - tap.y);
    if (travel > 12 || Date.now() - tap.at > 700) return;
    if ($(e.target).closest('.side-project-github-link').length) return;
    e.preventDefault();
    openProjectModal($(this).data('project-index'), this.querySelector('.side-project-open'));
  });
  $('.side-project-card').on('pointercancel', function() { cardTap = null; });

  $('.side-project-modal-backdrop, .side-project-modal-close').on('click', function() {
    closeProjectModal();
  });

  $(document).on('keydown', function(e) {
    if (e.key === 'Escape') {
      closeProjectModal();
    }
    if (e.key === 'Tab' && $('.side-project-modal.open').length) {
      var $focusable = $('.side-project-modal.open').find('button, a[href], [tabindex="0"]').filter(':visible');
      var first = $focusable[0];
      var last = $focusable[$focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Keep only the visible players mounted. Sliding preserves the player that
  // stays on screen; leaving Music removes the frames and stops playback.
  function initMusic(panel) {
    var track = panel.querySelector('#music-track');
    var tab = document.querySelector('[data-ref="#hobbies-music"]');
    // Prepare connections on intent, without mounting players on the Photos tab.
    function warmPlayer() {
      tab.removeEventListener('pointerenter', warmPlayer);
      tab.removeEventListener('focus', warmPlayer);
      ['https://www.youtube.com', 'https://i.ytimg.com'].forEach(function(origin) {
        var hint = document.createElement('link');
        hint.rel = 'preconnect';
        hint.href = origin;
        document.head.appendChild(hint);
      });
    }
    tab.addEventListener('pointerenter', warmPlayer);
    tab.addEventListener('focus', warmPlayer);
    var templates = Array.from(panel.querySelectorAll('template[data-instrument]'));
    var filters = panel.querySelectorAll('.music-filters button');
    var arrows = panel.querySelectorAll('.strip-arrow');
    var desktop = window.matchMedia('(min-width: 750px)');
    var playlist = templates;
    var start = 0;
    var animation;

    function videoAt(index) {
      var position = (index + playlist.length) % playlist.length;
      return playlist[position].content.firstElementChild.cloneNode(true);
    }

    function render() {
      if (animation) animation.cancel();
      animation = null;
      track.replaceChildren();
      if (!panel.classList.contains('active')) return;
      var count = Math.min(playlist.length, desktop.matches ? 2 : 1);
      for (var i = 0; i < count; i++) track.append(videoAt(start + i));
      arrows.forEach(function(button) { button.disabled = playlist.length < 2; });
    }

    function slide(direction) {
      if (animation || playlist.length < 2) return;
      var forward = direction === 1;
      var outgoing = forward ? track.firstElementChild : track.lastElementChild;
      if (forward) track.append(videoAt(start + track.childElementCount));
      else track.prepend(videoAt(start - 1));
      start = (start + direction + playlist.length) % playlist.length;
      var distance = track.children[1].offsetLeft - track.children[0].offsetLeft;
      var frames = [{transform: 'translateX(0)'}, {transform: 'translateX(-' + distance + 'px)'}];
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        outgoing.remove();
        return;
      }
      animation = track.animate(forward ? frames : frames.reverse(), {
        duration: 450, easing: 'ease-in-out', fill: 'both'
      });
      animation.onfinish = function() {
        outgoing.remove();
        this.cancel();
        animation = null;
      };
    }

    filters.forEach(function(button) {
      button.addEventListener('click', function() {
        if (button.getAttribute('aria-pressed') === 'true') return;
        filters.forEach(function(other) { other.setAttribute('aria-pressed', other === button); });
        var instrument = button.dataset.instrument;
        playlist = templates.filter(function(video) {
          return instrument === 'all' || video.dataset.instrument === instrument;
        });
        start = 0;
        render();
      });
    });
    arrows.forEach(function(button) {
      button.addEventListener('click', function() {
        slide(button.classList.contains('strip-next') ? 1 : -1);
      });
    });
    // Swipes over the captions leave the YouTube controls untouched.
    var touch;
    track.addEventListener('touchstart', function(event) {
      touch = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive: true});
    track.addEventListener('touchend', function(event) {
      if (!touch) return;
      var dx = event.changedTouches[0].clientX - touch.clientX;
      var dy = event.changedTouches[0].clientY - touch.clientY;
      if (Math.abs(dx) > Math.max(40, Math.abs(dy))) slide(dx < 0 ? 1 : -1);
      touch = null;
    });
    desktop.addEventListener('change', render);
    // The tab plugin toggles the active class even on a repeated click.
    new MutationObserver(function() {
      if (panel.classList.contains('active') !== track.hasChildNodes()) render();
    }).observe(panel, {attributes: true, attributeFilter: ['class']});
    render();
  }

  var musicPanel = document.getElementById('hobbies-music');
  if (musicPanel) initMusic(musicPanel);

  $('.copy-bib').on('click', async function() {
    var citation = this.nextElementSibling.content.textContent.trim();
    var label = this.querySelector('span');
    try {
      await navigator.clipboard.writeText(citation);
      label.textContent = 'Copied!';
      clearTimeout(this.resetLabel);
      this.resetLabel = setTimeout(function() { label.textContent = 'BibTeX'; }, 1800);
    } catch (error) {
      window.prompt('Copy BibTeX', citation);
    }
  });

  var gallery = document.getElementById('photo-gallery');
  var allPhotos = Array.from(document.querySelectorAll('#photo-gallery .photo-item'));
  var photoItems = allPhotos;
  var currentPhotoIndex = 0;
  var photoTrigger = null;

  if (gallery) {
    var track = document.getElementById('photo-track');
    // Feature the chosen photographs first without reordering the archive.
    var slides = allPhotos.slice().sort(function(a, b) {
      return Number(b.hasAttribute('data-featured')) - Number(a.hasAttribute('data-featured'));
    });
    slides.forEach(function(item, index) {
      var slide = item.cloneNode(true);
      slide.hidden = false;
      slide.addEventListener('click', function() {
        photoItems = slides;
        showPhoto(index);
        photoTrigger = slide;
      });
      track.appendChild(slide);
    });

    // Keep keyboard navigation inside the visible part of the looping strip.
    var visibleSlides = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        entry.target.tabIndex = entry.intersectionRatio >= 0.5 ? 0 : -1;
      });
    }, { root: track, threshold: 0.5 });
    Array.from(track.children).forEach(function(slide) {
      slide.tabIndex = -1;
      visibleSlides.observe(slide);
    });

    var $track = $(track);
    // Recycle offscreen slides while keeping the visible photos in place.
    // The original elements retain their lightbox and map listeners.
    function bufferSlides() {
      if (slides.length < 2 || !track.clientWidth || $track.hasClass('is-sliding')) return;
      var page = track.clientWidth + 4;
      var left = track.scrollLeft;
      var right = track.scrollWidth - track.clientWidth - left;
      if (Math.min(left, right) >= page - 1) return;
      var count = Math.floor(slides.length / 2);
      var stride = track.children[1].getBoundingClientRect().left - track.children[0].getBoundingClientRect().left;
      if (count * stride < page) return;
      var atStart = left < right;
      for (var i = 0; i < count; i++) {
        if (atStart) track.prepend(track.lastElementChild);
        else track.append(track.firstElementChild);
      }
      track.scrollLeft = left + (atStart ? 1 : -1) * count * stride;
    }
    new ResizeObserver(bufferSlides).observe(track);
    $track.on('scroll', bufferSlides);
    $track.on('pointerdown wheel', function() {
      $track.stop(true).removeClass('is-sliding');
    });
    $('.photo-strip .strip-arrow').on('click', function() {
      $track.stop(true).removeClass('is-sliding');
      bufferSlides();
      var direction = this.classList.contains('strip-next') ? 1 : -1;
      var left = track.scrollLeft + direction * (track.clientWidth + 4);
      var duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 540;
      $track.addClass('is-sliding').animate({
        scrollLeft: left
      }, duration, 'swing', function() {
        $track.removeClass('is-sliding');
        bufferSlides();
      });
    });

    var showPhotosLabel = $('#photos-toggle').text();
    $('#photos-toggle').on('click', function() {
      var archive = document.getElementById('photo-archive');
      var opening = document.getElementById('hobbies-photos').classList.toggle('archive-open');
      archive.inert = !opening;
      document.querySelector('.strip-fold').inert = opening;
      this.setAttribute('aria-expanded', opening);
      this.textContent = opening ? this.dataset.hide : showPhotosLabel;
    });

    var mapElement = document.getElementById('photo-map');
    var mapObserver = new IntersectionObserver(function(entries) {
      if (!entries[0].isIntersecting) return;
      mapObserver.disconnect();
      loadPhotoMap('./photo-map.js');
    });
    function loadPhotoMap(url) {
      import(url).then(function(module) {
        return module.createMap(mapElement, allPhotos, function(index, trigger) {
          photoItems = allPhotos;
          showPhoto(index);
          photoTrigger = trigger;
        });
      }).catch(function(error) {
        console.error('Photo map failed to load', error);
        var retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = 'Retry map';
        retry.onclick = function() {
          // A failed module import can be cached for the lifetime of the page.
          if (mapElement.classList.contains('leaflet-container')) return location.reload();
          mapElement.replaceChildren();
          loadPhotoMap('./photo-map.js?retry=' + Date.now());
        };
        mapElement.replaceChildren('The photo map could not load. ', retry);
      });
    }
    mapObserver.observe(mapElement);
  }

  // Hidden lazy images start loading only when their rows are revealed.
  $('#photo-archive .photos-more').on('click', function() {
    var remaining = allPhotos.filter(function(item) { return item.hidden; });
    var startTop = this.getBoundingClientRect().top;
    var count = Math.min(Number(gallery.dataset.batch), remaining.length);
    for (var i = 0; i < count; i++) remaining[i].hidden = false;
    if (gallery.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (count < remaining.length) {
        var shift = startTop - this.getBoundingClientRect().top;
        this.animate([
          { transform: 'translateY(' + shift + 'px)' },
          { transform: 'translateY(0)' }
        ], { duration: 450, easing: 'ease-out' });
      }
      for (var j = 0; j < count; j++) {
        remaining[j].animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 350, delay: 100, easing: 'ease-out', fill: 'backwards'
        });
      }
    }
    if (count) remaining[0].focus({ preventScroll: true });
    this.hidden = count === remaining.length;
  });

  function showPhoto(index) {
    if (photoItems.length === 0) return;
    currentPhotoIndex = (index + photoItems.length) % photoItems.length;
    var item = photoItems[currentPhotoIndex];
    var image = item.querySelector('img');
    var photo = {
      src: image.src,
      alt: image.alt,
      caption: $(item).find('.photo-caption').text(),
      location: $(item).find('.photo-location').text(),
      camera: item.dataset.camera,
      date: item.dataset.date
    };
    var $lb = $('#photo-lightbox');
    var opening = !$lb.hasClass('open');
    if (opening) photoTrigger = document.activeElement;
    $lb.find('.photo-lightbox-content img').attr({ src: photo.src, alt: photo.alt });
    $lb.find('.photo-lightbox-caption').text(photo.caption);
    function setDetail(field, value) {
      var $field = $lb.find('.photo-lightbox-' + field);
      $field.toggle(!!value).attr('title', value || '').find('span').text(value || '');
    }
    setDetail('date', photo.date);
    setDetail('location', photo.location.trim());
    setDetail('camera', photo.camera);
    setDetail('settings', item.dataset.settings);
    lockPageScroll();
    $lb.addClass('open').attr('aria-hidden', 'false');
    if (opening) $lb.find('.photo-lightbox-close')[0].focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!$('#photo-lightbox').hasClass('open')) return;
    $('#photo-lightbox').removeClass('open').attr('aria-hidden', 'true');
    unlockPageScroll();
    if (photoTrigger) photoTrigger.focus({ preventScroll: true });
    photoTrigger = null;
  }

  $('#photo-gallery .photo-item').on('click', function() {
    photoItems = allPhotos;
    showPhoto(photoItems.indexOf(this));
    // Some browsers do not focus a button on pointer activation.
    photoTrigger = this;
  });

  $('.photo-lightbox-close, .photo-lightbox-backdrop').on('click', closeLightbox);

  $('.photo-lightbox-prev').on('click', function(e) {
    e.stopPropagation();
    showPhoto(currentPhotoIndex - 1);
  });

  $('.photo-lightbox-next').on('click', function(e) {
    e.stopPropagation();
    showPhoto(currentPhotoIndex + 1);
  });

  $(document).on('keydown', function(e) {
    var $lb = $('#photo-lightbox');
    if (!$lb.hasClass('open')) return;
    if (['ArrowLeft', 'ArrowRight', 'Escape'].indexOf(e.key) !== -1) e.preventDefault();
    if (e.key === 'ArrowLeft') showPhoto(currentPhotoIndex - 1);
    if (e.key === 'ArrowRight') showPhoto(currentPhotoIndex + 1);
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'Tab') {
      var $buttons = $lb.find('button').filter(':visible');
      var first = $buttons[0];
      var last = $buttons[$buttons.length - 1];
      if (!$lb[0].contains(document.activeElement) ||
          (e.shiftKey && document.activeElement === first) ||
          (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  });

  // Profile picture switcher
  //
  // Picking an icon - or the rotation timer - dissolves the new photo in patch
  // by patch. Every patch is painted onto one canvas: the patches used to be
  // absolutely positioned elements holding their own copy of the photo, and a
  // thousand of those is a thousand composited layers, which phones cannot
  // afford. They light up in a shuffled order rather than sweeping a direction,
  // so the photo appears to surface all over at once instead of being wiped on.
  var profileStage = document.getElementById('profile-pic');
  if (profileStage) {
    var $profileImg = $('#profile-pic-img');
    var $profileBtns = $('.profile-switch-btn');
    var profileTransition = JSON.parse(profileStage.getAttribute('data-transition'));
    var TILE_ROWS = profileTransition.patch_rows;
    var TILE_COLS = profileTransition.patch_columns;
    var PROFILE_DURATION = profileTransition.duration_ms;
    var TILE_FADE = Math.min(profileTransition.patch_fade_ms, PROFILE_DURATION);
    // Use the same YAML timing for both the stagger and each patch's own fade.
    var TILE_SPREAD = PROFILE_DURATION - TILE_FADE;
    var AUTO_SWITCH = profileTransition.auto_switch_ms || 0;
    var profileEase = buildEasing(profileTransition.easing);
    var profileRequest = 0;
    var activeProfileTransition = 0;
    var decodedPhotos = Object.create(null);
    var currentProfileSrc = $profileImg.attr('src');
    var dissolveCanvas = null;
    var dissolveFrame = 0;

    // The YAML names a CSS timing function, which a canvas has to evaluate for
    // itself. Sample the curve into a table once instead of solving it per
    // patch per frame.
    function buildEasing(spec) {
      var points = String(spec).match(/-?\d*\.?\d+/g);
      if (!points || points.length < 4) return function(t) { return t; };
      var x1 = +points[0], y1 = +points[1], x2 = +points[2], y2 = +points[3];
      function axis(p, a, b) {
        var q = 1 - p;
        return 3 * q * q * p * a + 3 * q * p * p * b + p * p * p;
      }
      var STEPS = 64;
      var table = new Float32Array(STEPS + 1);
      for (var i = 0; i <= STEPS; i++) {
        var x = i / STEPS;
        var lo = 0, hi = 1, mid = x;
        for (var k = 0; k < 20; k++) { // Bisect for the parameter that lands on x.
          mid = (lo + hi) / 2;
          if (axis(mid, x1, x2) < x) lo = mid; else hi = mid;
        }
        table[i] = axis(mid, y1, y2);
      }
      return function(t) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        var at = t * STEPS;
        var i = Math.floor(at);
        return table[i] + (table[i + 1] - table[i]) * (at - i);
      };
    }

    function prepareProfilePhoto(src) {
      if (!decodedPhotos[src]) {
        decodedPhotos[src] = new Promise(function(resolve, reject) {
          var photo = new Image();
          photo.onload = function() {
            if (photo.decode) photo.decode().then(function() { resolve(photo); }, reject);
            else resolve(photo);
          };
          photo.onerror = reject;
          photo.src = src;
        }).catch(function() {
          delete decodedPhotos[src]; // A later click can retry a failed load.
          return null;
        });
      }
      return decodedPhotos[src];
    }

    // Retain decoded images, and wait for readiness before starting a dissolve.
    $profileBtns.each(function() {
      prepareProfilePhoto($(this).data('image'));
      var selectedIcon = this.querySelector('.profile-switch-svg').cloneNode(true);
      selectedIcon.classList.add('profile-switch-svg--selected');
      this.appendChild(selectedIcon);
    });

    var reduceMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // A click wants its feedback at once, so the colour wipes across in its own
    // brisk time. A change the photo made on its own has no such moment to
    // answer, so there the wipe is stretched to the length of the dissolve and
    // the two read as one movement.
    var CLICK_WIPE_MS = 320;

    function setActiveProfileBtn($btn, wipeMs) {
      var $previous = $profileBtns.filter('.active');
      var movingLeft = $profileBtns.index($btn) < $profileBtns.index($previous);
      var hiddenLeft = 'inset(0% 100% 0% 0%)';
      var hiddenRight = 'inset(0% 0% 0% 100%)';
      var shown = 'inset(0% 0% 0% 0%)';
      var enteringFrom = movingLeft ? hiddenRight : hiddenLeft;
      var leavingTo = movingLeft ? hiddenLeft : hiddenRight;

      // Capture each live colour mask before retargeting, including any icon
      // still exiting from a rapid earlier click.
      var masks = [];
      $profileBtns.each(function() {
        var icon = this.querySelector('.profile-switch-svg--selected');
        var running = icon.getAnimations ? icon.getAnimations() : [];
        var visible = $(this).hasClass('active') || running.length > 0;
        masks.push({
          icon: icon,
          start: visible ? window.getComputedStyle(icon).clipPath : enteringFrom,
          selected: this === $btn[0],
          visible: visible
        });
        running.forEach(function(animation) { animation.cancel(); });
      });

      $profileBtns.removeClass('active').attr('aria-pressed', 'false');
      $btn.addClass('active').attr('aria-pressed', 'true');
      $(document).trigger('profile:change', [$btn.data('icon')]);
      masks.forEach(function(mask) {
        if (reduceMotion || !mask.icon.animate || (!mask.selected && !mask.visible)) return;
        mask.icon.animate([
          { clipPath: mask.start },
          { clipPath: mask.selected ? shown : leavingTo }
        ], { duration: wipeMs, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' });
      });
    }

    function swapProfilePic(src, $btn, wipeMs) {
      if (currentProfileSrc === src) {
        scheduleAutoSwitch();
        return;
      }
      currentProfileSrc = src;
      var request = ++profileRequest;
      prepareProfilePhoto(src).then(function(photo) {
        if (request !== profileRequest) return;
        if (!photo) {
          currentProfileSrc = $profileBtns.filter('.active').data('image');
          scheduleAutoSwitch();
          return;
        }
        beginProfileSwap(src, $btn, photo, wipeMs || CLICK_WIPE_MS);
      });
    }

    // A dissolve that is still running gets committed rather than dropped:
    // removing its canvas alone would snap the frame back to the photo before it.
    function endDissolve() {
      if (dissolveFrame) cancelAnimationFrame(dissolveFrame);
      dissolveFrame = 0;
      if (dissolveCanvas) {
        $profileImg.attr('src', dissolveCanvas.getAttribute('data-src'));
        dissolveCanvas.parentNode.removeChild(dissolveCanvas);
        dissolveCanvas = null;
      }
    }

    function beginProfileSwap(src, $btn, photo, wipeMs) {
      var transition = ++activeProfileTransition;
      setActiveProfileBtn($btn, wipeMs);
      endDissolve();

      var stageW = profileStage.clientWidth;
      var stageH = profileStage.clientHeight;
      var canvas = !reduceMotion && stageW > 0 && stageH > 0 && photo.naturalWidth
        ? document.createElement('canvas') : null;
      var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
      if (!ctx) {
        $profileImg.attr('src', src);
        scheduleAutoSwitch();
        return;
      }

      // Two device pixels per CSS pixel is already past what the dissolve can
      // show; a phone's third one only costs fill rate.
      var density = Math.min(window.devicePixelRatio || 1, 2);
      var pxW = Math.max(1, Math.round(stageW * density));
      var pxH = Math.max(1, Math.round(stageH * density));
      canvas.width = pxW;
      canvas.height = pxH;
      canvas.className = 'profile-dissolve';
      canvas.setAttribute('data-src', src);
      profileStage.appendChild(canvas);
      dissolveCanvas = canvas;

      // Redo the base image's object-fit: cover crop by hand, so each patch
      // shows exactly the pixels the finished photo will show in that spot.
      var scale = Math.max(pxW / photo.naturalWidth, pxH / photo.naturalHeight);
      var originX = (pxW - photo.naturalWidth * scale) / 2;
      var originY = (pxH - photo.naturalHeight * scale) / 2;

      // Patch edges land on whole device pixels so neighbours share an edge
      // exactly; a fractional one leaves a seam across the whole grid.
      var colEdges = [];
      var rowEdges = [];
      for (var c = 0; c <= TILE_COLS; c++) colEdges.push(Math.round(c * pxW / TILE_COLS));
      for (var r = 0; r <= TILE_ROWS; r++) rowEdges.push(Math.round(r * pxH / TILE_ROWS));

      var count = TILE_ROWS * TILE_COLS;
      var order = new Int32Array(count);
      for (var i = 0; i < count; i++) order[i] = i;
      // Fisher-Yates: the patches are laid out in reading order but have to come
      // up in a scattered one, so shuffle the turn order rather than the layout.
      for (var last = count - 1; last > 0; last--) {
        var pick = Math.floor(Math.random() * (last + 1));
        var held = order[last]; order[last] = order[pick]; order[pick] = held;
      }

      var step = TILE_SPREAD / Math.max(1, count - 1);
      var painted = new Float32Array(count); // Alpha already on the canvas.
      var head = 0; // First patch that is not opaque yet.
      var tail = 0; // First patch that has not started yet.
      var startedAt = 0;

      function finishProfileSwap() {
        if (transition !== activeProfileTransition) return;
        // The rotation counts from the photo that just settled, not from a
        // fixed cadence, so a picture is always on screen for its full turn.
        scheduleAutoSwitch();
        $profileImg.attr('src', src);
        var ready = $profileImg[0].decode ? $profileImg[0].decode() : Promise.resolve();
        ready.catch(function() {}).then(function() {
          // Only lift the cover once the <img> underneath holds the new photo.
          requestAnimationFrame(function() {
            if (transition === activeProfileTransition && dissolveCanvas === canvas) {
              canvas.parentNode.removeChild(canvas);
              dissolveCanvas = null;
            }
          });
        });
      }

      // One pass over the patches that are mid-fade, rather than a timer each:
      // at this count the gap between two starts is under 2ms, well below what
      // setTimeout can resolve, so the timers would clump into visible steps.
      function paintFrame(now) {
        if (transition !== activeProfileTransition) return;
        if (!startedAt) startedAt = now;
        var elapsed = now - startedAt;
        while (tail < count && tail * step <= elapsed) tail++;
        for (var turn = head; turn < tail; turn++) {
          var was = painted[turn];
          if (was >= 1) continue;
          var target = TILE_FADE > 0
            ? profileEase(Math.min(1, (elapsed - turn * step) / TILE_FADE))
            : 1;
          if (target <= was) continue;
          // Painting alpha a over alpha A leaves A + a(1 - A), so solve for the
          // a that lands on this patch's target and the fade stays true to the
          // easing curve instead of drifting opaque.
          ctx.globalAlpha = target >= 1 ? 1 : (target - was) / (1 - was);
          var tile = order[turn];
          var col = tile % TILE_COLS;
          var row = (tile - col) / TILE_COLS;
          var x = colEdges[col];
          var y = rowEdges[row];
          var w = colEdges[col + 1] - x;
          var h = rowEdges[row + 1] - y;
          if (w > 0 && h > 0) {
            ctx.drawImage(photo,
              (x - originX) / scale, (y - originY) / scale, w / scale, h / scale,
              x, y, w, h);
          }
          painted[turn] = target;
        }
        // Every patch fades for the same length of time, so they finish in the
        // order they started and the head only ever moves forwards.
        while (head < count && painted[head] >= 1) head++;
        if (head < count) {
          dissolveFrame = requestAnimationFrame(paintFrame);
          return;
        }
        dissolveFrame = 0;
        finishProfileSwap();
      }

      dissolveFrame = requestAnimationFrame(paintFrame);
    }

    // The photo also rotates on its own. A manual pick restarts the clock, so
    // the photo somebody just chose is never replaced a moment later.
    var autoSwitchTimer = 0;
    var profileOnScreen = true;
    if (window.IntersectionObserver) {
      new IntersectionObserver(function(entries) {
        profileOnScreen = entries[entries.length - 1].isIntersecting;
      }).observe(profileStage);
    }

    function scheduleAutoSwitch() {
      if (!AUTO_SWITCH) return;
      clearTimeout(autoSwitchTimer);
      autoSwitchTimer = setTimeout(function() {
        // Skip a turn rather than dissolve into a photo nobody is looking at.
        if (document.hidden || !profileOnScreen) {
          scheduleAutoSwitch();
          return;
        }
        var index = $profileBtns.index($profileBtns.filter('.active'));
        var $next = $profileBtns.eq((index + 1) % $profileBtns.length);
        // The clock is restarted by the swap itself, once the photo has landed.
        swapProfilePic($next.data('image'), $next, PROFILE_DURATION);
      }, AUTO_SWITCH);
    }

    $(document).on('visibilitychange', function() {
      if (!document.hidden) scheduleAutoSwitch();
    });

    $profileBtns.on('click', function() {
      swapProfilePic($(this).data('image'), $(this));
      scheduleAutoSwitch();
    });

    scheduleAutoSwitch();
  }

  init();

  // Dark mode toggle (persists preference in localStorage, smooth transition).
  (function initThemeToggle() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    var transitionTimer = 0;
    var iconAnimations = [];
    function syncState() {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      btn.setAttribute('aria-pressed', String(dark));
      btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
    btn.addEventListener('click', function() {
      var reduceMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduceMotion) {
        clearTimeout(transitionTimer);
        document.documentElement.classList.add('theme-transitioning');
        transitionTimer = setTimeout(function() {
          document.documentElement.classList.remove('theme-transitioning');
        }, 440);
      }
      var nextDark = document.documentElement.getAttribute('data-theme') !== 'dark';
      var incoming = btn.querySelector(nextDark ? '.theme-toggle-sun' : '.theme-toggle-moon');
      var outgoing = btn.querySelector(nextDark ? '.theme-toggle-moon' : '.theme-toggle-sun');
      // Capture the current pose so repeated clicks interrupt smoothly.
      var outgoingStyle = getComputedStyle(outgoing);
      var outgoingPose = { transform: outgoingStyle.transform, opacity: outgoingStyle.opacity };
      iconAnimations.forEach(function(animation) { animation.cancel(); });
      iconAnimations = [];
      if (!reduceMotion && incoming.animate) {
        iconAnimations.push(outgoing.animate([
          outgoingPose,
          { transform: 'rotate(65deg)', opacity: 0 }
        ], { duration: 220, easing: 'cubic-bezier(0.4, 0, 1, 1)' }));
        iconAnimations.push(incoming.animate([
          { transform: 'rotate(-65deg)', opacity: 0 },
          { transform: 'rotate(0deg)', opacity: 1 }
        ], { duration: 320, delay: 220, fill: 'backwards', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }));
      }
      if (nextDark) document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem('theme', nextDark ? 'dark' : 'light'); } catch (e) {}
      syncState();
      $(document).trigger('theme:change', [nextDark]);
    });
    syncState();
  })();

  // Winter easter egg: when the profile switches to the ski photo, a subtle
  // snowflake crystal appears at the top-right. Clicking it toggles fine
  // falling snow, bottom accumulation, light corner frost, and a broom to sweep the drift away.
  (function initWinterEasterEgg() {
    function getSnowPalette() {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      return dark
        ? { snow: '226, 236, 255', frost: '204, 222, 255' }
        : { snow: '128, 146, 246', frost: '128, 146, 246' };
    }
    var palette = getSnowPalette();
    var winterOn = false;
    var melting = false;
    var enterProgress = 0;
    var driftOpacity = 1;
    var isSkiActive = $('.profile-switch-btn.active').data('icon') === 'ski';
    var triggerBtn = null;
    var overlay = null;
    var snowCanvas = null;
    var snowCtx = null;
    var frostCanvas = null;
    var frostCtx = null;
    var flakes = [];
    var snowBins = [];
    var snowCaps = [];
    var BIN_STEP = 6;
    var MAX_DRIFT = 16;
    var snowAge = 0;
    var lastFrameTime = 0;
    var sweepProgress = -1;
    var broom = null;
    var sweepBtn = document.createElement('button');
    sweepBtn.type = 'button';
    sweepBtn.className = 'winter-trigger winter-sweep-trigger';
    sweepBtn.title = 'Sweep away the snow';
    sweepBtn.setAttribute('aria-label', 'Sweep away the snow');
    sweepBtn.hidden = true;
    sweepBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="winter-broom-icon" d="M19 2a1.3 1.3 0 0 1 2 1.6l-6.5 8.2-2-1.6ZM10.5 10.5l5 4 .5 5.5-3.4.7-.2-3.5-1.4 3.8-3.1-.2 1.3-4-2.8 3.6L3 18.5q2.8-6.2 7.5-8Z"/></svg>';
    document.body.appendChild(sweepBtn);
    sweepBtn.addEventListener('click', function() {
      if (!winterOn || sweepProgress >= 0) return;
      sweepBtn.hidden = true;
      triggerBtn.focus({ preventScroll: true });
      if (prefersReducedMotion()) {
        resetSnowDrift();
        drawFrame(false);
        return;
      }
      sweepProgress = 0;
      broom.hidden = false;
    });
    var rafId = 0;
    var width = 0;
    var height = 0;

    function prefersReducedMotion() {
      return window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    var snowflakeShapes = [
      'M12 2v20M3.34 7l17.32 10M20.66 7 3.34 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M20 14l-4 1 1 4M17 5l-1 4 4 1M7 19l1-4-4-1',
      'M12 2v20M2 12h20M5 5l14 14M19 5 5 19M9 3l3 3 3-3M9 21l3-3 3 3M3 9l3 3-3 3M21 9l-3 3 3 3',
      'M12 2v20M3.34 7l17.32 10M20.66 7 3.34 17M12 7l4.33 2.5v5L12 17l-4.33-2.5v-5ZM10 3l2 2 2-2M10 21l2-2 2 2M4 8l3 .5-.5-3M20 16l-3-.5.5 3M17.5 5.5l-.5 3 3-.5M6.5 18.5l.5-3-3 .5',
      'M12 2v20M3.34 7l17.32 10M20.66 7 3.34 17M8.5 5l3.5 4 3.5-4M8.5 19l3.5-4 3.5 4M4.2 11l5.2-.8-1.7-5M19.8 13l-5.2.8 1.7 5M16.3 5.2l-1.7 5 5.2.8M7.7 18.8l1.7-5-5.2-.8'
    ];
    function updateTriggerVisibility() {
      if (!triggerBtn) return;
      var visible = isSkiActive || winterOn;
      if (visible && !triggerBtn.classList.contains('is-visible')) {
        triggerBtn.querySelector('path').setAttribute('d', snowflakeShapes[Math.floor(Math.random() * snowflakeShapes.length)]);
      }
      if (!visible && triggerBtn.classList.contains('is-visible') &&
          !prefersReducedMotion() && triggerBtn.animate) {
        triggerBtn.animate([
          { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
          { opacity: 0.9, transform: 'translateY(3px) skewX(12deg) scale(1.08, 0.88)', filter: 'blur(0.3px)', offset: 0.25 },
          { opacity: 0.7, transform: 'translateY(7px) skewX(-14deg) scale(0.92, 0.72)', filter: 'blur(0.7px)', offset: 0.48 },
          { opacity: 0.4, transform: 'translateY(12px) skewX(9deg) scale(1.25, 0.38)', filter: 'blur(1.2px)', offset: 0.72 },
          { opacity: 0, transform: 'translateY(17px) skewX(-4deg) scale(1.45, 0.04)', filter: 'blur(2px)' }
        ], { duration: 850, easing: 'ease-in-out' });
      }
      triggerBtn.classList.toggle('is-visible', visible);
      triggerBtn.tabIndex = visible ? 0 : -1;
      triggerBtn.setAttribute('aria-pressed', String(winterOn));
    }

    // Mount the snowflake trigger at the top-right corner of the page.
    triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'winter-trigger';
    triggerBtn.title = 'Let it snow';
    triggerBtn.setAttribute('aria-label', 'Toggle snow easter egg');
    triggerBtn.setAttribute('aria-pressed', 'false');
    triggerBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + snowflakeShapes[0] + '"/></svg>';
    document.body.appendChild(triggerBtn);
    triggerBtn.addEventListener('click', function() {
      setWinterMode(!winterOn);
    });
    updateTriggerVisibility();

    // Deterministic PRNG so windowpane frost crystals stay consistent across resizes.
    function mulberry32(seed) {
      return function() {
        var t = (seed += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Draw a sparse, whisper-thin ice needle with just a few fine straight spurs
    // (like delicate frost creeping in from the corners of cold glass).
    function drawFrostCrack(ctx, x, y, angle, len, alpha, rng) {
      if (len < 6) return;
      var ex = x + Math.cos(angle) * len;
      var ey = y + Math.sin(angle) * len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = 'rgba(' + palette.frost + ', ' + alpha.toFixed(3) + ')';
      ctx.stroke();

      var spurs = Math.max(2, Math.min(5, Math.floor(len / 9)));
      for (var i = 1; i <= spurs; i++) {
        var t = (i / (spurs + 0.8)) + (rng() - 0.5) * 0.08;
        var bx = x + (ex - x) * t;
        var by = y + (ey - y) * t;
        var sLen = (5 + rng() * 9) * (1 - t * 0.45);
        var spread = 0.58 + rng() * 0.25;
        ctx.lineWidth = 0.55;
        ctx.strokeStyle = 'rgba(' + palette.frost + ', ' + (alpha * 0.72).toFixed(3) + ')';
        ctx.beginPath();
        if (rng() > 0.25) {
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(angle + spread) * sLen, by + Math.sin(angle + spread) * sLen);
        }
        if (rng() > 0.25) {
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(angle - spread) * sLen, by + Math.sin(angle - spread) * sLen);
        }
        ctx.stroke();
      }
    }

    function paintCornerCrystals() {
      if (!frostCtx) return;
      frostCtx.clearRect(0, 0, width, height);
      // Spread frost much further horizontally along the top/bottom edges than vertically.
      var reachX = Math.max(190, Math.min(340, width * 0.28));
      var reachY = Math.max(95, Math.min(145, height * 0.16));
      var corners = [
        { x: 0, y: 0, sx: 1, sy: 1, seed: 17 },
        { x: width, y: 0, sx: -1, sy: 1, seed: 31 },
        { x: 0, y: height, sx: 1, sy: -1, seed: 53 },
        { x: width, y: height, sx: -1, sy: -1, seed: 79 }
      ];

      for (var c = 0; c < corners.length; c++) {
        var corner = corners[c];
        var rng = mulberry32(corner.seed);
        frostCtx.save();
        frostCtx.translate(corner.x, corner.y);
        frostCtx.scale(corner.sx, corner.sy);
        frostCtx.lineCap = 'round';

        // Elliptical soft icy haze that stretches further along the horizontal edge.
        frostCtx.save();
        frostCtx.scale(reachX / reachY, 1);
        var mist = frostCtx.createRadialGradient(0, 0, 0, 0, 0, reachY * 0.95);
        mist.addColorStop(0, 'rgba(' + palette.frost + ', 0.11)');
        mist.addColorStop(0.45, 'rgba(' + palette.frost + ', 0.045)');
        mist.addColorStop(1, 'rgba(' + palette.frost + ', 0)');
        frostCtx.fillStyle = mist;
        frostCtx.fillRect(0, 0, reachY, reachY);
        frostCtx.restore();

        // Crossing frost cracks in the corner + sparse needles trailing sideways along the edge.
        var cracks = [
          { x: 0, y: 0, a: 0.34, l: reachY * 0.44, al: 0.26 },
          { x: 0, y: 0, a: 0.72, l: reachY * 0.52, al: 0.28 },
          { x: 0, y: 0, a: 1.12, l: reachY * 0.46, al: 0.26 },
          { x: reachX * 0.08, y: 0, a: 1.05, l: reachY * 0.42, al: 0.23 },
          { x: reachX * 0.19, y: 0, a: 1.24, l: reachY * 0.36, al: 0.2 },
          { x: reachX * 0.32, y: 0, a: 1.38, l: reachY * 0.31, al: 0.17 },
          { x: reachX * 0.46, y: 0, a: 1.48, l: reachY * 0.27, al: 0.14 },
          { x: reachX * 0.61, y: 0, a: 1.42, l: reachY * 0.23, al: 0.12 },
          { x: reachX * 0.76, y: 0, a: 1.56, l: reachY * 0.18, al: 0.09 },
          { x: reachX * 0.9,  y: 0, a: 1.62, l: reachY * 0.13, al: 0.07 },
          { x: 0, y: reachY * 0.18, a: 0.52, l: reachY * 0.34, al: 0.21 },
          { x: 0, y: reachY * 0.42, a: 0.26, l: reachY * 0.25, al: 0.15 },
          { x: 0, y: reachY * 0.7,  a: 0.14, l: reachY * 0.17, al: 0.1 }
        ];
        for (var k = 0; k < cracks.length; k++) {
          var cr = cracks[k];
          drawFrostCrack(
            frostCtx,
            cr.x,
            cr.y,
            cr.a + (rng() - 0.5) * 0.16,
            cr.l * (0.85 + rng() * 0.28),
            cr.al,
            rng
          );
        }

        // Airy frost-dust speckles stretching horizontally along the edge and fading smoothly.
        for (var d = 0; d < 120; d++) {
          var u = Math.pow(rng(), 1.35);
          var ang = rng() * (Math.PI / 2);
          var px = Math.cos(ang) * u * reachX;
          var py = Math.sin(ang) * u * reachY;
          var dr = 0.5 + rng() * 1.1;
          var alpha = Math.max(0, 1 - u) * (0.07 + rng() * 0.18);
          frostCtx.fillStyle = 'rgba(' + palette.frost + ', ' + alpha.toFixed(3) + ')';
          frostCtx.beginPath();
          frostCtx.arc(px, py, dr, 0, Math.PI * 2);
          frostCtx.fill();
        }
        frostCtx.restore();
      }
    }

    function ensureOverlay() {
      if (overlay) return;
      overlay = document.createElement('div');
      overlay.className = 'winter-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML =
        '<canvas class="winter-frost-canvas"></canvas>' +
        '<canvas class="winter-snow"></canvas>';
      document.body.appendChild(overlay);
      frostCanvas = overlay.querySelector('.winter-frost-canvas');
      frostCtx = frostCanvas.getContext('2d');
      snowCanvas = overlay.querySelector('.winter-snow');
      snowCtx = snowCanvas.getContext('2d');
      broom = document.createElement('div');
      broom.className = 'winter-broom';
      broom.hidden = true;
      // Hand-drawn wooden handle, bound straw head, and individual bristles.
      broom.innerHTML = '<svg viewBox="0 0 110 180" aria-hidden="true">' +
        '<path d="M56 128 83 12Q85 5 90 7Q94 9 92 15L66 131Z" fill="#a46b43" stroke="#68462f" stroke-width="2"/>' +
        '<path d="m87 15-25 108" fill="none" stroke="#d6aa79" stroke-width="2"/>' +
        '<path d="M48 122Q59 117 72 127L91 165Q60 181 22 161Z" fill="#dfb964" stroke="#997334" stroke-width="2"/>' +
        '<path d="m49 131-18 29m23-28-12 33m18-31-6 33m12-31 2 31m3-29 10 25" stroke="#ac843d" stroke-width="2" fill="none"/>' +
        '<path d="m46 126 28 7-3 8-29-7Z" fill="#8d6560" stroke="#604943" stroke-width="2"/>' +
        '</svg>';
      overlay.appendChild(broom);
      resizeCanvases(true);
      window.addEventListener('resize', function() { resizeCanvases(false); }, { passive: true });
    }

    function buildSnowCaps(count) {
      var caps = new Float32Array(count);
      var rng = mulberry32(421);
      var p1 = rng() * Math.PI * 2;
      var p2 = rng() * Math.PI * 2;
      var p3 = rng() * Math.PI * 2;
      for (var i = 0; i < count; i++) {
        // Layered organic hills so the drift stays naturally bumpy even at full height.
        var wave =
          Math.sin(i * 0.14 + p1) * 2.6 +
          Math.sin(i * 0.31 + p2) * 1.8 +
          Math.sin(i * 0.67 + p3) * 1.1 +
          (rng() - 0.5) * 1.4;
        caps[i] = Math.max(6, Math.min(MAX_DRIFT, 10.8 + wave));
      }
      for (var j = 1; j < count - 1; j++) {
        caps[j] = caps[j] * 0.6 + (caps[j - 1] + caps[j + 1]) * 0.2;
      }
      return caps;
    }

    function resetSnowDrift() {
      var count = Math.ceil(width / BIN_STEP) + 2;
      snowBins = new Float32Array(count);
      snowCaps = buildSnowCaps(count);
      driftOpacity = 1;
      snowAge = 0;
      sweepBtn.hidden = true;
    }

    function makeFlake(staggerTop) {
      // Sparse, calm snowfall: mostly tiny micro-dots with occasional slightly larger flakes.
      var large = Math.random() < 0.22;
      var r = large ? 1.7 + Math.random() * 0.85 : 0.7 + Math.random() * 0.65;
      return {
        x: Math.random() * width,
        y: staggerTop ? -Math.random() * (height * 0.65) - 6 : -8 - Math.random() * 24,
        r: r,
        vy: 0.38 + Math.random() * 0.68,
        vx: (Math.random() - 0.5) * 0.18,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: 0.008 + Math.random() * 0.012,
        amp: 0.14 + Math.random() * 0.28,
        alpha: large ? 0.42 + Math.random() * 0.34 : 0.3 + Math.random() * 0.36
      };
    }

    function seedFreshFlakes() {
      var targetCount = Math.max(28, Math.min(58, Math.round(width / 24)));
      flakes = [];
      for (var i = 0; i < targetCount; i++) {
        flakes.push(makeFlake(true));
      }
    }

    function resizeCanvases(resetDrift) {
      if (!snowCanvas || !snowCtx || !frostCanvas || !frostCtx) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var oldBins = snowBins;
      width = window.innerWidth;
      height = window.innerHeight;

      snowCanvas.width = Math.round(width * dpr);
      snowCanvas.height = Math.round(height * dpr);
      snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      frostCanvas.width = Math.round(width * dpr);
      frostCanvas.height = Math.round(height * dpr);
      frostCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      paintCornerCrystals();

      var newCount = Math.ceil(width / BIN_STEP) + 2;
      if (resetDrift || !oldBins || oldBins.length === 0) {
        resetSnowDrift();
      } else if (oldBins.length !== newCount) {
        var resampled = new Float32Array(newCount);
        for (var i = 0; i < newCount; i++) {
          var src = Math.min(oldBins.length - 1, Math.round((i / (newCount - 1)) * (oldBins.length - 1)));
          resampled[i] = oldBins[src];
        }
        snowBins = resampled;
        snowCaps = buildSnowCaps(newCount);
      }

      if (!melting) {
        var targetCount = Math.max(28, Math.min(58, Math.round(width / 24)));
        while (flakes.length < targetCount) flakes.push(makeFlake(true));
        if (flakes.length > targetCount) flakes.length = targetCount;
      }
    }

    function depositSnow(x, r) {
      var center = Math.round(x / BIN_STEP);
      var spread = 6;
      var amount = 0.4 + r * 0.3;
      for (var d = -spread; d <= spread; d++) {
        var idx = center + d;
        if (idx < 0 || idx >= snowBins.length) continue;
        var cap = snowCaps.length === snowBins.length ? snowCaps[idx] : MAX_DRIFT;
        var w = Math.exp(-(d * d) / 11);
        snowBins[idx] = Math.min(cap, snowBins[idx] + amount * w);
      }
      var lo = Math.max(1, center - spread - 1);
      var hi = Math.min(snowBins.length - 2, center + spread + 1);
      for (var i = lo; i <= hi; i++) {
        snowBins[i] = snowBins[i] * 0.82 + (snowBins[i - 1] + snowBins[i + 1]) * 0.09;
      }
    }

    function drawSnowDrift() {
      if (!snowBins.length || driftOpacity <= 0.01) return;
      var maxBin = 0;
      for (var m = 0; m < snowBins.length; m++) {
        if (snowBins[m] > maxBin) maxBin = snowBins[m];
      }
      if (maxBin < 0.25) return;

      var ctx = snowCtx;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height - snowBins[0]);
      for (var i = 1; i < snowBins.length - 1; i++) {
        var x0 = i * BIN_STEP;
        var y0 = height - snowBins[i];
        var x1 = (i + 1) * BIN_STEP;
        var y1 = height - snowBins[i + 1];
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
      }
      ctx.lineTo(width, height - snowBins[snowBins.length - 1]);
      ctx.lineTo(width, height);
      ctx.closePath();

      // Grounded, pillowy gradient: lighter near the top ridge, fuller along the base.
      var fillGrad = ctx.createLinearGradient(0, height - MAX_DRIFT, 0, height);
      fillGrad.addColorStop(0, 'rgba(' + palette.snow + ', ' + (0.16 * driftOpacity).toFixed(3) + ')');
      fillGrad.addColorStop(1, 'rgba(' + palette.snow + ', ' + (0.36 * driftOpacity).toFixed(3) + ')');
      ctx.fillStyle = fillGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, height - snowBins[0]);
      for (var j = 1; j < snowBins.length - 1; j++) {
        var cx = j * BIN_STEP;
        var cy = height - snowBins[j];
        var nx = (j + 1) * BIN_STEP;
        var ny = height - snowBins[j + 1];
        ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
      }
      ctx.lineTo(width, height - snowBins[snowBins.length - 1]);
      ctx.strokeStyle = 'rgba(' + palette.snow + ', ' + (0.58 * driftOpacity).toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    function drawFrame(advance) {
      if (!snowCtx) return false;
      snowCtx.clearRect(0, 0, width, height);

      if (advance && !melting && enterProgress < 1) {
        enterProgress = Math.min(1, enterProgress + 0.018);
      }

      var anyVisible = false;
      for (var i = flakes.length - 1; i >= 0; i--) {
        var f = flakes[i];
        if (advance) {
          f.phase += f.phaseSpeed;
          if (melting) {
            f.vy *= 0.985;
            f.y += f.vy;
            f.x += f.vx + Math.sin(f.phase) * f.amp * 0.6;
            f.r *= 0.986;
            f.alpha *= 0.962;
            if (f.alpha < 0.015 || f.r < 0.25 || f.y > height + 10) {
              flakes.splice(i, 1);
              continue;
            }
          } else {
            f.y += f.vy;
            f.x += f.vx + Math.sin(f.phase) * f.amp;
            if (f.x < -8) f.x = width + 8;
            else if (f.x > width + 8) f.x = -8;
            var bin = Math.max(0, Math.min(snowBins.length - 1, Math.round(f.x / BIN_STEP)));
            if (f.y >= height - snowBins[bin]) {
              depositSnow(f.x, f.r);
              flakes[i] = makeFlake(false);
              f = flakes[i];
            }
          }
        }
        var drawAlpha = f.alpha * (melting ? 1 : enterProgress);
        if (f.y > -6 && drawAlpha > 0.01) {
          anyVisible = true;
          snowCtx.fillStyle = 'rgba(' + palette.snow + ', ' + drawAlpha.toFixed(3) + ')';
          snowCtx.beginPath();
          snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          snowCtx.fill();
        }
      }

      if (advance && melting) {
        var maxDrift = 0;
        for (var b = 0; b < snowBins.length; b++) {
          snowBins[b] = Math.max(0, snowBins[b] * 0.968 - 0.05);
          if (snowBins[b] > maxDrift) maxDrift = snowBins[b];
        }
        driftOpacity = Math.max(0, driftOpacity * 0.975 - 0.004);
        if (maxDrift >= 0.25 && driftOpacity > 0.01) anyVisible = true;
      }

      drawSnowDrift();
      return !melting || anyVisible;
    }

    function loop(timestamp) {
      var elapsed = lastFrameTime ? Math.min((timestamp - lastFrameTime) / 1000, 0.1) : 0;
      lastFrameTime = timestamp;
      var keepGoing = true;
      if (!document.hidden && winterOn) {
        if (sweepProgress >= 0) {
          sweepProgress = Math.min(1, sweepProgress + elapsed / 2.8);
          var scrub = Math.sin(sweepProgress * Math.PI * 14);
          var sweepX = -40 + (width + 80) * sweepProgress + scrub * 12;
          var lift = -Math.max(0, Math.cos(sweepProgress * Math.PI * 14)) * 3;
          broom.style.transform = 'translate(' + sweepX + 'px, ' + lift + 'px) rotate(' + (scrub * 22 - 8) + 'deg)';
          for (var j = 0; j < snowBins.length; j++) {
            if (j * BIN_STEP < sweepX + 20) snowBins[j] = 0;
          }
          if (sweepProgress >= 1) {
            sweepProgress = -1;
            broom.hidden = true;
            resetSnowDrift();
          }
        } else {
          snowAge += elapsed;
          // Time-based accumulation gently grows along the same uneven snowCaps profile.
          for (var b = 0; b < snowBins.length; b++) {
            var cap = snowCaps.length === snowBins.length ? snowCaps[b] : MAX_DRIFT;
            snowBins[b] = Math.min(cap, snowBins[b] + elapsed * 0.32 * (cap / MAX_DRIFT));
          }
          sweepBtn.hidden = snowAge < 60;
          sweepBtn.classList.toggle('is-visible', snowAge >= 60);
        }
      }
      if (!document.hidden) {
        keepGoing = drawFrame(!prefersReducedMotion());
      }
      if (keepGoing) {
        rafId = requestAnimationFrame(loop);
      } else {
        melting = false;
        rafId = 0;
        if (snowCtx) snowCtx.clearRect(0, 0, width, height);
      }
    }

    function setWinterMode(enabled) {
      if (enabled === winterOn) return;
      winterOn = enabled;
      lastFrameTime = 0;
      sweepProgress = -1;
      sweepBtn.hidden = true;
      if (broom) broom.hidden = true;
      updateTriggerVisibility();
      if (winterOn) {
        ensureOverlay();
        melting = false;
        enterProgress = 0;
        driftOpacity = 1;
        resetSnowDrift();
        seedFreshFlakes();
        void overlay.offsetWidth;
        document.body.classList.add('winter-mode');
        if (prefersReducedMotion()) {
          enterProgress = 1;
          for (var i = 0; i < flakes.length; i++) flakes[i].y = Math.random() * (height - 20);
          drawFrame(false);
          if (!rafId) rafId = requestAnimationFrame(loop);
        } else if (!rafId) {
          rafId = requestAnimationFrame(loop);
        }
      } else {
        document.body.classList.remove('winter-mode');
        if (prefersReducedMotion()) {
          melting = false;
          if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
          if (snowCtx) snowCtx.clearRect(0, 0, width, height);
        } else {
          melting = true;
          if (!rafId) rafId = requestAnimationFrame(loop);
        }
      }
    }

    $(document).on('theme:change', function() {
      palette = getSnowPalette();
      if (frostCtx) paintCornerCrystals();
    });

    $(document).on('profile:change', function(_e, icon) {
      isSkiActive = icon === 'ski';
      updateTriggerVisibility();
    });

    $(document).on('keydown', function(e) {
      if (e.key === 'Escape' && winterOn &&
          !$('.side-project-modal.open').length &&
          !$('#photo-lightbox.open').length) {
        setWinterMode(false);
      }
    });
  })();

});

// The address is published as "user [at] host [dot] tld" so it never sits in
// the page as a scrapeable mailto; it is put together only when clicked.
$(function () {
  function emailAddress(button) {
    return button.dataset.email.replace(/\s*\[at\]\s*/g, '@').replace(/\s*\[dot\]\s*/g, '.');
  }

  $('.ping-mail').on('click', function (event) {
    event.preventDefault();
    window.location.href = 'mailto:' + emailAddress(this);
  });

  $('.copy-email').on('click', async function() {
    var address = emailAddress(this);
    var message = this.querySelector('[role="status"]');
    try {
      await navigator.clipboard.writeText(address);
      clearTimeout(this.resetLabel);
      message.textContent = 'Copied!';
      this.resetLabel = setTimeout(function() { message.textContent = ''; }, 1600);
    } catch (error) {
      window.prompt('Copy email address', address);
    }
  });
});
