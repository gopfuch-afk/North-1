/*
  state-globe.js — interactive globe in a flat "map UI" style:
  countries and the other US states are hatched with white borders,
  the chosen states are drawn as dots: grey, and blue for the selected area
  (click a chosen state to select it). Drag to turn, zoom with the buttons,
  pinch or Ctrl/⌘ + wheel, double-click to zoom in. Hover shows the state
  name, click calls onClick.

  Usage:
    <div id="globe" style="width:100%;height:640px"></div>
    <script type="module">
      import { createStateGlobe } from './state-globe.js';
      const globe = createStateGlobe(document.getElementById('globe'), {
        states: ['Tennessee', 'Georgia', 'Florida', 'New Jersey', 'Delaware'],
        onSelect: (s) => console.log(s), // the selected area { name, id, chosen, active } or null
      });
      // globe.reset(); globe.zoomIn(); globe.zoomOut(); globe.destroy();
    </script>

  Map data is loaded once from cdn.jsdelivr.net.
*/

const CDN = 'https://cdn.jsdelivr.net/npm/';
const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

let dataPromise;
function loadData() {
  return (dataPromise ||= Promise.all([
    import(CDN + 'topojson-client@3.1.0/+esm'),
    import(CDN + 'd3-geo@3.1.1/+esm'),
    import(CDN + 'us-atlas@3.0.1/states-10m.json/+esm'),
    import(CDN + 'world-atlas@2.0.2/countries-110m.json/+esm'),
    import(CDN + '@geo-maps/earth-lakes-10km@0.6.0/map.geo.json/+esm'),
    import(CDN + 'topojson-simplify@3.0.3/+esm'),
  ]).then(([topo, d3, usMod, world, lakes, simp]) => {
    const fix = (g) => {
      // a few lake rings come reversed; d3 would fill the whole globe with them
      if (d3.geoArea(g) <= TAU) return g;
      const rev = (p) => p.map((ring) => ring.slice().reverse());
      return g.type === 'Polygon' ? { ...g, coordinates: rev(g.coordinates) } : { ...g, coordinates: g.coordinates.map(rev) };
    };
    const countries = topo.feature(world.default, world.default.objects.countries).features;
    // states: full detail at rest, a lighter copy (about 1 point in 8) while the globe moves
    const us = simp.presimplify(JSON.parse(JSON.stringify(usMod.default)), simp.sphericalTriangleArea);
    const usLo = simp.simplify(us, simp.quantile(us, 0.12));
    // lakes: only the big ones (Great Lakes and the like) matter at globe scale
    const lakePolys = [];
    for (const g of lakes.default.geometries || []) {
      for (const c of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
        const p = fix({ type: 'Polygon', coordinates: c });
        if (d3.geoArea(p) > 2e-5) lakePolys.push(p);
      }
    }
    return {
      d3, topo,
      states: topo.feature(us, us.objects.states).features,
      statesLo: topo.feature(usLo, usLo.objects.states).features,
      stateBorders: topo.mesh(us, us.objects.states),
      stateBordersLo: topo.mesh(usLo, usLo.objects.states),
      // the USA itself is drawn from the states layer; 110m is light enough to redraw while moving
      countries: { type: 'FeatureCollection', features: countries.filter((f) => f.id !== '840') },
      countryBorders: topo.mesh(world.default, world.default.objects.countries, (a, b) => a.id !== '840' || b.id !== '840'),
      lakes: { type: 'GeometryCollection', geometries: lakePolys },
      detail: null, // 50m countries, loaded later for close-up views
    };
  }));
}

// Detailed coastlines for zoomed-in views, with a bounding circle per country so
// only the ones in view are drawn.
let detailPromise;
function loadDetail(d3, topo) {
  return (detailPromise ||= import(CDN + 'world-atlas@2.0.2/countries-50m.json/+esm').then((w) => {
    const world = w.default;
    return topo.feature(world, world.objects.countries).features
      .filter((f) => f.id !== '840')
      .map((f) => {
        const c = d3.geoCentroid(f);
        const [[x0, y0], [x1, y1]] = d3.geoBounds(f);
        const r = Math.max(...[[x0, y0], [x0, y1], [x1, y0], [x1, y1]].map((p) => d3.geoDistance(c, p)));
        return { f, c, r: x1 < x0 ? Math.PI : r }; // boxes across the date line: always test
      });
  }));
}

