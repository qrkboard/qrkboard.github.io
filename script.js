const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.main-nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
  }));
}
const year = document.querySelector('#year');
if (year) year.textContent = Math.max(2027, new Date().getFullYear());

// Screenshot picker: layout, orientation, theme and style.
(function () {
  const stage = document.getElementById('stage'), img = document.getElementById('shot');
  if (!stage || !img) return;
  const st = { layout: '1', orient: 'landscape', theme: 'dark', style: 'lines' };
  const names = { '1': 'everything', '2': 'photo clock', '3': 'calendar', business: 'business', cameras: 'cameras' };
  const base = img.getAttribute('src').startsWith('/') ? '/assets/screens/' : 'assets/screens/';
  document.querySelectorAll('.seg').forEach(seg => seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    st[seg.dataset.key] = b.dataset.v;
    seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const land = st.orient === 'landscape', style = st.style === 'float' ? '' : `-${st.style}`;
    stage.dataset.orient = st.orient;
    img.width = land ? 1920 : 1080; img.height = land ? 1080 : 1920;
    img.alt = `QRK Board, ${names[st.layout]} layout, ${st.orient}, ${st.theme} theme, ${st.style} style`;
    img.src = base + (/^\d$/.test(st.layout)
      ? `${st.orient}-${st.layout}-${st.theme}${style}.jpg`
      : `${st.layout}${land ? '-landscape' : ''}-${st.theme}${style}.jpg`);
  }));
})();

// The mark: a Q in violet, blue and teal, its colors turning once every 30 seconds.
(function () {
  const cvs = [...document.querySelectorAll('canvas.logo')];
  if (!cvs.length) return;
  const W = 152, C = W / 2, U = W * .42, TAU = Math.PI * 2; // U: the ring's outer radius
  const S = [[0, [61, 92, 255]], [45, [47, 214, 184]], [110, [75, 92, 255]], [180, [138, 61, 255]], [250, [143, 61, 255]], [320, [74, 93, 255]], [360, [61, 92, 255]]];
  const at = a => { for (let i = 0; i < S.length - 1; i++) { const [a0, c0] = S[i], [a1, c1] = S[i + 1]; if (a >= a0 && a <= a1) { const f = (a - a0) / (a1 - a0); return c0.map((v, k) => Math.round(v + (c1[k] - v) * f)).join() } } };
  const tail = [[.705, -.183], [1.2312, -.183], [1.4142, 0], [1.2312, .183], [.705, .183]]
    .map(([px, py]) => [C + U * (px - py) * Math.SQRT1_2, C + U * (px + py) * Math.SQRT1_2]);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(x, t) {
    x.clearRect(0, 0, W, W);
    const g = x.createConicGradient(t / 30000 * TAU, C, C);
    for (let i = 0; i <= 36; i++) g.addColorStop(i / 36, `rgb(${at(i * 10)})`);
    x.fillStyle = x.strokeStyle = g;
    x.lineWidth = .3934 * U; x.beginPath(); x.arc(C, C, .8033 * U, 0, TAU); x.stroke();
    x.beginPath(); tail.forEach(([px, py], i) => x[i ? 'lineTo' : 'moveTo'](px, py)); x.closePath(); x.fill();
  }
  // Browsers without conic gradients keep the still SVG mark set in styles.css.
  const ctxs = cvs.map(c => c.getContext('2d'));
  if (!ctxs[0] || !ctxs[0].createConicGradient) return;
  function f(t) {
    try { ctxs.forEach(x => draw(x, t)) } catch (e) { cvs.forEach(c => c.classList.remove('drawn')); ctxs.forEach(x => x.clearRect(0, 0, W, W)); return }
    cvs.forEach(c => c.classList.add('drawn'));
    if (!still) requestAnimationFrame(f);
  }
  requestAnimationFrame(f);
})();

// Board screenshots: fade between the three themes every 30 seconds.
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-fade]').forEach(card => {
    const imgs = [...card.querySelectorAll('img')];
    if (imgs.length < 2) return;
    card.classList.add('go');
    imgs[0].classList.add('on');
    let i = 0;
    setInterval(() => {
      imgs[i].classList.remove('on');
      i = (i + 1) % imgs.length;
      imgs[i].classList.add('on');
    }, 30000);
  });
})();


