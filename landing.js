/* Issam Matoussi · portfolio landing
   One requestAnimationFrame loop runs the page. Lenis smooths the wheel, then every pinned
   section reads its own scroll progress and writes styles straight to its elements.
   No scroll state goes through any framework. Read engine, then the four sections in order. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var range = function (v, a, b) { return clamp((v - a) / (b - a)); };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var outCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobileMQ = matchMedia('(max-width: 767px)');

  /* ------------------------------------------------------------------ engine */

  var subscribers = [];
  var lenis = null;
  var onFrame = function (fn) { subscribers.push(fn); };

  function start() {
    if (!reduced && window.Lenis) {
      lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
    }
    var loop = function (t) {
      if (lenis) lenis.raf(t);
      for (var i = 0; i < subscribers.length; i++) subscribers[i](t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** Progress through a tall section whose child is sticky: 0 at the top, 1 when it unpins. */
  function drive(section, render) {
    var last = -1, lastW = -1;
    onFrame(function () {
      var rect = section.getBoundingClientRect();
      var vh = window.innerHeight, vw = window.innerWidth;
      if (rect.bottom < -vh * 0.2 || rect.top > vh * 1.2) return;
      var p = clamp(-rect.top / Math.max(1, rect.height - vh));
      if (Math.abs(p - last) < 0.00005 && vw === lastW) return;
      last = p; lastW = vw;
      render(p, vh, vw);
    });
  }

  function scrollTo(target) {
    var el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(y, { duration: 1.6 });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------------------------ data from the library (read live) */

  var D = window.SITE_DATA || null;
  function fillFromLibrary() {
    var nApps = $$('.reel__card').length;
    var nCourses = 3, nBooklets = 3;
    if (!D) return { courses: nCourses, booklets: nBooklets, apps: nApps };
    try {
      var courses = D.courses || [];
      var booklets = (D.materials || []).filter(function (m) { return m.cat === 'booklets'; });
      nCourses = courses.length || nCourses;
      nBooklets = booklets.length || nBooklets;
      var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var cl = $('#course-list');
      if (cl && courses.length) {
        cl.innerHTML = courses.map(function (c) { return '<li>' + esc(c.name) + ' <span>' + esc(c.level) + '</span></li>'; }).join('');
      }
      var bl = $('#booklet-list');
      if (bl && booklets.length) {
        var latest = booklets.slice().sort(function (a, b) { return (b.added || 0) - (a.added || 0); }).slice(0, 4);
        bl.innerHTML = latest.map(function (m) {
          return '<li><a href="library/' + encodeURI(m.file) + '">' + esc(m.title) + '</a><span>' + esc(m.date || '') + '</span></li>';
        }).join('');
      }
    } catch (e) { /* the fallback list in the HTML stays */ }
    return { courses: nCourses, booklets: nBooklets, apps: nApps };
  }

  /* ------------------------------------------------------------------ 1 · the arch */

  // 0.04–0.28  the two doors slide apart into the wall
  // 0.00–0.70  the moon climbs out of the sea
  // 0.20–0.62  the camera pushes through the arch; the wall leaves the screen
  // 0.46–0.72  the name resolves: tracking closes, blur clears
  // 0.60–0.80  the one-line description arrives
  var HERO = { doors: [0.04, 0.28], moon: [0, 0.7], push: [0.2, 0.62], title: [0.46, 0.72], sub: [0.6, 0.8] };

  function heroStars(svg) {
    var s = 7, out = '';
    var rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (var i = 0; i < 90; i++) {
      var r = (0.5 + rnd() * 1.1).toFixed(2);
      out += '<circle cx="' + (rnd() * 1000).toFixed(1) + '" cy="' + (rnd() * 600).toFixed(1) + '" r="' + r + '" opacity="' + (0.25 + rnd() * 0.6).toFixed(2) + '"/>';
    }
    svg.innerHTML = out;
  }

  function initHero() {
    var hero = $('#top');
    if (!hero) return;
    heroStars($('.stars', hero));
    var portal = $('.portal', hero), doorL = $('.door--l', hero), doorR = $('.door--r', hero);
    var moon = $('.moon', hero), glint = $('.glint', hero);
    var lead = $('.hero__lead', hero), copy = $('.hero__copy', hero);
    var h1 = $('h1', copy), sub = $('.hero__sub', copy), eyebrow = $('.eyebrow', copy);
    var blurOn = true;

    drive(hero, function (p, vh) {
      var open = smooth(range(p, HERO.doors[0], HERO.doors[1]));
      doorL.setAttribute('transform', 'translate(' + (-open * 215).toFixed(1) + ' 0)');
      doorR.setAttribute('transform', 'translate(' + (open * 215).toFixed(1) + ' 0)');

      var push = smooth(range(p, HERO.push[0], HERO.push[1]));
      portal.style.transform = 'scale(' + (1 + push * 9).toFixed(3) + ')';
      portal.style.visibility = push >= 1 ? 'hidden' : 'visible';

      var rise = outCubic(range(p, HERO.moon[0], HERO.moon[1]));
      var y = lerp(vh * 0.7, vh * 0.25, rise);
      moon.style.transform = 'translate3d(-50%,' + y.toFixed(1) + 'px,0) translateY(-50%)';
      glint.style.opacity = String((range(rise, 0.35, 1) * 0.7).toFixed(3));

      lead.style.opacity = String(1 - range(p, 0.02, 0.12));

      var t = outCubic(range(p, HERO.title[0], HERO.title[1]));
      h1.style.opacity = String(t);
      h1.style.letterSpacing = lerp(0.28, -0.02, t).toFixed(3) + 'em';
      h1.style.transform = 'translate3d(0,' + lerp(28, 0, t).toFixed(1) + 'px,0)';
      if (t < 1) { h1.style.filter = 'blur(' + lerp(10, 0, t).toFixed(1) + 'px)'; blurOn = true; }
      else if (blurOn) { h1.style.filter = ''; blurOn = false; }
      eyebrow.style.opacity = String(outCubic(range(p, HERO.title[0] - 0.04, HERO.title[1] - 0.1)));
      var s = outCubic(range(p, HERO.sub[0], HERO.sub[1]));
      sub.style.opacity = String(s * 0.86);
      sub.style.transform = 'translate3d(0,' + lerp(16, 0, s).toFixed(1) + 'px,0)';
    });
  }

  /* ------------------------------------------------------------------ 3 · the route */

  // 0.06–0.92  three legs draw one after another; four nodes light as the line reaches them
  // counters follow the node they belong to: courses and booklets at Teach, apps at Build
  var ROUTE = { window: [0.06, 0.92] };

  function initRoute(counts) {
    var stage = $('#route');
    if (!stage) return;
    var svgs = { wide: $('.route__svg--wide', stage), tall: $('.route__svg--tall', stage) };
    var parts = {};
    Object.keys(svgs).forEach(function (k) {
      var s = svgs[k];
      parts[k] = { legs: $$('.legs path', s), nodes: $$('.node', s), rider: $('.rider', s) };
    });
    var steps = $$('#route-list li').map(function (li) { return { title: $('h3', li).textContent, body: $('p', li).textContent }; });
    var caption = $('.route__step', stage), no = $('.step-no', stage), title = $('.step-title', stage), body = $('.step-body', stage);
    var nC = $('#n-courses'), nB = $('#n-booklets'), nA = $('#n-apps');
    var current = -1, lit = -1, view = '';

    drive(stage, function (p) {
      var k = mobileMQ.matches ? 'tall' : 'wide';
      var P = parts[k];
      if (k !== view) { view = k; lit = -1; }
      var u = range(p, ROUTE.window[0], ROUTE.window[1]) * P.legs.length; // 0 → 3
      var activeLeg = clamp(Math.floor(u), 0, P.legs.length - 1);

      for (var i = 0; i < P.legs.length; i++) {
        var kk = outCubic(clamp(u - i));
        P.legs[i].style.strokeDashoffset = String((1 - kk).toFixed(4));
        if (i === activeLeg) {
          var len = P.legs[i].getTotalLength();
          var pt = P.legs[i].getPointAtLength(len * kk);
          P.rider.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
        }
      }

      // nodes light up once the line has reached them
      var reached = -1;
      for (var n = 0; n < P.nodes.length; n++) if (u >= n - 0.03) reached = n;
      if (reached !== lit) {
        lit = reached;
        P.nodes.forEach(function (node, idx) { node.classList.toggle('on', idx <= reached); });
      }

      nC.textContent = Math.round(outCubic(range(u, 1.3, 2)) * counts.courses);
      nB.textContent = Math.round(outCubic(range(u, 1.3, 2)) * counts.booklets);
      nA.textContent = Math.round(outCubic(range(u, 2.2, 3)) * counts.apps);

      var step = clamp(reached, 0, steps.length - 1);
      if (step !== current) {
        current = step;
        no.textContent = String(step + 1).padStart(2, '0') + ' / ' + String(steps.length).padStart(2, '0');
        title.textContent = steps[step].title;
        body.textContent = steps[step].body;
        caption.classList.remove('swap'); void caption.offsetWidth; caption.classList.add('swap');
      }
    });
  }

  /* ------------------------------------------------------------------ 4 · the reel */

  function initReel() {
    var stage = $('#work');
    if (!stage) return;
    var track = $('.reel__track', stage);
    var cards = $$('.reel__card', stage);
    var frames = cards.map(function (c) { return $('.reel__frame', c); });
    var bar = $('.bar > span', stage), now = $('.now', stage), total = $('.total', stage);
    total.textContent = String(cards.length).padStart(2, '0');

    drive(stage, function (p, vh, vw) {
      var focus = vw < 768 ? 0.5 : 0.62;
      var k = range(p, 0.04, 0.96);
      var travel = Math.max(0, track.offsetLeft + track.scrollWidth - vw * 0.94);
      track.style.transform = 'translate3d(' + (-k * travel).toFixed(1) + 'px,0,0)';

      var rects = cards.map(function (c) { return c.getBoundingClientRect(); }); // read everything, then write
      var nearest = 0, best = Infinity;
      for (var i = 0; i < cards.length; i++) {
        var off = (rects[i].left + rects[i].width / 2 - vw * focus) / vw;
        var a = clamp(Math.abs(off) * 1.6);
        cards[i].style.opacity = String((1 - a * 0.55).toFixed(3));
        cards[i].style.transform = 'scale(' + (1 - a * 0.07).toFixed(3) + ')';
        if (!reduced) frames[i].style.setProperty('--drift', (off * -60).toFixed(1) + 'px');
        if (Math.abs(off) < best) { best = Math.abs(off); nearest = i; }
      }
      bar.style.transform = 'scaleX(' + k.toFixed(4) + ')';
      now.textContent = String(nearest + 1).padStart(2, '0');
    });
  }

  /* ------------------------------------------------------------------ type + reveals */

  function fitText(el) {
    var parent = el.parentElement, PROBE = 100;
    var fit = function () {
      el.style.fontSize = PROBE + 'px';
      var cs = getComputedStyle(parent);
      var available = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var natural = el.offsetWidth;
      if (natural > 0) el.style.fontSize = (PROBE * available / natural) + 'px';
    };
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(parent);
  }

  function reveals() {
    var targets = $$('[data-reveal]');
    var showAll = function () { targets.forEach(function (t) { t.classList.add('is-in'); }); };
    if (reduced || !('IntersectionObserver' in window)) return showAll();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    targets.forEach(function (t) { io.observe(t); });
    setTimeout(function () { // if anything stalls, never leave a blank page
      targets.forEach(function (t) { if (t.getBoundingClientRect().top < window.innerHeight) t.classList.add('is-in'); }); }, 2000);
  }

  /* ------------------------------------------------------------------ boot */

  function nav() {
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        var id = a.getAttribute('href');
        if (id === '#top') { ev.preventDefault(); if (lenis) lenis.scrollTo(0, { duration: 1.6 }); else window.scrollTo({ top: 0 }); return; }
        var el = $(id);
        if (!el) return;
        ev.preventDefault();
        scrollTo(el);
        if (history.replaceState) history.replaceState(null, '', id);
      });
    });
  }

  function boot() {
    var counts = fillFromLibrary();
    start();
    initHero();
    initRoute(counts);
    initReel();
    reveals();
    nav();
    var wm = $('#wordmark');
    if (wm) fitText(wm);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