export function createStateGlobe(container, options = {}) {
  const o = {
    states: ['Tennessee', 'Georgia', 'Florida', 'New Jersey', 'Delaware'],
    color: '#2563eb',        // dots of the selected area
    colorHover: '#1d4ed8',   // … under the pointer
    tint: '#e8eefc',         // fill behind the dots of the selected area
    tintHover: '#d6e2fb',
    idle: '#a1a1aa',         // dots of the other chosen states (not selected)
    idleHover: '#71717a',
    idleTint: '#e9e9ed',
    idleTintHover: '#dedee4',
    selected: null,          // name of the area selected at start, or null
    onSelect: null,          // (state | null) => {} when the selected area changes
    dotSpacing: 6,           // px between dots on screen (the grid refines as you zoom in)
    otherHover: '#c7d5f8',   // any other state under the pointer
    ocean: '#f2f2f4',
    hatchBg: '#f2f2f4',      // land: background of the hatching
    hatchLine: '#e2e2e6',    // land: hatching stripes
    border: '#ffffff',
    hatchSize: 7,            // px between stripes
    size: 0.46,              // globe radius as share of the smaller container side
    view: null,              // { center: [lon, lat], zoom } — default: turned to the chosen states
    maxZoom: 10,
    minZoom: 1,
    dotLevel: null,          // fix the dot grid to one density (0 = coarsest … 6); null = refine with zoom
    panLimit: null,          // { lon, lat } — how far (degrees) the view may be dragged from its start; null = free
    interactive: 'all',      // 'all' | 'selected' — which states react to the pointer
    tooltip: true,
    controls: true,          // + / − / reset buttons
    onHover: null,           // (state | null) => {}   state = { name, id, chosen, active }
    onClick: null,           // (state) => {}
    ...options,
  };

  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive globe highlighting ' + o.states.join(', ') + '. Drag to turn, plus and minus to zoom.');
  canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:none;outline:none';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const tip = document.createElement('div');
  tip.style.cssText =
    'position:absolute;left:0;top:0;pointer-events:none;opacity:0;transition:opacity .12s;z-index:3;' +
    'transform:translate(-50%,calc(-100% - 14px));white-space:nowrap;' +
    'font:500 13px/1.2 Inter,system-ui,-apple-system,sans-serif;color:#fff;background:#18181b;' +
    'padding:7px 10px;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.15)';
  if (o.tooltip) container.appendChild(tip);

  let ui = null;
  if (o.controls) {
    ui = document.createElement('div');
    ui.style.cssText = 'position:absolute;right:16px;bottom:16px;display:flex;flex-direction:column;gap:6px;z-index:2';
    const btn = (label, title, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title);
      b.style.cssText =
        'width:40px;height:40px;border-radius:10px;border:1px solid #e4e4e7;background:#fff;color:#18181b;' +
        'font:500 18px/1 Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.05)';
      b.addEventListener('click', fn);
      ui.appendChild(b);
    };
    btn('+', 'Zoom in', () => zoomBy(1.6));
    btn('−', 'Zoom out', () => zoomBy(1 / 1.6));
    btn('⟲', 'Reset view', () => reset());
    container.appendChild(ui);
  }

  let W = 1, H = 1, dpr = 1, data = null, d3 = null, pattern = null;
  let selectedSet = new Set();
  // camera: current and target (eased towards)
  const cam = { lon: -88, lat: 34, zoom: 1 };
  const goal = { lon: -88, lat: 34, zoom: 1 };
  let home = { lon: -88, lat: 34, zoom: 1 };
  let hovered = null, active = null, raf = 0, destroyed = false;
  let vel = { lon: 0, lat: 0 }; // drag inertia, degrees per frame

  const radius = () => Math.min(W, H) * o.size * cam.zoom;
  const projection = () =>
    d3.geoOrthographic().rotate([-cam.lon, -cam.lat]).scale(radius()).translate([W / 2, H / 2]).clipAngle(90).precision(0.3);

  function makePattern() {
    const s = Math.max(2, Math.round(o.hatchSize * dpr));
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = o.hatchBg; g.fillRect(0, 0, s, s);
    g.strokeStyle = o.hatchLine; g.lineWidth = s * 0.42; g.lineCap = 'square';
    g.beginPath();
    for (const k of [-s, 0, s]) { g.moveTo(k, s); g.lineTo(k + s, 0); } // 45° stripes that tile seamlessly
    g.stroke();
    pattern = ctx.createPattern(c, 'repeat');
    pattern.setTransform?.(new DOMMatrix().scale(1 / dpr));
  }

  function resize() {
    const r = container.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    const nd = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * nd); canvas.height = Math.round(H * nd);
    if (nd !== dpr || !pattern) { dpr = nd; makePattern(); }
    dpr = nd;
    request();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!data) return;
    const proj = projection();
    if (fine) proj.precision(0.2); else proj.precision(cam.zoom > 3 ? 0.6 : 1);
    const path = d3.geoPath(proj, ctx);
    const r = radius(), cx = W / 2, cy = H / 2;
    const lineW = clamp(0.6 + cam.zoom * 0.12, 0.6, 1.4);

    // ocean
    ctx.beginPath(); path({ type: 'Sphere' });
    ctx.fillStyle = o.ocean; ctx.fill();

    // other countries: hatched, white borders. Close up and at rest, the detailed
    // 50m outlines of the countries in view; otherwise the light 110m ones.
    const detailed = fine && data.detail && cam.zoom >= 2.2;
    if (detailed) {
      const view = Math.min(Math.PI / 2, Math.asin(Math.min(1, Math.hypot(W, H) / 2 / r))) + 0.05;
      const centre = [cam.lon, cam.lat];
      const vis = data.detail.filter((d) => d3.geoDistance(centre, d.c) - d.r < view);
      ctx.beginPath(); for (const d of vis) path(d.f);
      ctx.fillStyle = pattern; ctx.fill();
      ctx.beginPath(); path(data.lakes);
      ctx.fillStyle = o.ocean; ctx.fill();
      ctx.beginPath(); for (const d of vis) path(d.f);
      ctx.strokeStyle = o.border; ctx.lineWidth = lineW; ctx.stroke();
    } else {
      ctx.beginPath(); path(data.countries);
      ctx.fillStyle = pattern; ctx.fill();
      ctx.beginPath(); path(data.lakes);
      ctx.fillStyle = o.ocean; ctx.fill();
      ctx.beginPath(); path(data.countryBorders);
      ctx.strokeStyle = o.border; ctx.lineWidth = lineW; ctx.stroke();
    }

    // US states: hatched unless chosen
    const st = fine ? data.states : data.statesLo;
    ctx.beginPath();
    for (let i = 0; i < st.length; i++) if (!selectedSet.has(data.states[i])) path(st[i]);
    ctx.fillStyle = pattern; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < st.length; i++) { const f = data.states[i]; if (selectedSet.has(f) && f !== hovered && f !== active) path(st[i]); }
    ctx.fillStyle = o.idleTint; ctx.fill();
    if (active && active !== hovered) {
      ctx.beginPath(); path(st[data.states.indexOf(active)]);
      ctx.fillStyle = o.tint; ctx.fill();
    }
    if (hovered) {
      ctx.beginPath(); path(st[data.states.indexOf(hovered)]);
      ctx.fillStyle = !selectedSet.has(hovered) ? o.otherHover : hovered === active ? o.tintHover : o.idleTintHover; ctx.fill();
    }
    ctx.beginPath(); path(fine ? data.stateBorders : data.stateBordersLo);
    ctx.strokeStyle = o.border; ctx.lineWidth = lineW; ctx.lineJoin = 'round'; ctx.stroke();
    drawDots(r, cx, cy);

    // a little volume: soft light top-left, darker rim
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.35)');
    g.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(24,24,40,0.07)');
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(24,24,40,0.08)'; ctx.lineWidth = 1; ctx.stroke();
  }

  // animation loop runs only while something moves
  /* ---- dots on the chosen states ----
     Nested lat/lon lattices: level L has spacing D0 / 2^L degrees and holds only the
     points that are new at that level. The levels shown depend on the zoom, and the
     next finer one fades in, so the dots keep an even spacing on screen. */
  const D0 = 1.6, LEVELS = 7;
  let dots = null;
  function buildDots(chosen) {
    if (!chosen.length) return null;
    const res = D0 / 2 ** (LEVELS - 1) / 2; // mask finer than the finest lattice
    const [[x0, y0], [x1, y1]] = d3.geoBounds({ type: 'FeatureCollection', features: chosen });
    const lon0 = x0 - 0.5, lat1 = y1 + 0.5;
    const MW = Math.ceil((x1 - x0 + 1) / res), MH = Math.ceil((y1 - y0 + 1) / res);
    const c = document.createElement('canvas'); c.width = MW; c.height = MH;
    const g = c.getContext('2d', { willReadFrequently: true });
    const path = d3.geoPath(d3.geoEquirectangular().scale(180 / Math.PI / res).translate([-lon0 / res, lat1 / res]), g);
    const mask = new Uint8Array(MW * MH);
    chosen.forEach((f, k) => {
      g.clearRect(0, 0, MW, MH); g.beginPath(); path(f); g.fillStyle = '#000'; g.fill();
      const px = g.getImageData(0, 0, MW, MH).data;
      for (let i = 0; i < MW * MH; i++) if (px[i * 4 + 3] > 127) mask[i] = k + 1;
    });
    const midLat = ((y0 + y1) / 2) * Math.PI / 180;
    const levels = [];
    for (let L = 0; L < LEVELS; L++) {
      const d = D0 / 2 ** L, dl = d / Math.cos(midLat); // equal spacing on the ground
      const pts = [];
      for (let i = Math.ceil((y0 - 0.5) / d); i * d <= y1 + 0.5; i++) {
        for (let j = Math.ceil((x0 - 0.5) / dl); j * dl <= x1 + 0.5; j++) {
          if (L > 0 && i % 2 === 0 && j % 2 === 0) continue; // already in a coarser level
          const lat = i * d, lon = j * dl;
          const xi = Math.floor((lon - lon0) / res), yi = Math.floor((lat1 - lat) / res);
          if (xi < 0 || yi < 0 || xi >= MW || yi >= MH) continue;
          const k = mask[yi * MW + xi];
          if (k) pts.push(lon, lat, data.states.indexOf(chosen[k - 1]));
        }
      }
      levels.push(Float64Array.from(pts));
    }
    return levels;
  }

  function drawDots(r, cx, cy) {
    if (!dots) return;
    const RAD = Math.PI / 180;
    const ppd = r * RAD; // screen px per degree of latitude
    const Lc = o.dotLevel != null ? clamp(o.dotLevel, 0, LEVELS - 1) : clamp(Math.log2((D0 * ppd) / o.dotSpacing), 0, LEVELS - 1);
    const Lf = Math.floor(Lc);
    const fadeNew = Lf < LEVELS - 1 ? clamp((Lc - Lf - 0.3) / 0.7, 0, 1) : 0;
    const l0 = cam.lon * RAD, p0 = cam.lat * RAD, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
    // fixed grid: dot size follows the grid, so the pattern looks the same at any size
    const base = o.dotLevel != null ? (D0 / 2 ** Lf) * ppd * 0.225 : o.dotSpacing * 0.3;
    const hi = hovered && selectedSet.has(hovered) ? data.states.indexOf(hovered) : -1;
    const act = active ? data.states.indexOf(active) : -1;
    // groups: [colour, alpha, size] for idle / idle+hover / selected / selected+hover, then the same for fading-in dots
    const style = [[o.idle, 1], [o.idleHover, 1.18], [o.color, 1], [o.colorHover, 1.18]];
    const groups = [...style.map(([c, g]) => [c, 1, g, []]), ...style.map(([c, g]) => [c, fadeNew, g, []])];
    for (let L = 0; L <= Math.min(Lf + 1, LEVELS - 1); L++) {
      if (L === Lf + 1 && fadeNew <= 0.01) break;
      const pts = dots[L], fresh = L === Lf + 1;
      for (let q = 0; q < pts.length; q += 3) {
        const lam = pts[q] * RAD - l0, phi = pts[q + 1] * RAD;
        const cphi = Math.cos(phi), sphi = Math.sin(phi), cl = Math.cos(lam);
        const cosc = sp0 * sphi + cp0 * cphi * cl;
        if (cosc <= 0) continue;
        const x = cx + r * cphi * Math.sin(lam), y = cy - r * (cp0 * sphi - sp0 * cphi * cl);
        if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
        const si = pts[q + 2];
        groups[(fresh ? 4 : 0) + (si === act ? 2 : 0) + (si === hi ? 1 : 0)][3].push(x, y, Math.sqrt(cosc));
      }
    }
    for (const [color, alpha, grow, list] of groups) {
      if (!list.length || alpha <= 0) continue;
      ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
      const rr = base * grow * (alpha < 1 ? 0.5 + 0.5 * alpha : 1);
      for (let q = 0; q < list.length; q += 3) {
        const rad = rr * (0.6 + 0.4 * list[q + 2]); // smaller towards the globe's edge
        ctx.moveTo(list[q] + rad, list[q + 1]); ctx.arc(list[q], list[q + 1], rad, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function request() { if (!raf && !destroyed) raf = requestAnimationFrame(tick); }
  function tick() {
    raf = 0;
    let moving = false;
    if (!dragging && (Math.abs(vel.lon) > 0.01 || Math.abs(vel.lat) > 0.01)) {
      goal.lon += vel.lon; goal.lat = clamp(goal.lat + vel.lat, -85, 85);
      vel.lon *= 0.92; vel.lat *= 0.92; moving = true;
    }
    if (o.panLimit) {        // keep the view near its start so the chosen states stay on screen
      const dLon = ((goal.lon - home.lon + 540) % 360) - 180;
      if (Math.abs(dLon) > o.panLimit.lon) { goal.lon = home.lon + Math.sign(dLon) * o.panLimit.lon; vel.lon = 0; }
      if (Math.abs(goal.lat - home.lat) > o.panLimit.lat) { goal.lat = home.lat + Math.sign(goal.lat - home.lat) * o.panLimit.lat; vel.lat = 0; }
    }
    const k = 0.2;
    let dl = ((goal.lon - cam.lon + 540) % 360) - 180;
    if (Math.abs(dl) > 0.01) { cam.lon += dl * (dragging ? 1 : k); moving = true; } else cam.lon = goal.lon;
    if (Math.abs(goal.lat - cam.lat) > 0.01) { cam.lat += (goal.lat - cam.lat) * (dragging ? 1 : k); moving = true; } else cam.lat = goal.lat;
    if (Math.abs(goal.zoom / cam.zoom - 1) > 0.002) { cam.zoom *= Math.pow(goal.zoom / cam.zoom, k); moving = true; } else cam.zoom = goal.zoom;
    fine = !moving; // the frame where everything has come to rest is drawn in full detail
    draw();
    if (moving) request();
  }
  let fine = true;

  /* ---- interaction ---- */
  const pointers = new Map();
  let dragging = false, last = null, pinch = null, moved = 0;
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const degPerPx = () => 180 / (Math.PI * radius());

  function stateAt(p) {
    if (!data) return null;
    const r = radius();
    if (Math.hypot(p[0] - W / 2, p[1] - H / 2) > r) return null;
    const ll = projection().invert(p);
    if (!ll) return null;
    for (const f of data.states) {
      if (o.interactive === 'selected' && !selectedSet.has(f)) continue;
      if (d3.geoContains(f, ll)) return f;
    }
    return null;
  }
  function setHover(f, p) {
    if (f !== hovered) {
      hovered = f;
      o.onHover?.(f ? info(f) : null);
      if (f) tip.textContent = f.properties.name;
      request();
    }
    tip.style.opacity = f ? '1' : '0';
    if (f && p) { tip.style.left = p[0] + 'px'; tip.style.top = p[1] + 'px'; }
    canvas.style.cursor = dragging ? 'grabbing' : f && (o.onClick || selectedSet.has(f)) ? 'pointer' : 'grab';
  }
  // chosen: one of the states in `states`; active: the currently selected area
  const info = (f) => ({ name: f.properties.name, id: f.id, chosen: selectedSet.has(f), active: f === active });

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    vel = { lon: 0, lat: 0 };
    moved = 0;
    if (pointers.size === 1) { dragging = true; last = local(e); setHover(null); }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: goal.zoom };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = local(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      goal.zoom = clamp(pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, o.minZoom, o.maxZoom);
      request(); return;
    }
    if (dragging && last) {
      const k = degPerPx();
      const dx = p[0] - last[0], dy = p[1] - last[1];
      moved += Math.abs(dx) + Math.abs(dy);
      goal.lon -= dx * k; goal.lat = clamp(goal.lat + dy * k, -85, 85);
      vel = { lon: -dx * k, lat: dy * k };
      last = p; request();
      return;
    }
    if (e.pointerType === 'mouse') setHover(stateAt(p), p);
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      dragging = false; last = null;
      const p = local(e);
      if (moved < 5) { // a tap or click, not a drag
        vel = { lon: 0, lat: 0 };
        const f = stateAt(p);
        setHover(f, p);
        if (f) o.onClick?.(info(f));
        // clicking a chosen state selects it (it stays selected; clicking elsewhere keeps the selection)
        if (f && selectedSet.has(f)) select(f);
      } else setHover(null);
      request();
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !dragging) setHover(null); });
  // trackpad pinch and Ctrl/⌘ + wheel zoom; a plain wheel keeps scrolling the page
  canvas.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    goal.zoom = clamp(goal.zoom * Math.exp(-e.deltaY * 0.01), o.minZoom, o.maxZoom);
    request();
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => {
    if (o.minZoom >= o.maxZoom) return; // zoom switched off
    const ll = data && projection().invert(local(e));
    if (ll && Math.hypot(local(e)[0] - W / 2, local(e)[1] - H / 2) <= radius()) { goal.lon = ll[0]; goal.lat = ll[1]; }
    zoomBy(1.8);
  });
  canvas.addEventListener('keydown', (e) => {
    const step = 8 / goal.zoom;
    const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (map[e.key]) { goal.lon += map[e.key][0]; goal.lat = clamp(goal.lat + map[e.key][1], -85, 85); request(); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') zoomBy(1.6);
    else if (e.key === '-') zoomBy(1 / 1.6);
    else if (e.key === '0') reset();
  });

  function select(f) {
    if (f === active) return;
    active = f;
    o.onSelect?.(f ? info(f) : null);
    request();
  }
  const findState = (n) => data.states.find((f) => f.id === String(n) || f.properties.name.toLowerCase() === String(n).toLowerCase());

  function zoomBy(f) { goal.zoom = clamp(goal.zoom * f, o.minZoom, o.maxZoom); request(); }
  function reset() { vel = { lon: 0, lat: 0 }; Object.assign(goal, home); request(); }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  loadData().then((d) => {
    if (destroyed) return;
    data = d; d3 = d.d3;
    loadDetail(d.d3, d.topo).then((det) => { if (!destroyed) { data.detail = det; request(); } });
    const chosen = o.states
      .map((n) => data.states.find((f) => f.id === String(n) || f.properties.name.toLowerCase() === String(n).toLowerCase()))
      .filter(Boolean);
    selectedSet = new Set(chosen);
    dots = buildDots(chosen);
    if (o.selected) { const f = findState(o.selected); if (f && selectedSet.has(f)) active = f; }
    if (o.view) home = { lon: o.view.center[0], lat: o.view.center[1], zoom: o.view.zoom || 1 };
    else if (chosen.length) {
      const [[x0, y0], [x1, y1]] = d3.geoBounds({ type: 'FeatureCollection', features: chosen });
      home = { lon: (x0 + x1) / 2 - 4, lat: (y0 + y1) / 2 - 3, zoom: 1.35 };
    }
    Object.assign(cam, home); Object.assign(goal, home);
    request();
  });

  return {
    canvas,
    zoomIn: () => zoomBy(1.6),
    zoomOut: () => zoomBy(1 / 1.6),
    reset,
    // select an area by name (or null to clear)
    select: (name) => { if (!data) return; const f = name ? findState(name) : null; select(f && selectedSet.has(f) ? f : null); },
    get selected() { return active ? info(active) : null; },
    // change colours (or other options) on the fly, e.g. setOptions({ idle: '#2563eb' })
    setOptions: (p) => { Object.assign(o, p); request(); },
    flyTo(lon, lat, zoom = goal.zoom) { goal.lon = lon; goal.lat = lat; goal.zoom = clamp(zoom, 1, o.maxZoom); request(); },
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); ro.disconnect();
      canvas.remove(); tip.remove(); ui?.remove();
    },
  };
}
