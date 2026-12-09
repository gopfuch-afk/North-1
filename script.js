/* North Star Public Adjusting — homepage interactions */
(function () {
  'use strict';

  /* ---------- Always start at the first section ----------
     On reload the browser would restore the old scroll position (or jump to a #hash);
     the page should open on the hero instead. */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: 'instant' });
  window.addEventListener('pageshow', function () { window.scrollTo({ top: 0, behavior: 'instant' }); });

  var MOBILE = window.matchMedia('(max-width: 1023px)');

  /* ---------- Hero: scale the 1440×720 design stage ---------- */
  var hero = document.querySelector('.hero');
  var heroGlobe = document.getElementById('hero-globe');
  var heroPins = document.querySelector('.hero-pins');
  var REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Globe sits outside the scaled stage (so the canvas stays sharp and clicks map correctly).
  // Desktop: it covers x 640–1440 of the 1440×720 design (full bleed on the right), scaled with the stage.
  function layoutHero() {
    var vw = document.documentElement.clientWidth;
    if (MOBILE.matches) {
      hero.style.setProperty('--s', 1);
      heroGlobe.style.cssText = '';
      placeMobilePins();
      return;
    }
    heroPins.style.cssText = '';
    var s = Math.min(1, vw / 1440);
    var off = (vw - 1440 * s) / 2;
    hero.style.setProperty('--s', s);
    heroGlobe.style.left = (off + 640 * s) + 'px';
    heroGlobe.style.top = '0px';
    heroGlobe.style.width = (800 * s) + 'px';
    heroGlobe.style.height = (720 * s) + 'px';
  }

  /* Mobile: the state labels + photos sit over the map on block 1.
     Their desktop spots are measured from the map centre (stage x 1040, y 360) and scaled
     the same way the map is (its size follows the smaller side of the map box, 720 on desktop). */
  var pinEls = Array.prototype.slice.call(document.querySelectorAll('.hero-pins .pin'));
  pinEls.forEach(function (p) {
    p.style.setProperty('--mx', (parseFloat(p.style.left) - 1040) + 'px');
    p.style.setProperty('--my', (parseFloat(p.style.top) - 360) + 'px');
  });
  function placeMobilePins() {
    var g = heroGlobe.getBoundingClientRect(), h = hero.getBoundingClientRect();
    if (!g.width) return;
    heroPins.style.cssText = 'left:' + (g.left - h.left) + 'px;top:' + (g.top - h.top) + 'px;width:' + g.width + 'px;height:' + g.height + 'px;' +
      '--k:' + (Math.min(g.width, g.height) / 720).toFixed(4);
  }

  /* ---------- Scroll scene (desktop) ----------
     The hero stays pinned while you scroll through the scene:
     0 → A:      hero text slides out left, map pans left, case study slides in from the right
     A → A+H:    pause on the case study
     A+H → 2A+H: case study fades out, the 7.47x stat slides in from the right (map stays)
     then a short pause before the page carries on. */
  var scene = document.getElementById('scene');
  var A = 650, H = 250;
  var heroText = document.querySelector('.hero-text');
  var sceneCase = document.querySelector('.scene-case');
  var sceneStat = document.querySelector('.scene-stat');
  var ease = function (t) { t = Math.min(1, Math.max(0, t)); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  var headerH = function () { return document.querySelector('.site-header').offsetHeight; };

  function updateScene() {
    if (MOBILE.matches) {
      hero.style.setProperty('--t1', 0); hero.style.setProperty('--t2', 0);
      [heroText, sceneCase, sceneStat].forEach(function (el) { el.classList.remove('is-off'); });
      show(heroText, true);
      return;
    }
    var d = headerH() - scene.getBoundingClientRect().top;
    // the frames move over the whole step (no dead stretch at the end), so the motion keeps flowing until
    // the step stops; the scroll animation itself provides the soft start and the soft landing
    var lin = function (t) { return Math.min(1, Math.max(0, t)); };
    var t1 = lin(d / (A + H / 2)), t2 = lin((d - A - H / 2) / (A + H));
    hero.style.setProperty('--t1', t1.toFixed(4));
    hero.style.setProperty('--t2', t2.toFixed(4));
    heroText.classList.toggle('is-off', t1 > .5);
    // entrance animations: show when a frame is reached, reset when it is left (so it plays again)
    if (t1 < .3) show(heroText, true); else if (t1 > .8) show(heroText, false);
    show(heroPins, true);   // pins stay on all three frames
    // map colours: frame 1 = all 5 states blue; from frame 2 only the selected state is blue
    setMapMode(t1 < .5 ? 'all' : 'one');
    hero.style.setProperty('--pp', Math.sin(Math.PI * t1).toFixed(4));
    hero.style.setProperty('--pp2', Math.sin(Math.PI * t2).toFixed(4));   // small nudge of map + pins between frames 2 and 3
    if (t1 > .6 && t2 < .3) show(sceneCase, true); else if (t1 < .2 || t2 > .8) show(sceneCase, false);
    if (t2 > .6) show(sceneStat, true); else if (t2 < .2) show(sceneStat, false);
    sceneCase.classList.toggle('is-off', t1 < .5 || t2 > .5);
    sceneStat.classList.toggle('is-off', t2 < .5);
  }
  var mapMode = null;
  var BLUE = { idle: '#0366ff', idleHover: '#125fd8', idleTint: '#e8eefc', idleTintHover: '#d6e2fb' };
  var GREY = { idle: '#a1a1aa', idleHover: '#71717a', idleTint: '#e9e9ed', idleTintHover: '#dedee4' };
  function setMapMode(mode) {
    var g = window.heroGlobe;
    if (!g || !g.setOptions || mode === mapMode) return;
    mapMode = mode;
    g.setOptions(mode === 'all' ? BLUE : GREY);
    // arriving on the case study with nothing picked yet: highlight the state of the case shown
    if (mode === 'one' && !g.selected && window.currentCaseState) g.select(window.currentCaseState());
  }
  function sizeScene() {
    scene.style.height = MOBILE.matches ? '' : (hero.offsetHeight + 2 * A + 2 * H) + 'px';
    updateScene();
  }
  // step 1 = case study, step 2 = stat
  window.sceneGoTo = function (step) {
    if (MOBILE.matches) { (step === 2 ? sceneStat : sceneCase).scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    var s = step === 2 ? 2 : 1;
    // 7.47x is the first frame you meet coming up from below, so it is one smooth scroll with no jump
    if (s < 2 && fromBelow(s)) return;
    var P = scenePositions();
    if (Math.abs(window.scrollY - P[s]) > 1500) { glideTo(P[s]); return; }   // from far below: long soft glide
    animTarget = s;
    animateScroll(P[s], 1350, null, easeScene);
  };
  /* Coming back to the scene from further down the page (Our Results, logo):
     scroll smoothly up to block 4, then jump straight to the wanted frame, so the
     horizontal frames 3 → 2 → 1 are not played backwards on the way. The frame's
     own entrance animation then plays. Returns false when we are not below the scene. */
  /* A jump between the scene and block 4 is hidden behind a very short fade
     (fade to white ~140 ms, jump, fade back ~280 ms), so it never looks like a jerk. */
  var veil = document.createElement('div');
  veil.className = 'jump-veil';
  document.body.appendChild(veil);
  function softJump(top, done) {
    if (REDUCED_MOTION) { window.scrollTo({ top: top, behavior: 'instant' }); if (done) done(); return; }
    veil.style.top = headerH() + 'px';
    veil.classList.add('is-on');
    setTimeout(function () {
      window.scrollTo({ top: typeof top === 'function' ? top() : top, behavior: 'instant' });
      requestAnimationFrame(function () {
        veil.classList.remove('is-on');
        if (done) done();
      });
    }, 150);
  }
  function fromBelow(step) {
    if (MOBILE.matches) return false;
    var P = scenePositions(), y = window.scrollY;
    if (y <= P[3] + 8) return false;
    glideTo(P[3], function () {
      softJump(function () { return scenePositions()[step]; });
    });
    return true;
  }
  document.querySelectorAll('a[href="#results"]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); window.sceneGoTo(2); });   // Our Results → 7.47x frame
  });
  window.addEventListener('scroll', updateScene, { passive: true });
  // mobile: blocks animate in once when they scroll into view
  if ('IntersectionObserver' in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting && MOBILE.matches) { show(en.target, true); revealIO.unobserve(en.target); } });
    }, { threshold: .3 });
    [sceneCase, sceneStat, heroPins].forEach(function (el) { revealIO.observe(el); });
    // "Why us?" connectors draw in when the list scrolls into view (desktop and mobile)
    var reasons = document.querySelector('.reasons');
    if (reasons) new IntersectionObserver(function (en, io) {
      if (en[0].isIntersecting) { reasons.classList.add('is-shown'); io.disconnect(); }
    }, { threshold: .4 }).observe(reasons);
  }

  /* ---------- Step-by-step scrolling inside the scene (desktop) ----------
     While the scene is on screen, one wheel tick / swipe / arrow key = one step:
     hero → case study → 7.47x → rest of the page (and back up the same way). */
  var animating = false, animTarget = null, animToken = 0, quietUntil = 0;
  function scenePositions() {
    var p0 = window.scrollY + scene.getBoundingClientRect().top - headerH();
    // last step = the next section (block 4) right under the header; from there the page scrolls normally
    return [p0, p0 + A + H / 2, p0 + 2 * A + H * 1.5, p0 + scene.offsetHeight];
  }
  // scroll curve = CSS cubic-bezier(.3, .05, .15, 1): soft start (no jolt), long gentle glide into place
  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    return function (x) {
      var t = x;
      for (var i = 0; i < 8; i++) { var d = ((3 * ax * t + 2 * bx) * t + cx); if (Math.abs(d) < 1e-6) break; t -= (sx(t) - x) / d; }
      t = Math.min(1, Math.max(0, t));
      return ((ay * t + by) * t + cy) * t;
    };
  }
  var easeOut = bezier(.3, .05, .15, 1);
  // between frames 1 → 2 → 3: a gentle start and a long, soft landing
  var easeScene = bezier(.45, .05, .2, 1);
  function sceneDuration() { return 1350; }   // same soft pace for every step, 3 ↔ 4 included
  // long trips (links, logo): quick start, then a long soft braking at the end — the same going up and down
  var easeGlide = bezier(.25, .6, .15, 1);
  function animateScroll(to, ms, done, curve) {
    var from = window.scrollY, start = performance.now(), token = ++animToken;
    curve = curve || easeOut;
    animating = true;
    function frame(now) {
      if (token !== animToken) return;                     // a newer step took over
      var k = Math.min(1, (now - start) / ms);
      // 'instant': the page has scroll-behavior:smooth in CSS, which would otherwise smooth every frame again and lag behind
      window.scrollTo({ top: from + (to - from) * curve(k), behavior: 'instant' });
      if (k < 1) requestAnimationFrame(frame);
      else { animating = false; animTarget = null; if (done) done(); }
    }
    requestAnimationFrame(frame);
  }
  // smooth scroll used for every link / logo trip, so braking feels the same everywhere.
  // Turning the wheel or touching the screen during it stops it (the user takes over).
  function glideTo(to, done) {
    to = Math.max(0, Math.min(to, document.documentElement.scrollHeight - window.innerHeight));
    var dist = Math.abs(window.scrollY - to);
    if (dist < 2) { if (done) done(); return; }
    var token;
    function stop() { if (animToken === token) { animToken++; animating = false; animTarget = null; } off(); }
    function off() { window.removeEventListener('wheel', stop, true); window.removeEventListener('touchstart', stop, true); }
    animateScroll(to, Math.min(1900, Math.max(700, 700 + dist * 0.13)), function () { off(); if (done) done(); }, easeGlide);
    token = animToken;
    window.addEventListener('wheel', stop, { capture: true, passive: true });
    window.addEventListener('touchstart', stop, { capture: true, passive: true });
  }
  function inScene() {
    if (MOBILE.matches || document.body.classList.contains('menu-open')) return false;
    var P = scenePositions(), y = window.scrollY;
    return y > P[0] - 8 && y < P[3] + 8;
  }
  // which step we are on (or heading to), seen from the direction of travel
  function stepIndex(dir) {
    if (animating && animTarget !== null) return animTarget;
    var P = scenePositions(), y = window.scrollY, tol = 8, i;
    for (i = 0; i < 4; i++) if (Math.abs(y - P[i]) <= tol) return i;
    if (dir > 0) { for (i = 3; i >= 0; i--) if (P[i] < y) return i; return -1; }
    for (i = 0; i < 4; i++) if (P[i] > y) return i; return 4;
  }
  // returns true if the scene handled the step
  function step(dir) {
    if (!inScene()) return false;
    var next = stepIndex(dir) + dir;
    if (next < 0 || next > 3) return animating;            // leaving the scene: let the page scroll
    var cur = stepIndex(dir);
    animTarget = next;
    animateScroll(scenePositions()[next], sceneDuration(cur, next), null, easeScene);
    return true;
  }
  // Mouse wheel: every notch = one step, right away (fast clicks chain steps).
  // Trackpad: a light swipe = one step; its momentum is ignored until the scrolling pauses.
  var wheelSum = 0;
  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || Math.abs(e.deltaY) < 1) return;      // pinch-zoom on the map / tiny jitter
    if (!inScene()) { wheelSum = 0; return; }
    var px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    var notch = e.deltaMode !== 0 || (Math.abs(px) >= 50 && Number.isInteger(px));
    var dir = px > 0 ? 1 : -1, now = performance.now();
    if (notch) {
      if (step(dir)) e.preventDefault();
      return;
    }
    // trackpad
    if (now < quietUntil) { quietUntil = now + 160; e.preventDefault(); return; }
    if (wheelSum && Math.sign(wheelSum) !== dir) wheelSum = 0;
    wheelSum += px;
    if (Math.abs(wheelSum) < 25) { e.preventDefault(); return; }
    wheelSum = 0;
    if (step(dir)) { e.preventDefault(); quietUntil = now + 160; }
  }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    var down = ['ArrowDown', 'PageDown', ' '].indexOf(e.key) > -1 && !e.shiftKey;
    var up = ['ArrowUp', 'PageUp'].indexOf(e.key) > -1 || (e.key === ' ' && e.shiftKey);
    if ((down || up) && step(down ? 1 : -1)) e.preventDefault();
  });
  var touchY = null;
  window.addEventListener('touchstart', function (e) { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (touchY === null) return;
    var dy = touchY - e.touches[0].clientY;
    if (Math.abs(dy) > 40) { if (step(dy > 0 ? 1 : -1)) e.preventDefault(); touchY = null; }
  }, { passive: false });
  window.addEventListener('touchend', function () { touchY = null; }, { passive: true });

  /* ---------- Links from the scene to sections further down (Begin Review, Free claim review, …) ----------
     Clicking one while the scene is on screen: jump straight to block 4 (no trip through
     the case study and 7.47x), then scroll smoothly on to the target as before. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || MOBILE.matches) return;
    var id = a.getAttribute('href').slice(1);
    var target = id && document.getElementById(id);
    var next = scene.nextElementSibling;
    if (!target || target === scene || scene.contains(target)) return;            // targets inside the scene: handled elsewhere
    if (!(next.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) && target !== next) return;
    var P = scenePositions();
    e.preventDefault();
    animToken++; animating = false; animTarget = null;
    function onward() { glideTo(window.scrollY + target.getBoundingClientRect().top - headerH()); }   // glide on to the target
    if (window.scrollY < P[3] - 8) softJump(P[3], onward);                                // in the scene: 1 → 4 in one go
    else onward();
  });

  /* ---------- Mouse parallax on the hero map (desktop, mouse only) ----------
     The mouse position over the window (-1…1 from the centre) is eased into --px / --py on the hero;
     CSS moves the map a little and each pin more, by its depth --d. */
  var FINE = window.matchMedia('(hover: hover) and (pointer: fine)');
  var par = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  function parTick() {
    par.x += (par.tx - par.x) * 0.06;
    par.y += (par.ty - par.y) * 0.06;
    if (Math.abs(par.tx - par.x) < 0.0005 && Math.abs(par.ty - par.y) < 0.0005) { par.x = par.tx; par.y = par.ty; par.raf = 0; }
    else par.raf = requestAnimationFrame(parTick);
    hero.style.setProperty('--px', par.x.toFixed(4));
    hero.style.setProperty('--py', par.y.toFixed(4));
  }
  function parTarget(x, y) {
    par.tx = x; par.ty = y;
    if (!par.raf) par.raf = requestAnimationFrame(parTick);
  }
  if (!REDUCED_MOTION) {
    window.addEventListener('mousemove', function (e) {
      if (MOBILE.matches || !FINE.matches) return;
      var r = hero.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;          // hero not on screen
      parTarget((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { parTarget(0, 0); });
    MOBILE.addEventListener('change', function () { parTarget(0, 0); });
  }

  /* ---------- Damage videos on the map ----------
     Short black-and-white loops (they play forward, then backwards). They only play while the
     hero is on screen, and stay on their first frame for people who turn motion off. */
  var dmgVideos = Array.prototype.slice.call(document.querySelectorAll('.dmg video'));
  function playVideos(on) {
    dmgVideos.forEach(function (v) {
      if (on && !REDUCED_MOTION) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
    });
  }
  if (REDUCED_MOTION) playVideos(false);
  // if the browser held autoplay back, start them as soon as they can play, or on the first tap / scroll / key
  var heroOnScreen = true;
  dmgVideos.forEach(function (v) {
    v.muted = true; v.defaultMuted = true;
    v.addEventListener('canplay', function () { if (heroOnScreen && v.paused && !REDUCED_MOTION) playVideos(true); });
  });
  ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function kick() {
      if (heroOnScreen) playVideos(true);
      window.removeEventListener(ev, kick);
    }, { passive: true });
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { heroOnScreen = en[0].isIntersecting; playVideos(heroOnScreen); }, { threshold: 0 }).observe(hero);
  }

  /* ---------- Logo: back to the first section ---------- */
  document.querySelector('.logo').addEventListener('click', function (e) {
    e.preventDefault();
    if (typeof setMenu === 'function') setMenu(false);
    if (!fromBelow(0)) glideTo(0);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');

  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.hidden = !open;
    document.body.classList.toggle('menu-open', open);
  }
  toggle.addEventListener('click', function () {
    setMenu(toggle.getAttribute('aria-expanded') !== 'true');
  });
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) setMenu(false);
  });
  MOBILE.addEventListener('change', function () { if (!MOBILE.matches) setMenu(false); layoutHero(); sizeScene(); });

  /* ---------- Floating phone: hide while the contact form is on screen ---------- */
  var floating = document.querySelector('.phone-pill--floating');
  var contact = document.getElementById('contact');
  if ('IntersectionObserver' in window && floating && contact) {
    new IntersectionObserver(function (entries) {
      floating.classList.toggle('is-hidden', entries[0].isIntersecting);
    }, { threshold: 0.35 }).observe(contact);
  }

  /* ---------- Entrance animations + number counters (blocks 1–3) ---------- */
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STEPS = 12;
  // counts a number up (from just below it) keeping its prefix/suffix and format: "$243,798", "+647%", "7.47"
  function countUp(el, ms) {
    var final = el.textContent;
    var m = final.match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
    if (!m || REDUCED) return;
    var pre = m[1], body = m[2], post = m[3];
    var commas = body.indexOf(',') > -1, dec = (body.split('.')[1] || '').length;
    var target = parseFloat(body.replace(/,/g, '')), start = performance.now(), token = (el._ct = (el._ct || 0) + 1);
    function fmt(v) {
      var s = v.toFixed(dec);
      if (commas) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = p.join('.'); }
      return pre + s + post;
    }
    // start close to the real value: STEPS smallest units below it ($243,798 → $243,786, 7.47 → 7.35)
    var unit = Math.pow(10, -dec), from = Math.max(0, target - STEPS * unit);
    function frame(now) {
      if (el._ct !== token) return;
      var k = Math.min(1, (now - start) / ms);
      var v = from + (target - from) * (1 - Math.pow(1 - k, 2));
      el.textContent = k < 1 ? fmt(Math.round(v / unit) * unit) : final;
      if (k < 1) requestAnimationFrame(frame);
    }
    el.textContent = fmt(from);
    requestAnimationFrame(frame);
  }
  function show(block, on) {
    if (!block || block.classList.contains('is-shown') === on) return;
    block.classList.toggle('is-shown', on);
    if (on) block.querySelectorAll('[data-count]').forEach(function (el) { countUp(el, 1100); });
  }
  // replay the animation (e.g. when the case study switches to another state)
  function replay(block) {
    if (!block || !block.classList.contains('is-shown')) return;
    block.classList.remove('is-shown'); void block.offsetWidth; show(block, true);
  }

  /* ---------- Entrance animations (block 4 and below, desktop and mobile) ----------
     Each listed element fades and slides up once, when it scrolls into view.
     Elements that come into view together appear one after another (80 ms apart). */
  var REVEAL = [
    '.insurers .section-head > *', '.logos li',
    '.process > h2', '.benefit', '.process > .btn',
    '.know-title', '.insight', '.know .cta-bar',
    '.why-content > h2', '.reasons li', '.why-content > .btn', '.why-image',
    '.damage-head > *', '.damage .tabs', '.damage-list', '.cta-bar--damage',
    '.ceo .quote', '.ceo-content > h2', '.ceo-msg p', '.signature', '.ceo-image',
    '.faq > h2', '.faq-list details',
    '.contact-title', '.claim-form',
    '.footer-brand', '.footer-links .col', '.footer-legal'
  ].join(',');
  var revealEls = document.querySelectorAll(REVEAL);
  if (!REDUCED && 'IntersectionObserver' in window) {
    revealEls.forEach(function (el) { el.classList.add('reveal'); });
    document.querySelectorAll('.why-image, .ceo-image').forEach(function (el) { el.classList.add('reveal--img'); });
    var blockIO = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.transitionDelay = (k++ * 80) + 'ms';
        el.classList.add('is-in');
        el.querySelectorAll('[data-count]').forEach(function (c) { countUp(c, 1100); });
        blockIO.unobserve(el);
        // once it has arrived, remove the classes so the element's own hover transitions work as before
        setTimeout(function () { el.style.transitionDelay = ''; el.classList.remove('reveal', 'reveal--img', 'is-in'); }, 1600 + k * 80);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
    revealEls.forEach(function (el) { blockIO.observe(el); });
  }

  /* ---------- Case studies by state ----------
     One case per state on the map. Clicking a state on the map, a dot or the arrows
     switches the case and highlights the state.
     sample: true → placeholder figures, shown with a "Sample figures" note.
     Replace them with real cases and remove the flag before going live. */
  var cases = [
    { state: 'Florida', title: 'Wind & Hail', location: 'South Florida', increase: '+647%',
      offered: '$32,637', offeredStars: 3, recovered: '$243,798', recoveredStars: 8,
      description: "Hidden structural and roof damage entirely missed in the insurer's initial assessment." },
    { state: 'Georgia', title: 'Water Damage', location: 'Atlanta Metro', increase: '+454%',
      offered: '$12,900', offeredStars: 3, recovered: '$71,480', recoveredStars: 8, sample: true,
      description: 'A slow pipe leak behind the walls was written off as wear and tear until we documented the mold and subfloor damage.' },
    { state: 'Tennessee', title: 'Tornado', location: 'Nashville Area', increase: '+423%',
      offered: '$18,400', offeredStars: 3, recovered: '$96,250', recoveredStars: 8, sample: true,
      description: 'The first estimate covered the roof only; we added the siding, windows, fencing and contents the insurer left out.' },
    { state: 'New Jersey', title: 'Fire & Smoke', location: 'Bergen County', increase: '+355%',
      offered: '$41,200', offeredStars: 3, recovered: '$187,600', recoveredStars: 8, sample: true,
      description: 'Smoke damage throughout the home was missing from the original claim, along with additional living expenses.' },
    { state: 'Delaware', title: 'Roof & Wind', location: 'Wilmington', increase: '+393%',
      offered: '$9,800', offeredStars: 3, recovered: '$48,300', recoveredStars: 8, sample: true,
      description: 'A patch repair offer became a full roof replacement once we proved the matching shingles were discontinued.' }
  ];
  var slide = document.querySelector('.case-slide');
  var note = document.querySelector('.case-note');
  var dotsWrap = document.querySelector('.dots');
  var arrowBtns = document.querySelectorAll('.arrows .icon-btn');
  var current = 0;

  function stars(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<svg aria-hidden="true" style="--k:' + i + '"><use href="#i-star"/></svg>';
    return out;
  }
  // fromMap: true when the map triggered it (then don't re-select on the map)
  function renderCase(i, animate, fromMap) {
    current = (i + cases.length) % cases.length;
    var c = cases[current];
    function fill() {
      slide.querySelectorAll('[data-field]').forEach(function (el) {
        var key = el.getAttribute('data-field');
        if (/Stars$/.test(key)) { el.innerHTML = stars(c[key]); el.setAttribute('aria-label', c[key] + ' stars'); }
        else el.textContent = c[key];
      });
      note.hidden = !c.sample;
      slide.classList.remove('is-fading');
      if (animate) replay(sceneCase);
    }
    if (animate) { slide.classList.add('is-fading'); setTimeout(fill, 200); } else fill();
    dotsWrap.querySelectorAll('button').forEach(function (d, k) { d.setAttribute('aria-selected', String(k === current)); });
    arrowBtns[0].disabled = current === 0;
    arrowBtns[1].disabled = current === cases.length - 1;
    if (!fromMap && animate && window.heroGlobe) window.heroGlobe.select(c.state);
  }
  cases.forEach(function (c, k) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', c.state);
    b.addEventListener('click', function () { renderCase(k, true); });
    dotsWrap.appendChild(b);
  });
  arrowBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { renderCase(current + Number(btn.dataset.dir), true); });
  });
  window.currentCaseState = function () { return cases[current].state; };
  // called by the map (index.html) when a state is clicked
  window.showStateCase = function (name) {
    for (var k = 0; k < cases.length; k++) if (cases[k].state === name) { if (k !== current) renderCase(k, true, true); return; }
  };
  renderCase(0, false);

  /* ---------- Damage types ---------- */
  // Weather items come from the Figma design. Items in other categories are placeholders — replace with real copy.
  var CATS = [
    { id: 'weather', name: 'Weather', items: [
      ['Wind', 'ic-wind'], ['Tornadoes', 'ic-tornado'], ['Snow & ice', 'ic-storm'], ['Brushfires', 'ic-house-fire'], ['Sinkholes', 'ic-roof'],
      ['Hail', 'ic-hail'], ['Hurricanes', 'ic-flood'], ['Freezing', 'ic-storm'], ['Earthquakes', 'ic-roof'], ['Floods', 'ic-flood'],
      ['Lightning', 'ic-storm'], ['Tropical storms', 'ic-roof'], ['Wildfires', 'ic-house-fire'], ['Landslides', 'ic-roof'], ['Storm surges', 'ic-flood']
    ] },
    { id: 'water', name: 'Water', items: [['Burst pipes', 'ic-flood'], ['Roof leaks', 'ic-flood'], ['Appliance leaks', 'ic-flood'], ['Mold', 'ic-flood'], ['Sewer backup', 'ic-flood']] },
    { id: 'fire', name: 'Fire', items: [['House fires', 'ic-house-fire'], ['Smoke damage', 'ic-house-fire'], ['Soot damage', 'ic-house-fire'], ['Electrical fires', 'ic-house-fire'], ['Kitchen fires', 'ic-house-fire']] },
    { id: 'crime', name: 'Crime & impact', items: [['Theft', 'd-shield'], ['Vandalism', 'd-shield'], ['Burglary', 'd-shield'], ['Vehicle impact', 'd-shield'], ['Fallen trees', 'd-shield']] },
    { id: 'structural', name: 'Structural', items: [['Foundation', 'd-building'], ['Collapse', 'd-building'], ['Roof', 'd-building'], ['Walls & ceilings', 'd-building'], ['Floors', 'd-building'], ['Windows & doors', 'd-building']] },
    { id: 'commercial', name: 'Commercial', items: [['Retail stores', 'd-building'], ['Offices', 'd-building'], ['Warehouses', 'd-building'], ['Restaurants', 'd-building'], ['Hotels', 'd-building'], ['Condo associations', 'd-building'], ['Industrial', 'd-building'], ['Business interruption', 'd-building']] },
    { id: 'belongings', name: 'Belongings & costs', items: [['Furniture', 'd-box'], ['Electronics', 'd-box'], ['Appliances', 'd-box'], ['Clothing', 'd-box'], ['Jewelry', 'd-box'], ['Additional living expenses', 'd-box'], ['Food spoilage', 'd-box']] }
  ];

  var ALL = CATS.reduce(function (acc, c) { return acc.concat(c.items); }, []);
  var tabsWrap = document.querySelector('.tabs');
  var list = document.getElementById('damage-list');
  var showAll = document.querySelector('.show-all');
  var select = document.querySelector('select[name="damage"]');

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function renderList(id) {
    var items = id === 'all' ? ALL : CATS.filter(function (c) { return c.id === id; })[0].items;
    list.innerHTML = items.map(function (it) {
      var ico = it[1].indexOf('ic-') === 0
        ? '<img class="d-ico" src="assets/' + it[1] + '.png" alt="" width="32" height="32">'
        : '<svg class="d-ico" aria-hidden="true"><use href="#' + it[1] + '"/></svg>';
      return '<a class="tile" href="#contact">' + ico +
        '<span>' + esc(it[0]) + '</span><svg class="arr" width="24" height="24" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>';
    }).join('');
    list.style.gridTemplateRows = 'repeat(' + Math.ceil(items.length / 3) + ', auto)';
    list.classList.remove('is-expanded');
    showAll.hidden = items.length <= 5;
    showAll.textContent = 'Show all';
    tabsWrap.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.id === id)); });
  }

  [{ id: 'all', name: 'All', items: ALL }].concat(CATS).forEach(function (c) {
    var t = document.createElement('button');
    t.type = 'button'; t.className = 'tab'; t.dataset.id = c.id; t.setAttribute('role', 'tab');
    t.innerHTML = esc(c.name) + '<span class="count">' + c.items.length + '</span>';
    t.addEventListener('click', function () { renderList(c.id); });
    tabsWrap.appendChild(t);
  });
  showAll.addEventListener('click', function () {
    var open = list.classList.toggle('is-expanded');
    showAll.textContent = open ? 'Show less' : 'Show all';
  });
  renderList('weather');

  // Fill the form's damage select
  CATS.forEach(function (c) {
    var g = document.createElement('optgroup'); g.label = c.name;
    c.items.forEach(function (it) { var o = document.createElement('option'); o.textContent = it[0]; g.appendChild(o); });
    select.appendChild(g);
  });
  // Clicking a damage tile pre-selects it in the form
  list.addEventListener('click', function (e) {
    var tile = e.target.closest('.tile');
    if (tile) select.value = tile.querySelector('span').textContent;
  });

  /* ---------- FAQ: one open at a time ---------- */
  var faqs = document.querySelectorAll('.faq-list details');
  faqs.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) faqs.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });

  /* ---------- Claim form (front-end only — connect to your backend/CRM) ---------- */
  var form = document.querySelector('.claim-form');
  var msg = form.querySelector('.form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var zip = form.zip, dmg = form.damage, ok = true;
    [zip, dmg].forEach(function (f) {
      var valid = f.checkValidity();
      f.closest('.field').classList.toggle('is-invalid', !valid);
      if (!valid) ok = false;
    });
    msg.className = 'form-msg ' + (ok ? 'ok' : 'err');
    msg.textContent = ok
      ? 'Thanks! We’ll review your claim and reach out shortly.'
      : 'Please enter a 5-digit ZIP code and choose a damage type.';
    if (ok) form.reset();
  });
  form.addEventListener('input', function (e) {
    var f = e.target.closest('.field'); if (f) f.classList.remove('is-invalid');
    if (e.target.name === 'zip') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5);
  });

  /* ---------- Init ---------- */
  layoutHero(); sizeScene();
  // fonts / images can change the height of the hero text after load: keep the mobile pins over the map
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layoutHero(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (MOBILE.matches) placeMobilePins(); }).observe(hero);
  window.addEventListener('resize', function () { layoutHero(); sizeScene(); });
})();