// Layout editor demo, built from the board's own web app styles. It does what the app does:
// tries built-in layouts 2 and 3, goes back to 1, removes Devices, drags Quote of the day
// into the gap, adds Countdown (which fills the space left) and saves. Like the app, tiles
// redraw at once; only the mouse moves.
(function () {
  const wrap = document.querySelector('[data-layout-anim]');
  if (!wrap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const NAMES = { clock: 'Clock', photoclock: 'Photo clock', weather: 'Weather', agenda: 'Today · coming up', month: 'Calendar', cameras: 'Cameras', devices: 'Devices', markets: 'Markets', countdown: 'Countdown', quote: 'Quote of the day', values: 'Metrics', brand: 'Branding', message: 'Message' };
  // The tiles Add a tile offers: those not on the board, in the app's order.
  const TYPES = ['clock', 'photoclock', 'weather', 'agenda', 'month', 'cameras', 'devices', 'markets', 'countdown', 'quote', 'values', 'brand', 'message'];
  // The app's built-in portrait layouts (src/board/layout.cpp).
  const BUILTIN = {
    1: { rows: [16, 25, 34, 21, 16], tiles: [['clock', 0, 0, 4, 1], ['weather', 4, 0, 2, 1], ['agenda', 0, 1, 6, 1], ['month', 0, 2, 6, 1], ['cameras', 0, 3, 6, 1], ['devices', 0, 4, 3, 1], ['quote', 3, 4, 3, 1]] },
    2: { rows: [44, 28, 28], tiles: [['photoclock', 0, 0, 6, 1], ['weather', 0, 1, 3, 1], ['quote', 0, 2, 3, 1], ['agenda', 3, 1, 3, 2]] },
    3: { rows: [14, 24, 62], tiles: [['clock', 0, 0, 4, 1], ['weather', 4, 0, 2, 1], ['agenda', 0, 1, 6, 1], ['month', 0, 2, 6, 1]] }
  };
  const BW = 2160, BH = 3840, MARGIN = 48, GAP = 36, NEWS = 170, W = 788, COLS = 6;
  const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 7l-.87 12.14A2 2 0 0116.14 21H7.86a2 2 0 01-1.99-1.86L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>';
  const GRID = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 12h18M12 3v18"/></svg>';
  const host = document.createElement('div');
  host.className = 'lay-host';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = `<div class="lay">
    <h2>${GRID}Layout</h2>
    <p class="help">Drag a tile to move it, or its corner to resize. Tap a tile for its settings.</p>
    <div class="editor">
      <div class="board-col"><div class="board"></div>
        <div class="row" style="gap:8px;margin-top:12px"><span style="font-size:13px;color:var(--mute)">Start from</span><span class="chip" data-b="1">1 · Default</span><span class="chip" data-b="2">2 · Photo clock</span><span class="chip" data-b="3">3 · Calendar</span></div>
      </div>
      <div class="side">
        <div class="sub-card hidden" data-k="sel"><div class="top"><b data-k="name"></b><span class="btn secondary small" data-k="remove">Remove</span></div>
          <div class="grid4"><label class="f"><span>Column</span><div class="inp" data-k="fx"></div></label><label class="f"><span>Row</span><div class="inp" data-k="fy"></div></label><label class="f"><span>Width</span><div class="inp" data-k="fw"></div></label><label class="f"><span>Height</span><div class="inp" data-k="fh"></div></label></div></div>
        <div class="sub-card"><div class="top"><b>Add a tile</b></div><div class="chips" data-k="chips"></div></div>
        <div class="sub-card"><div class="top"><b>Grid</b></div>
          <label class="f"><span>Columns</span><div class="inp">6</div></label>
          <div style="margin-top:10px;font-size:13px;color:var(--mute)">Share of board height</div>
          <div class="rows" style="margin-top:6px" data-k="rows"></div>
          <span class="btn secondary small" style="display:inline-block;margin-top:8px">Add row</span>
          <div class="lchk" style="margin-top:8px"><i></i> News strip</div>
          <div class="lchk"><i></i> Camera alerts cover the calendar</div>
        </div>
      </div>
    </div>
    <div class="actions"><span class="btn secondary">Undo changes</span><span class="btn primary" data-k="save">Save layout</span></div>
    <div class="toast"></div>
    <svg class="cursor" viewBox="0 0 30 36"><path d="M3 2v26l7-6 5 11 5-2-5-11h9z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>
  </div>`;
  wrap.appendChild(host);
  const lay = host.firstChild;
  const $ = (k) => lay.querySelector('[data-k="' + k + '"]');
  const board = lay.querySelector('.board'), cursor = lay.querySelector('.cursor'), toastEl = lay.querySelector('.toast');
  const news = document.createElement('div');
  news.className = 'news'; news.textContent = 'NEWS'; board.appendChild(news);

  let rows = [], tiles = [], sel = null, lit = 0, els = new Map(), cells = [];
  function load(n) { const b = BUILTIN[n]; rows = b.rows.slice(); tiles = b.tiles.map(([type, x, y, w, h]) => ({ type, x, y, w, h })); sel = null; }

  function geometry() {
    const k = board.clientWidth / BW;
    const gridH = BH - 2 * MARGIN - (NEWS + GAP), gridW = BW - 2 * MARGIN;
    const colW = (gridW - GAP * (COLS - 1)) / COLS, total = rows.reduce((a, b) => a + b, 0), free = gridH - GAP * (rows.length - 1);
    const rowY = [], rowH = []; let y = MARGIN;
    for (const w of rows) { rowY.push(y); rowH.push(free * w / total); y += free * w / total + GAP; }
    const box = (t) => {
      const left = MARGIN + t.x * (colW + GAP), top = rowY[t.y];
      return { left: left * k, top: top * k, width: (t.w * colW + (t.w - 1) * GAP) * k, height: (rowY[t.y + t.h - 1] + rowH[t.y + t.h - 1] - top) * k };
    };
    return { k, box, news: { left: MARGIN * k, top: (BH - MARGIN - NEWS) * k, width: gridW * k, height: NEWS * k } };
  }
  const px = (n) => n.toFixed(2) + 'px';
  const place = (e, b) => Object.assign(e.style, { left: px(b.left), top: px(b.top), width: px(b.width), height: px(b.height) });
  function render() {
    const g = geometry();
    place(news, g.news);
    // The grid's cells, so empty space shows.
    for (const c of cells) c.remove();
    cells = [];
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < COLS; x++) {
      const c = document.createElement('div'); c.className = 'cell'; place(c, g.box({ x, y, w: 1, h: 1 })); board.insertBefore(c, board.firstChild); cells.push(c);
    }
    for (const t of tiles) {
      let e = els.get(t.type);
      if (!e) {
        e = document.createElement('div'); e.className = 'tile'; e.innerHTML = '<span></span><div class="size"></div>';
        e.firstChild.textContent = NAMES[t.type]; board.appendChild(e); els.set(t.type, e);
      }
      place(e, g.box(t));
      e.classList.toggle('sel', t === sel);
    }
    for (const [type, e] of els) if (!tiles.some(t => t.type === type)) { e.remove(); els.delete(type); }
    $('sel').classList.toggle('hidden', !sel);
    if (sel) { $('name').textContent = NAMES[sel.type]; $('fx').textContent = sel.x + 1; $('fy').textContent = sel.y + 1; $('fw').textContent = sel.w; $('fh').textContent = sel.h; }
    for (const b of lay.querySelectorAll('[data-b]')) b.classList.toggle('on', +b.dataset.b === lit);
    $('chips').replaceChildren(...TYPES.filter(c => !tiles.some(t => t.type === c)).map(c => {
      const s = document.createElement('span'); s.className = 'chip'; s.dataset.c = c; s.textContent = '+ ' + NAMES[c]; return s;
    }));
    $('rows').innerHTML = rows.map((n, i) => `<div class="r"><span>Row ${i + 1}</span><div class="inp">${n}</div><span class="icon">${TRASH}</span></div>`).join('');
  }

  // Positions in the editor's own pixels (the scale only fits the page).
  const sx = () => lay.getBoundingClientRect().width / W;
  const rel = (r) => { const o = lay.getBoundingClientRect(), k = sx(); return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k }; };
  const goto = (p) => { cursor.style.left = px(p.x); cursor.style.top = px(p.y); };
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const press = async (el) => { cursor.classList.add('click'); if (el) el.classList.add('press'); await sleep(160); cursor.classList.remove('click'); if (el) el.classList.remove('press'); };
  const centerOf = (el, dx = 0, dy = 0) => { const r = rel(el.getBoundingClientRect()); return { x: r.x + r.w / 2 + dx, y: r.y + r.h / 2 + dy }; };
  const tileOf = (type) => tiles.find(t => t.type === type);
  let toastT;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600); };

  function fit() {
    const was = wrap.classList.contains('live');
    wrap.classList.add('live');
    const k = wrap.clientWidth / W;
    lay.style.transform = 'scale(' + k + ')';
    // Measure at its tallest: a tile selected and every chip listed.
    const keep = [rows, tiles, sel];
    load(1); tiles = tiles.slice(0, 1); sel = tiles[0]; render();
    lay.style.minHeight = '';
    const h = lay.offsetHeight;
    lay.style.minHeight = px(h); host.style.height = px(h * k); wrap.style.minHeight = px(h * k);
    [rows, tiles, sel] = keep; render();
    if (!was) wrap.classList.remove('live');
  }
  let alive = false, gen = 0;
  async function run() {
    if (alive) return;
    alive = true; const me = ++gen;
    const live = () => alive && me === gen;
    wrap.classList.add('live');
    const chip = (n) => lay.querySelector('[data-b="' + n + '"]');
    while (live()) {
      load(1); lit = 0; render();
      cursor.style.transition = 'none'; goto({ x: 560, y: 330 }); cursor.getBoundingClientRect(); cursor.style.transition = '';
      await sleep(900); if (!live()) break;
      // Try layouts 2 and 3, then back to 1
      for (const n of [2, 3, 1]) {
        goto(centerOf(chip(n))); await sleep(1000); await press(chip(n));
        load(n); lit = n; render(); toast('Layout ' + n + ': save to use it'); await sleep(1700);
        if (!live()) break;
      }
      if (!live()) break;
      // Select Devices, then Remove
      goto(centerOf(els.get('devices'))); await sleep(1000); await press(); sel = tileOf('devices'); render(); await sleep(900);
      goto(centerOf($('remove'))); await sleep(1000); await press($('remove')); tiles = tiles.filter(t => t !== sel); sel = null; render(); await sleep(1000);
      if (!live()) break;
      // Drag Quote of the day into the gap, a cell at a time
      const quote = tileOf('quote');
      let p = centerOf(els.get('quote'));
      goto(p); await sleep(1000); await press(); sel = quote; render(); await sleep(500);
      const step = (geometry().box({ x: 1, y: 0, w: 1, h: 1 }).left - geometry().box({ x: 0, y: 0, w: 1, h: 1 }).left) / sx();
      cursor.style.transition = 'left .35s ease, top .35s ease, transform .12s';
      for (let x = quote.x - 1; x >= 0; x--) { p = { x: p.x - step, y: p.y }; goto(p); await sleep(180); quote.x = x; render(); await sleep(260); }
      cursor.style.transition = '';
      await sleep(1000); if (!live()) break;
      // Add Countdown: the first free cell, grown to fill the space
      const add = () => lay.querySelector('[data-c="countdown"]');
      goto(centerOf(add())); await sleep(1100); await press(add());
      const t = { type: 'countdown', x: 3, y: 4, w: 3, h: 1 }; tiles.push(t); sel = t; render(); await sleep(1500);
      if (!live()) break;
      // Save
      goto(centerOf($('save'))); await sleep(1000); await press($('save')); toast('Layout saved');
      await sleep(1000); goto({ x: 560, y: 330 }); await sleep(2600);
      host.style.opacity = 0; await sleep(500); host.style.opacity = '';
    }
  }
  host.style.transition = 'opacity .45s';
  load(1); fit();
  addEventListener('resize', fit);
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) run(); else { alive = false; gen++; wrap.classList.remove('live'); }
  }), { threshold: .3 }).observe(wrap);
})();
