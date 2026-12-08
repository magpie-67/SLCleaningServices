// No contact form by design: contact is call/text only (client decision).
// SL Cleaning Services: one script for every page. No libraries, no tracking.
// Every phone link is a plain tel:/sms: link in the HTML and works without JS.

(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Mobile nav toggle ---------- */
  function initNav() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('site-nav');
    if (!toggle || !nav) return;

    function setOpen(open, returnFocus) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
      if (!open && returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true', false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false, true);
      }
    });

    document.addEventListener('click', function (e) {
      if (toggle.getAttribute('aria-expanded') !== 'true') return;
      if (nav.contains(e.target) || toggle.contains(e.target)) return;
      setOpen(false, true);
    });
  }

  /* ---------- 2. Before/after slider ---------- */
  function initSliders() {
    var sliders = document.querySelectorAll('[data-ba]');
    Array.prototype.forEach.call(sliders, function (ba) {
      var range = ba.querySelector('.ba__range');
      if (!range) return;
      range.hidden = false;

      var THUMB = 44; // must match --thumb in styles.css

      function update() {
        var v = Number(range.value);
        ba.style.setProperty('--p', String(v / 100));
        range.setAttribute('aria-valuetext', 'Showing ' + (100 - v) + '% after');
      }

      function setFromX(clientX) {
        var rect = ba.getBoundingClientRect();
        var v = ((clientX - rect.left - THUMB / 2) / (rect.width - THUMB)) * 100;
        range.value = String(Math.max(0, Math.min(100, Math.round(v))));
        update();
      }

      range.addEventListener('input', update);

      // Pointer support on top of the native input, so a tap or drag
      // anywhere on the image moves the handle (iOS only drags the thumb).
      var dragging = false;
      range.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        dragging = true;
        setFromX(e.clientX);
        if (range.setPointerCapture) range.setPointerCapture(e.pointerId);
      });
      range.addEventListener('pointermove', function (e) {
        if (dragging) setFromX(e.clientX);
      });
      function stop() { dragging = false; }
      range.addEventListener('pointerup', stop);
      range.addEventListener('pointercancel', stop);
      range.addEventListener('lostpointercapture', stop);

      update();
    });
  }

  /* ---------- 3. Results filter ---------- */
  function initFilter() {
    var chips = document.querySelectorAll('.chip[data-filter]');
    var cards = document.querySelectorAll('.card[data-service]');
    var status = document.getElementById('filter-status');
    if (!chips.length || !cards.length) return;

    var nouns = { all: 'results', carpet: 'carpet results', couches: 'couch results', rugs: 'rug results', mattresses: 'mattress results' };

    // Hide any chip with no photos behind it yet (rugs and mattresses until
    // the client sends them). Adding a card with that data-service brings it back.
    Array.prototype.forEach.call(chips, function (chip) {
      var f = chip.getAttribute('data-filter');
      if (f === 'all') return;
      var n = document.querySelectorAll('.card[data-service="' + f + '"]').length;
      if (!n) chip.parentElement.hidden = true;
    });

    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.getAttribute('data-filter');
        var shown = 0;
        Array.prototype.forEach.call(chips, function (c) {
          c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
        });
        Array.prototype.forEach.call(cards, function (card) {
          var match = f === 'all' || card.getAttribute('data-service') === f;
          card.hidden = !match;
          if (match) shown++;
        });
        if (status) status.textContent = 'Showing ' + shown + ' ' + (nouns[f] || 'results');
      });
    });
  }

  /* ---------- 4. Lightbox ---------- */
  function initLightbox() {
    var box = document.getElementById('lightbox');
    var openers = document.querySelectorAll('.card__open');
    if (!box || !openers.length) return;

    var stage = box.querySelector('.lightbox__stage');
    var title = box.querySelector('#lightbox-title');
    var count = box.querySelector('.lightbox__count');
    var closeBtn = box.querySelector('.lightbox__close');
    var prevBtn = box.querySelector('.lightbox__prev');
    var nextBtn = box.querySelector('.lightbox__next');
    var current = null;
    var lastOpener = null;

    function visibleOpeners() {
      return Array.prototype.filter.call(openers, function (o) {
        return !o.closest('.card').hidden;
      });
    }

    function render(opener) {
      var card = opener.closest('.card');
      stage.innerHTML = '';
      Array.prototype.forEach.call(card.querySelectorAll('.card__img'), function (imgWrap) {
        var fig = document.createElement('figure');
        fig.className = 'lightbox__fig';
        var clone = imgWrap.cloneNode(true);
        // Move the picture and tag out of the cropped card frame.
        Array.prototype.forEach.call(clone.childNodes, function (n) { fig.appendChild(n.cloneNode(true)); });
        Array.prototype.forEach.call(fig.querySelectorAll('img'), function (img) { img.removeAttribute('loading'); });
        stage.appendChild(fig);
      });
      var caption = card.querySelector('.card__caption strong');
      title.textContent = caption ? caption.textContent : '';
      var list = visibleOpeners();
      count.textContent = (list.indexOf(opener) + 1) + ' of ' + list.length;
      var single = list.length < 2;
      prevBtn.hidden = single;
      nextBtn.hidden = single;
      current = opener;
    }

    function open(opener) {
      lastOpener = opener;
      render(opener);
      box.hidden = false;
      document.body.classList.add('is-locked');
      closeBtn.focus();
    }

    function close() {
      box.hidden = true;
      document.body.classList.remove('is-locked');
      stage.innerHTML = '';
      if (lastOpener) lastOpener.focus();
    }

    function step(dir) {
      var list = visibleOpeners();
      if (list.length < 2) return;
      var i = list.indexOf(current);
      render(list[(i + dir + list.length) % list.length]);
    }

    Array.prototype.forEach.call(openers, function (o) {
      o.addEventListener('click', function () { open(o); });
    });
    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });

    // Click on the dark backdrop closes.
    box.addEventListener('click', function (e) { if (e.target === box) close(); });

    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); return; }
      if (e.key === 'Tab') {
        var focusable = Array.prototype.filter.call(
          box.querySelectorAll('button:not([hidden]), [href], [tabindex]:not([tabindex="-1"])'),
          function (el) { return el.offsetParent !== null; }
        );
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- 5. Smooth scroll for on-page anchors ---------- */
  function initSmoothScroll() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var id = link.getAttribute('href').slice(1);
      if (!id) return;
      var target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      // Reduced motion: an instant jump, no smooth scrolling at all.
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      if (history.pushState) history.pushState(null, '', '#' + id);
    });
  }

  /* ---------- 6. Scroll reveal ---------- */
  function initReveal() {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
    var items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    root.classList.add('reveal-ready');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    Array.prototype.forEach.call(items, function (el) { io.observe(el); });
  }

  function init() {
    initNav();
    initSliders();
    initFilter();
    initLightbox();
    initSmoothScroll();
    initReveal();
  }

  // Loaded in <head> so the .js class is set before first paint (no flash
  // of the no-JS slider layout); everything else waits for the DOM.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
