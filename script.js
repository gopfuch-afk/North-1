/* North Star Public Adjusting — homepage interactions */
(function () {
  'use strict';

  var MOBILE = window.matchMedia('(max-width: 1023px)');

  /* ---------- Hero: scale the 1440×720 design stage ---------- */
  var hero = document.querySelector('.hero');
  var heroBox = document.querySelector('.hero-visual-box');
  var heroVisual = document.querySelector('.hero-visual');

  function layoutHero() {
    var vw = document.documentElement.clientWidth;
    if (MOBILE.matches) {
      hero.style.setProperty('--s', 1);
      // Mobile design (393px): visual = desktop layer × 0.48828, shifted −271.8px, inside a 377px box
      var k = heroBox.clientWidth / 377;
      heroVisual.style.transform =
        'translateX(' + (-271.8 * k) + 'px) scale(' + (0.48828 * k) + ')';
    } else {
      hero.style.setProperty('--s', Math.min(1, vw / 1440));
      heroVisual.style.transform = '';
    }
  }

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
  MOBILE.addEventListener('change', function () { if (!MOBILE.matches) setMenu(false); layoutHero(); });

  /* ---------- Floating phone: hide while the contact form is on screen ---------- */
  var floating = document.querySelector('.phone-pill--floating');
  var contact = document.getElementById('contact');
  if ('IntersectionObserver' in window && floating && contact) {
    new IntersectionObserver(function (entries) {
      floating.classList.toggle('is-hidden', entries[0].isIntersecting);
    }, { threshold: 0.35 }).observe(contact);
  }

  /* ---------- Case study carousel ---------- */
  // Add more case studies here — dots and arrows update automatically.
  var cases = [
    {
      title: 'Wind & Hail',
      location: 'South Florida',
      increase: '+647%',
      offered: '$32,637',
      offeredStars: 3,
      recovered: '$243,798',
      recoveredStars: 8,
      description: "Hidden structural and roof damage entirely missed in the insurer's initial assessment."
    }
  ];
  var slide = document.querySelector('.case-slide');
  var dotsWrap = document.querySelector('.dots');
  var arrowBtns = document.querySelectorAll('.arrows .icon-btn');
  var current = 0;

  function stars(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<svg aria-hidden="true"><use href="#i-star"/></svg>';
    return out;
  }
  function renderCase(i, animate) {
    current = (i + cases.length) % cases.length;
    var c = cases[current];
    function fill() {
      slide.querySelectorAll('[data-field]').forEach(function (el) {
        var key = el.getAttribute('data-field');
        if (/Stars$/.test(key)) { el.innerHTML = stars(c[key]); el.setAttribute('aria-label', c[key] + ' stars'); }
        else el.textContent = c[key];
      });
      slide.classList.remove('is-fading');
    }
    if (animate) { slide.classList.add('is-fading'); setTimeout(fill, 200); } else fill();
    dotsWrap.querySelectorAll('button').forEach(function (d, k) { d.setAttribute('aria-selected', String(k === current)); });
    arrowBtns[0].disabled = cases.length < 2 || current === 0;
    arrowBtns[1].disabled = cases.length < 2 || current === cases.length - 1;
  }
  cases.forEach(function (_, k) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', 'Case ' + (k + 1));
    b.addEventListener('click', function () { renderCase(k, true); });
    dotsWrap.appendChild(b);
  });
  arrowBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { renderCase(current + Number(btn.dataset.dir), true); });
  });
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
  layoutHero();
  window.addEventListener('resize', layoutHero);
})();
