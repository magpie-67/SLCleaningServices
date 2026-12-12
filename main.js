// No contact form by design: contact is call/text only (client decision).
// SL Cleaning Services: one site script. Motion uses GSAP, self-hosted in
// /vendor (no CDN, no tracking). Everything works without JS or GSAP:
// phone links are plain tel:/sms: links and all content is visible.

(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js');

  // Hide entrance targets before first paint, but only if motion is allowed.
  // If GSAP never arrives, a timeout shows everything again.
  if (!reduceMotion.matches) {
    root.classList.add('motion');
    setTimeout(function () { if (!window.gsap) root.classList.remove('motion'); }, 2500);
  }

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  function motionOK() { return !reduceMotion.matches && !!window.gsap; }

  /* ---------- Floating nav: scrolled state ---------- */
  function initHeader() {
    function onScroll() { root.classList.toggle('is-scrolled', window.scrollY > 12); }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- Nav pill: slides to the hovered/focused link, back to the current page ---------- */
  function initNavPill() {
    var nav = $('.site-nav');
    var pill = nav && $('.nav-pill', nav);
    if (!pill) return;
    var links = $$('a', nav);
    var current = $('a[aria-current="page"]', nav);

    function moveTo(link) {
      if (!link) { pill.style.setProperty('--pill-w', '0px'); return; }
      var n = nav.getBoundingClientRect();
      var r = link.getBoundingClientRect();
      pill.style.setProperty('--pill-x', (r.left - n.left) + 'px');
      pill.style.setProperty('--pill-w', r.width + 'px');
    }

    links.forEach(function (a) {
      a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') moveTo(a); });
      a.addEventListener('focus', function () { moveTo(a); });
      a.addEventListener('blur', function () { moveTo(current); });
    });
    nav.addEventListener('pointerleave', function () { moveTo(current); });

    function place() { moveTo(current); }
    place();
    root.classList.add('has-pill');
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  /* ---------- Small-screen menu sheet ---------- */
  function initMenu() {
    var toggle = $('.nav-toggle');
    var sheet = $('#menu-sheet');
    if (!toggle || !sheet) return;

    // Move the sheet out of the glass header: backdrop-filter there would trap
    // position: fixed inside the header box instead of covering the screen.
    var header = $('.site-header');
    if (header && sheet.parentNode !== document.body) header.parentNode.insertBefore(sheet, header.nextSibling);
    // Everything behind the open menu is made inert so focus stays in header + menu.
    var behind = $$('body > main, body > footer, body > .call-bar, body > .skip-link');

    function isOpen() { return toggle.getAttribute('aria-expanded') === 'true'; }
    function setOpen(open, returnFocus) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      sheet.hidden = !open;
      document.documentElement.classList.toggle('menu-open', open);
      behind.forEach(function (el) { if (open) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
      if (open && motionOK()) {
        window.gsap.fromTo($$('li, .menu-sheet__actions', sheet), { y: 28, opacity: 0 },
          { y: 0, opacity: 1, duration: .6, delay: .08, stagger: .06, ease: 'power3.out', clearProps: 'all' });
      }
      if (!open && returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', function () { setOpen(!isOpen(), false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) setOpen(false, true);
    });
    document.addEventListener('click', function (e) {
      if (!isOpen()) return;
      // A tap on a menu link navigates; close so the page behind is usable on back/forward cache.
      if (e.target.closest && e.target.closest('#menu-sheet a')) { setOpen(false, false); return; }
      if (sheet.contains(e.target) || toggle.contains(e.target) || (header && header.contains(e.target))) return;
      setOpen(false, true);
    });
    window.matchMedia('(min-width: 1200px)').addEventListener('change', function (e) {
      if (e.matches && isOpen()) setOpen(false, false);
    });
  }

  /* ---------- Before/after slider ---------- */
  var sliders = [];
  function initSliders() {
    $$('[data-ba]').forEach(function (ba) {
      var range = $('.ba__range', ba);
      if (!range) return;
      range.hidden = false;
      var THUMB = 44; // matches --thumb in styles.css
      var touched = false;

      function update() {
        var v = Number(range.value);
        ba.style.setProperty('--p', String(v / 100));
        range.setAttribute('aria-valuetext', 'Showing ' + (100 - v) + '% after');
      }
      function set(v) { range.value = String(Math.max(0, Math.min(100, Math.round(v)))); update(); }
      function setFromX(x) {
        var r = ba.getBoundingClientRect();
        set(((x - r.left - THUMB / 2) / (r.width - THUMB)) * 100);
      }

      range.addEventListener('input', function () { touched = true; update(); });
      range.addEventListener('keydown', function () { touched = true; });

      var dragging = false;
      range.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        touched = true;
        dragging = true;
        setFromX(e.clientX);
        if (range.setPointerCapture) range.setPointerCapture(e.pointerId);
      });
      range.addEventListener('pointermove', function (e) { if (dragging) setFromX(e.clientX); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
        range.addEventListener(t, function () { dragging = false; });
      });

      update();
      sliders.push({ el: ba, set: set, range: range, touched: function () { return touched; } });
    });
  }

  // A one-time sweep so people see the slider moves. Stops if they touch it.
  function sweepSlider(s, delay) {
    var gsap = window.gsap;
    var o = { v: 50 };
    gsap.timeline({ delay: delay || 0 })
      .to(o, { v: 30, duration: .9, ease: 'power2.inOut', onUpdate: tick })
      .to(o, { v: 68, duration: 1.1, ease: 'power2.inOut', onUpdate: tick })
      .to(o, { v: 50, duration: .8, ease: 'power2.inOut', onUpdate: tick });
    function tick() { if (!s.touched()) s.set(o.v); else this.kill(); }
  }

  /* ---------- Hero background video: plays only when motion is allowed and the hero is on screen ---------- */
  function initHeroVideo() {
    var v = $('.hero__video');
    if (!v) return;
    var onScreen = true;
    function sync() {
      if (!reduceMotion.matches && onScreen && !document.hidden) {
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        v.pause();
      }
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; sync(); }).observe(v);
    }
    document.addEventListener('visibilitychange', sync);
    if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', sync);
    sync();
  }

  /* ---------- Marquee of job photos ---------- */
  function initMarquee() {
    $$('.marquee').forEach(function (m) {
      var track = $('.marquee__track', m);
      var group = $('.marquee__group', track);
      if (!group) return;

      // Mouse drag to scroll (touch and trackpads scroll natively).
      var drag = null;
      m.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag = { x: e.clientX, left: m.scrollLeft, moved: false };
        m.classList.add('is-dragging');
      });
      window.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.x;
        if (Math.abs(dx) > 4) drag.moved = true;
        m.scrollLeft = drag.left - dx;
        hold();
      });
      window.addEventListener('pointerup', function () {
        if (!drag) return;
        var moved = drag.moved;
        drag = null;
        m.classList.remove('is-dragging');
        if (moved) m.addEventListener('click', function stop(ev) { ev.preventDefault(); ev.stopPropagation(); m.removeEventListener('click', stop, true); }, true);
      });
      $$('img', m).forEach(function (img) { img.draggable = false; });

      if (reduceMotion.matches) return; // no drift: a plain swipeable strip

      // A copy of the photos after the first set, so the strip can loop both ways.
      var clone = group.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      $$('img', clone).forEach(function (img) { img.alt = ''; img.removeAttribute('loading'); img.draggable = false; });
      $$('img', group).forEach(function (i) { i.removeAttribute('loading'); });
      track.appendChild(clone);

      var speed = (Number(m.getAttribute('data-speed')) || 40) / 1000; // px per ms
      var pausedUntil = 0, visible = true, last = 0, pos = 0;
      function hold() { pausedUntil = performance.now() + 2200; }
      ['touchstart', 'wheel', 'keydown'].forEach(function (t) { m.addEventListener(t, hold, { passive: true }); });
      m.addEventListener('scroll', function () {
        var w = group.offsetWidth;
        if (m.scrollLeft >= w) m.scrollLeft -= w;
        else if (m.scrollLeft <= 0 && performance.now() < pausedUntil) m.scrollLeft += w;
      }, { passive: true });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(m);
      }
      m.addEventListener('mouseenter', function () { m.classList.add('is-hover'); });
      m.addEventListener('mouseleave', function () { m.classList.remove('is-hover'); });
      function tick(t) {
        var dt = last ? Math.min(t - last, 50) : 0;
        last = t;
        if (visible && !document.hidden && t > pausedUntil && !drag && !m.classList.contains('is-hover')) {
          pos += speed * dt;
          if (pos >= group.offsetWidth) pos -= group.offsetWidth;
          m.scrollLeft = pos;
        } else {
          pos = m.scrollLeft;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      m.classList.add('is-running');
    });
  }

  /* ---------- Segmented pill slider ---------- */
  function placeSeg(seg, item) {
    var pill = $('.segmented__pill', seg);
    if (!pill || !item) return;
    pill.style.setProperty('--seg-x', item.offsetLeft + 'px');
    pill.style.setProperty('--seg-y', item.offsetTop + 'px');
    pill.style.setProperty('--seg-w', item.offsetWidth + 'px');
    pill.style.setProperty('--seg-h', item.offsetHeight + 'px');
    seg.classList.add('has-seg');
  }
  function activeItem(seg) {
    return $('.segmented__item[aria-pressed="true"], .segmented__item.is-active', seg);
  }
  function initSegmented() {
    var segs = $$('.segmented');
    function placeAll() { segs.forEach(function (s) { placeSeg(s, activeItem(s)); }); }
    placeAll();
    window.addEventListener('resize', placeAll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeAll);
  }

  /* ---------- Services: jump bar follows the section in view ---------- */
  function initJumpbar() {
    var seg = $('.jumpbar .segmented');
    if (!seg) return;
    var items = $$('.segmented__item', seg);
    var sections = items.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });

    function setActive(i) {
      items.forEach(function (a, j) {
        a.classList.toggle('is-active', i === j);
        if (i === j) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      placeSeg(seg, items[i]);
      var it = items[i];
      if (seg.scrollWidth > seg.clientWidth) seg.scrollTo({ left: it.offsetLeft - 24, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) setActive(sections.indexOf(e.target));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { if (s) io.observe(s); });
  }

  /* ---------- Results filter (segmented, with Flip) ---------- */
  function initFilter() {
    var chips = $$('[data-filter]');
    var cards = $$('.card[data-service]');
    var status = $('#filter-status');
    if (!chips.length || !cards.length) return;
    var seg = chips[0].closest('.segmented');
    var nouns = { all: '', carpet: 'carpet ', couches: 'couch ', rugs: 'rug ', mattresses: 'bedhead ', pressure: 'outdoor ' };

    // Hide any filter with no photos behind it.
    chips.forEach(function (c) {
      var f = c.getAttribute('data-filter');
      if (f !== 'all' && !$$('.card[data-service="' + f + '"]').length) c.parentElement.hidden = true;
    });

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.getAttribute('data-filter');
        chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        placeSeg(seg, chip);

        var useFlip = motionOK() && window.Flip;
        var state = useFlip ? window.Flip.getState(cards) : null;
        var shown = 0;
        cards.forEach(function (card) {
          var match = f === 'all' || card.getAttribute('data-service') === f;
          card.hidden = !match;
          if (match) shown++;
        });
        if (useFlip) {
          window.Flip.from(state, {
            duration: .65,
            ease: 'power3.inOut',
            absolute: true,
            onEnter: function (els) { return window.gsap.fromTo(els, { opacity: 0, scale: .92 }, { opacity: 1, scale: 1, duration: .5, ease: 'power3.out' }); }
          });
        }
        if (status) status.textContent = 'Showing ' + shown + ' ' + (nouns[f] || '') + (shown === 1 ? 'result' : 'results');
      });
    });
  }

  /* ---------- Lightbox ---------- */
  function initLightbox() {
    var box = $('#lightbox');
    var openers = $$('.card__open');
    if (!box || !openers.length) return;
    var dialog = $('.lightbox__dialog', box);
    var stage = $('.lightbox__stage', box);
    var title = $('#lightbox-title', box);
    var count = $('.lightbox__count', box);
    var closeBtn = $('.lightbox__close', box);
    var prevBtn = $('.lightbox__prev', box);
    var nextBtn = $('.lightbox__next', box);
    var current = null;
    var lastOpener = null;

    function visible() { return openers.filter(function (o) { return !o.closest('.card').hidden; }); }

    function render(opener, dir) {
      var card = opener.closest('.card');
      stage.innerHTML = '';
      $$('.card__img', card).forEach(function (wrap) {
        var fig = document.createElement('figure');
        fig.className = 'lightbox__fig';
        Array.prototype.forEach.call(wrap.childNodes, function (n) { fig.appendChild(n.cloneNode(true)); });
        $$('img', fig).forEach(function (img) { img.removeAttribute('loading'); });
        stage.appendChild(fig);
      });
      var cap = $('.card__caption strong', card);
      title.textContent = cap ? cap.textContent : '';
      var list = visible();
      count.textContent = (list.indexOf(opener) + 1) + ' of ' + list.length;
      prevBtn.hidden = nextBtn.hidden = list.length < 2;
      current = opener;
      if (dir && motionOK()) {
        window.gsap.fromTo($$('.lightbox__fig', stage), { x: 40 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: .45, stagger: .05, ease: 'power3.out' });
      }
    }

    function open(opener) {
      lastOpener = opener;
      render(opener);
      box.hidden = false;
      document.body.classList.add('is-locked');
      closeBtn.focus();
      if (motionOK()) {
        // The dialog grows out of the card that was opened.
        var o = opener.getBoundingClientRect();
        var d = dialog.getBoundingClientRect();
        window.gsap.fromTo(box, { opacity: 0 }, { opacity: 1, duration: .3, ease: 'power2.out' });
        window.gsap.fromTo(dialog, {
          x: (o.left + o.width / 2) - (d.left + d.width / 2),
          y: (o.top + o.height / 2) - (d.top + d.height / 2),
          scale: Math.max(.2, o.width / d.width),
          opacity: .4
        }, { x: 0, y: 0, scale: 1, opacity: 1, duration: .6, ease: 'expo.out', clearProps: 'transform,opacity' });
      }
    }

    function finishClose() {
      box.hidden = true;
      document.body.classList.remove('is-locked');
      stage.innerHTML = '';
      if (lastOpener) lastOpener.focus();
    }
    function close() {
      if (motionOK()) {
        window.gsap.to(dialog, { scale: .94, opacity: 0, duration: .22, ease: 'power2.in' });
        window.gsap.to(box, { opacity: 0, duration: .25, ease: 'power2.in', onComplete: function () {
          window.gsap.set([box, dialog], { clearProps: 'all' });
          finishClose();
        } });
      } else {
        finishClose();
      }
    }

    function step(dir) {
      var list = visible();
      if (list.length < 2) return;
      render(list[(list.indexOf(current) + dir + list.length) % list.length], dir);
    }

    openers.forEach(function (o) { o.addEventListener('click', function () { open(o); }); });
    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });

    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); return; }
      if (e.key === 'Tab') {
        var f = $$('button, [href], [tabindex]:not([tabindex="-1"])', box).filter(function (el) {
          return !el.hidden && el.offsetParent !== null;
        });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }

  /* ---------- Smooth scroll for on-page anchors ---------- */
  function initSmoothScroll() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var id = link.getAttribute('href').slice(1);
      var target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      if (history.pushState) history.pushState(null, '', '#' + id);
    });
  }

  /* ---------- Copy the phone number ---------- */
  function initCopy() {
    $$('.copy-btn[data-copy]').forEach(function (btn) {
      var status = $('[data-copy-status]', btn.closest('.call-panel') || document);
      var timer;
      btn.hidden = false;
      function done(ok) {
        if (status) status.textContent = ok ? 'Phone number copied' : 'Could not copy. The number is 0405 084 108.';
        if (status) status.classList.toggle('is-shown', !ok);
        if (!ok) return;
        btn.classList.add('is-copied');
        clearTimeout(timer);
        timer = setTimeout(function () { btn.classList.remove('is-copied'); if (status) status.textContent = ''; }, 1800);
      }
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-copy');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else {
          done(false);
        }
      });
    });
  }

  /* ---------- Magnetic primary call button (desktop pointers only) ---------- */
  function initMagnetic() {
    if (!canHover.matches || !motionOK()) return;
    $$('.btn--magnetic').forEach(function (btn) {
      var xTo = window.gsap.quickTo(btn, 'x', { duration: .5, ease: 'power3.out' });
      var yTo = window.gsap.quickTo(btn, 'y', { duration: .5, ease: 'power3.out' });
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .22);
        yTo((e.clientY - r.top - r.height / 2) * .3);
      });
      btn.addEventListener('pointerleave', function () { xTo(0); yTo(0); });
    });
  }

  /* ---------- GSAP choreography (only when motion is allowed) ---------- */
  // Wraps each word in a mask span so it can rise into view. Screen readers still get the plain text.
  function splitWords(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var outer = document.createElement('span');
        outer.className = 'w';
        var inner = document.createElement('span');
        inner.className = 'w__in';
        inner.textContent = part;
        outer.appendChild(inner);
        frag.appendChild(outer);
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  // Cards lean toward the mouse in 3D (mouse only, motion allowed).
  function initTilt() {
    if (reduceMotion.matches || !canHover.matches || !window.gsap) return;
    $$('.wwd-card, .card').forEach(function (card) {
      var rx = gsap.quickTo(card, 'rotationX', { duration: .6, ease: 'power3.out' });
      var ry = gsap.quickTo(card, 'rotationY', { duration: .6, ease: 'power3.out' });
      gsap.set(card, { transformPerspective: 900 });
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - .5) * 8);
        rx(-((e.clientY - r.top) / r.height - .5) * 8);
      });
      card.addEventListener('pointerleave', function () { rx(0); ry(0); });
    });
  }

  function initMotion() {
    var gsap = window.gsap;
    if (!gsap || reduceMotion.matches) {
      root.classList.remove('motion');
      $$('.steps li').forEach(function (li) { li.classList.add('is-reached'); });
      return;
    }
    var ST = window.ScrollTrigger;
    if (ST) gsap.registerPlugin(ST);
    if (window.Flip) gsap.registerPlugin(window.Flip);

    var hero = $$('[data-in="hero"]');
    var frame = $('[data-in="hero-frame"]');
    var tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

    // Nav drops in; the swallow badge spins in after it.
    tl.from('.nav-shell', { y: -24, opacity: 0, duration: .9 }, 0)
      .fromTo('.site-header .wordmark__logo', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'expo.inOut', clearProps: 'clipPath' }, .2)
      .from('.site-header .insta-btn', { scale: 0, rotate: -180, duration: .9, ease: 'back.out(2)', clearProps: 'transform' }, .6);

    // A light sweep across the gold words of the headline, once.
    var shine = $('.gold-shine');
    if (shine) tl.to(shine, { backgroundPosition: '0% 0', duration: 1.8, ease: 'power2.inOut' }, .9);

    // Copy rises out of a blur, in reading order.
    if (hero.length) {
      tl.fromTo(hero, { opacity: 0, y: 28, filter: 'blur(10px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, stagger: .09, clearProps: 'filter,transform' }, .15);
    }

    // Signature: the photo window opens from a hairline, like a slit of light.
    if (frame) {
      var ba = $('.ba', frame);
      gsap.set(frame, { opacity: 1 });
      tl.fromTo(ba, { clipPath: 'inset(49.6% 0% 49.6% 0% round 32px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' }, .25)
        .from($$('.ba__label, .ba__handle', ba), { opacity: 0, duration: .6, stagger: .08 }, 1.3)
        .from($('.ba__caption', frame), { opacity: 0, y: 10, duration: .7 }, 1.4);
      if (sliders[0]) sweepSlider(sliders[0], 2.1);
      if (ST) {
        gsap.to(ba, { yPercent: -6, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      }
    }

    // Count-ups: the real value is in the HTML; animate from zero once.
    $$('[data-count]').forEach(function (el, i) {
      var to = parseFloat(el.getAttribute('data-count'));
      var dec = Number(el.getAttribute('data-decimals') || 0);
      var o = { v: 0 };
      gsap.to(o, { v: to, duration: 1.6 + i * .1, delay: .9 + i * .1, ease: 'power3.out',
        onUpdate: function () { el.textContent = o.v.toFixed(dec); },
        onComplete: function () { el.textContent = to.toFixed(dec); } });
    });

    if (!ST) { root.classList.remove('motion'); return; }

    // Sections below the hero: each block rises out of a blur and settles into focus.
    var reveal = $$('[data-in]:not([data-in="hero"]):not([data-in="hero-frame"])');
    gsap.set(reveal, { opacity: 0, y: 48, scale: .97, filter: 'blur(14px)' });
    ST.batch(reveal, {
      start: 'top 90%',
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.1, stagger: .1, ease: 'expo.out', clearProps: 'transform,opacity,filter' });
      }
    });

    // Job photos: each photo wipes open from the bottom, one after another.
    $$('.card').forEach(function (card) {
      var imgs = $$('.card__img', card);
      if (!imgs.length) return;
      gsap.set(imgs, { clipPath: 'inset(100% 0% 0% 0%)' });
      ST.create({ trigger: card, start: 'top 88%', once: true,
        onEnter: function () { gsap.to(imgs, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.inOut', stagger: .15, delay: .15, clearProps: 'clipPath' }); } });
    });

    // A thin gold bar along the top shows how far down the page you are.
    var bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none',
      scrollTrigger: { trigger: document.documentElement, start: 'top top', end: 'bottom bottom', scrub: .3 } });

    // What we do: cards rise in turn; inside each, the photo wipes open, the title lifts, the arrow spins in.
    var wwd = $$('[data-wwd]');
    if (wwd.length) {
      wwd.forEach(function (item) {
        gsap.set(item, { opacity: 0, y: 40 });
        gsap.set($('.wwd-card__media', item), { clipPath: 'inset(0% 100% 0% 0% round 0px)' });
        gsap.set($('.wwd-card__title', item), { yPercent: 40, opacity: 0 });
        gsap.set($('.wwd-card__go', item), { scale: 0, rotate: -120 });
      });
      ST.batch(wwd, {
        start: 'top 86%',
        once: true,
        onEnter: function (batch) {
          batch.forEach(function (item, i) {
            var d = i * .14;
            gsap.timeline({ delay: d, defaults: { ease: 'expo.out' } })
              .to(item, { opacity: 1, y: 0, duration: .9, clearProps: 'transform' }, 0)
              .to($('.wwd-card__media', item), { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.1, ease: 'expo.inOut', clearProps: 'clipPath' }, .05)
              .to($('.wwd-card__title', item), { yPercent: 0, opacity: 1, duration: .9, clearProps: 'transform' }, .3)
              .to($('.wwd-card__go', item), { scale: 1, rotate: 0, duration: .8, ease: 'back.out(1.8)', clearProps: 'transform' }, .5);
          });
        }
      });
    }

    // Kinetic rows: drift in opposite directions as the section passes, with a little extra speed when scrolling fast.
    $$('[data-kin]').forEach(function (row) {
      var dir = Number(row.getAttribute('data-kin'));
      gsap.fromTo(row, { xPercent: dir < 0 ? 0 : -18 }, { xPercent: dir < 0 ? -18 : 0, ease: 'none',
        scrollTrigger: { trigger: '.kin', start: 'top bottom', end: 'bottom top', scrub: .8 } });
    });
    var kinMarks = $$('.kin__mark');
    if (kinMarks.length) {
      gsap.to(kinMarks, { rotate: 360, ease: 'none',
        scrollTrigger: { trigger: '.kin', start: 'top bottom', end: 'bottom top', scrub: 1 } });
    }

    // Section headings: words rise out of a mask, one after another.
    $$('main h2:not(.visually-hidden)').forEach(function (h) {
      if (h.closest('.hero')) return;
      splitWords(h);
      var words = $$('.w__in', h);
      gsap.set(words, { yPercent: 110, rotate: 6, transformOrigin: '0% 100%' });
      ST.create({ trigger: h, start: 'top 88%', once: true,
        onEnter: function () { gsap.to(words, { yPercent: 0, rotate: 0, duration: 1, ease: 'expo.out', stagger: .07, clearProps: 'transform' }); } });
    });

    // Photo strip: the photos fan in from below, slightly rotated.
    var stripItems = $$('.marquee__group:not([aria-hidden]) li');
    if (stripItems.length) {
      gsap.set(stripItems, { y: 60, rotate: function (i) { return i % 2 ? 4 : -4; }, opacity: 0 });
      ST.create({ trigger: '.strip', start: 'top 80%', once: true,
        onEnter: function () { gsap.to(stripItems, { y: 0, rotate: 0, opacity: 1, duration: 1, ease: 'back.out(1.4)', stagger: .07, clearProps: 'transform,opacity' }); } });
    }

    // Call buttons: a light sweep keeps passing over each button while it is on screen,
    // and stops when it scrolls away so off-screen buttons cost nothing.
    $$('.btn--call').forEach(function (b) {
      if (b.closest('.menu-sheet')) return;
      b.classList.add('has-sheen');
      var sweep = gsap.fromTo(b, { '--sheen': '-60%' }, { '--sheen': '160%', duration: .9, ease: 'power2.inOut', repeat: -1, repeatDelay: 1.6, paused: true });
      ST.create({ trigger: b, start: 'top bottom', end: 'bottom top',
        onToggle: function (self) { if (self.isActive) sweep.play(); else sweep.pause(0); } });
    });

    // How it works: the rail fills as you read, each step lights up.
    var steps = $('.steps-wrap');
    if (steps) {
      var fill = $('.steps__fill', steps);
      gsap.fromTo(fill, { scaleY: 0 }, { scaleY: 1, ease: 'none',
        scrollTrigger: { trigger: steps, start: 'top 70%', end: 'bottom 65%', scrub: .6 } });
      $$('.steps li', steps).forEach(function (li) {
        ST.create({ trigger: li, start: 'top 68%', onEnter: function () { li.classList.add('is-reached'); }, onLeaveBack: function () { li.classList.remove('is-reached'); } });
      });
    }

    root.classList.remove('motion');
    // Web fonts swap in after first layout and change heading heights: re-measure then,
    // and again once images have loaded.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
    window.addEventListener('load', function () { ST.refresh(); });

    // If the visitor turns on reduced motion while the page is open, stop everything and
    // show the final state at once (the same result as loading with it already on).
    reduceMotion.addEventListener('change', function (e) {
      if (!e.matches) return;
      ST.getAll().forEach(function (t) { t.kill(); });
      var moved = $$('[data-in], [data-wwd], [data-wwd] *, .w__in, .marquee__group li, [data-kin], .kin__mark, .steps__fill, .btn--call, .ba, .nav-shell, .site-header .wordmark__logo, .site-header .insta-btn, .card__img');
      gsap.killTweensOf(moved);
      gsap.set(moved, { clearProps: 'transform,opacity,filter,clipPath,--sheen' });
      $$('.steps li').forEach(function (li) { li.classList.add('is-reached'); });
      var bar2 = $('.scroll-progress'); if (bar2) bar2.hidden = true;
    });
  }

  /* ---------- Quote and booking form (quote.html) ----------
     Validates in the page, then posts to FormSubmit's AJAX endpoint, which emails the business.
     Without JS the form posts normally and FormSubmit redirects back with ?sent=1.
     If sending fails, the visitor gets a ready-made text message instead, so nothing is lost. */
  function initQuoteForm() {
    var form = $('#quote-form');
    if (!form) return;
    var status = $('.form-status', form);
    var btn = $('button[type="submit"]', form);
    var label = $('.btn__label', btn);
    var date = $('#date', form);
    var bookNote = $('[data-show-when="booking"]', form);
    var dateOpt = $('[data-opt-when="quote"]', form);

    // No past dates.
    var t = new Date();
    if (date) date.min = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);

    function isBooking() { var r = $('input[name="Request"]:checked', form); return r && r.value === 'Booking'; }
    function syncType() {
      var b = isBooking();
      if (bookNote) bookNote.hidden = !b;
      if (dateOpt) dateOpt.hidden = b;
      if (date) date.required = b;
    }
    $$('input[name="Request"]', form).forEach(function (r) { r.addEventListener('change', syncType); });
    syncType();

    if (/[?&]sent=1/.test(location.search)) showStatus('ok', 'Thanks, your request has been sent. We\'ll call or text you back soon.');

    function showStatus(kind, html) {
      status.className = 'form-status form-status--' + kind;
      status.innerHTML = html;
      status.focus();
    }
    function setError(input, errId, bad) {
      var err = document.getElementById(errId);
      if (input) { if (bad) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
      if (err) err.hidden = !bad;
      return bad;
    }
    function validate() {
      var first = null;
      function check(input, errId, bad) { if (setError(input, errId, bad) && !first) first = input; }
      var svcs = $$('input[name="Services"]:checked', form);
      check($('input[name="Services"]', form), 'svc-error', svcs.length === 0);
      var suburb = $('#suburb', form), name = $('#name', form), phone = $('#phone', form), email = $('#email', form);
      check(suburb, 'suburb-error', !suburb.value.trim());
      check(date, 'date-error', isBooking() && !date.value);
      check(name, 'name-error', !name.value.trim());
      check(phone, 'phone-error', phone.value.replace(/[^0-9]/g, '').length < 8);
      check(email, 'email-error', !!email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()));
      return first;
    }
    // Once a field has been flagged, clear the flag as soon as it is fixed.
    form.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid') === 'true' || e.target.name === 'Services') validate();
    });
    form.addEventListener('change', function (e) { if (e.target.name === 'Services') validate(); });

    function smsBody() {
      var d = new FormData(form);
      var lines = [d.get('Request') === 'Booking' ? 'Booking request' : 'Quote request'];
      lines.push('Services: ' + d.getAll('Services').join(', '));
      ['Details', 'Suburb', 'Preferred date', 'Preferred time', 'Name'].forEach(function (k) {
        var v = (d.get(k) || '').toString().trim();
        if (v) lines.push(k + ': ' + v);
      });
      return lines.join('\n');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = validate();
      if (bad) {
        showStatus('err', 'Please check the highlighted fields.');
        bad.focus();
        return;
      }
      if ($('input[name="_honey"]', form).value) return;
      btn.disabled = true;
      label.textContent = 'Sending…';
      var data = new FormData(form);
      data.set('Services', data.getAll('Services').join(', '));
      fetch(form.getAttribute('data-endpoint'), { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (!res.ok || String(res.j.success) !== 'true') throw new Error(res.j && res.j.message);
          form.reset();
          syncType();
          showStatus('ok', 'Thanks, your request has been sent. We\'ll call or text you back soon.');
        })
        .catch(function () {
          var href = 'sms:+61405084108?&body=' + encodeURIComponent(smsBody());
          showStatus('err', 'Sorry, that didn\'t send. <a href="' + href + '">Send it as a text instead</a> or call <a href="tel:+61405084108">0405 084 108</a>.');
        })
        .then(function () { btn.disabled = false; label.textContent = 'Send request'; });
    });
  }

  function init() {
    initHeader();
    initNavPill();
    initMenu();
    initSliders();
    initMarquee();
    initHeroVideo();
    initSegmented();
    initJumpbar();
    initFilter();
    initLightbox();
    initSmoothScroll();
    initCopy();
    initQuoteForm();
    initMotion();
    initMagnetic();
    initTilt();
  }

  // Loaded in <head> so .js/.motion are set before first paint. GSAP files
  // are deferred and run before DOMContentLoaded, so they are ready here.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
