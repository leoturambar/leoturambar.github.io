/* ==========================================================================
   Leonardo Maver · site.js
   Shared behaviour for every page. No dependencies.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ------------------------------------------------------------------------
     Header: gains a background once the page has scrolled.
     ------------------------------------------------------------------------ */
  var header = document.querySelector('[data-header]');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------------------
     Mobile menu: full-screen overlay, closes on Escape or on link click.
     ------------------------------------------------------------------------ */
  var toggle = document.querySelector('[data-menu-toggle]');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('[data-menu-label]').textContent = open ? 'Close' : 'Menu';
      root.classList.toggle('menu-open', open);
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('menu-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 820 && root.classList.contains('menu-open')) setOpen(false);
    });
  }

  /* ------------------------------------------------------------------------
     Reveal on scroll. Elements are visible by default; the .js class on
     <html> (set inline in <head>) is what hides them until they arrive.
     ------------------------------------------------------------------------ */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------------------------------------
     Sticky index: highlight the section currently being read.
     Uses getBoundingClientRect (see CLAUDE.md), not IntersectionObserver.
     ------------------------------------------------------------------------ */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('[data-toc] a[href^="#"]'));
  if (tocLinks.length) {
    var sections = tocLinks
      .map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); })
      .filter(Boolean);

    var getActiveSection = function () {
      var active = sections[0];
      sections.forEach(function (section) {
        var top = section.getBoundingClientRect().top - 140;
        if (top <= 0) active = section;
      });
      return active;
    };

    var updateActive = function () {
      var active = getActiveSection();
      tocLinks.forEach(function (a) {
        a.classList.toggle('is-active', a.getAttribute('href') === '#' + active.id);
      });
    };
    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  /* ------------------------------------------------------------------------
     Sidenotes: on narrow screens the number becomes a toggle for its note.
     On wide screens notes sit in the margin and the button does nothing.
     ------------------------------------------------------------------------ */
  // Same query as the CSS, negated, so the two can never disagree at fractional widths.
  var narrow = window.matchMedia('(max-width: 1100px)');
  var refs = Array.prototype.slice.call(document.querySelectorAll('.sn__ref'));
  var syncNotes = function () {
    refs.forEach(function (btn) {
      var note = document.getElementById(btn.getAttribute('aria-controls'));
      var shown = !narrow.matches || (note && note.classList.contains('is-open'));
      btn.setAttribute('aria-expanded', String(Boolean(shown)));
    });
  };
  refs.forEach(function (btn) {
    var note = document.getElementById(btn.getAttribute('aria-controls'));
    if (!note) return;
    btn.addEventListener('click', function () {
      if (!narrow.matches) return;
      note.classList.toggle('is-open');
      syncNotes();
    });
  });
  if (refs.length) {
    syncNotes();
    if (narrow.addEventListener) narrow.addEventListener('change', syncNotes);
  }
})();
