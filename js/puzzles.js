/* Puzzle library: 15 puzzle types. Each type has defaults() and render(host, puzzle, ctx).
   ctx: { lang, t(key), L(field), solved(), fail(), items, inventory(), selectedItem(), removeItems(ids) } */
(function (g) {
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs) { if (k === 'style' && typeof attrs[k] === 'object') { for (const sk in attrs[k]) sk.startsWith('--') ? e.style.setProperty(sk, attrs[k][sk]) : (e.style[sk] = attrs[k][sk]); } else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (k === 'html') e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
    kids.flat().forEach(c => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e;
  };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function imgSrc(v) { if (!v) return g.ART ? g.ART.bgURL('library') : ''; if (/^data:|^https?:|\.(png|jpe?g|svg|webp|gif)$/i.test(v)) return v; if (g.ART && g.ART.BACKGROUNDS[v]) return g.ART.bgURL(v); if (g.ART && g.ART.PROPS[v]) return g.ART.propURL(v); return v; }
  const isImg = v => v && (/^data:|^https?:/.test(v) || (g.ART && (g.ART.PROPS[v] || g.ART.BACKGROUNDS[v])));
  const visual = (v, cls) => isImg(v) ? el('img', { src: imgSrc(v), class: cls || '', draggable: 'false', alt: '' }) : el('span', { class: (cls || '') + ' pz-emoji' }, v || '');
  const submitRow = (ctx, onSubmit, onReset) => el('div', { class: 'pz-row' }, onReset ? el('button', { class: 'btn ghost', onclick: onReset }, ctx.t('reset')) : null, el('button', { class: 'btn primary', onclick: onSubmit }, ctx.t('submit')));
  const DIRS = { U: '⬆', D: '⬇', L: '⬅', R: '➡' };

  /* ---- pipes helpers ---- */
  const rot = m => ((m << 1) | (m >> 3)) & 15;
  function genPipes(size, seed) {
    const rnd = seeded(seed || Date.now() % 100000 + 1), n = size;
    const sr = Math.floor(rnd() * n), er = Math.floor(rnd() * n);
    // random self-avoiding walk from (0,sr) to (n-1,er)
    let path;
    for (let tries = 0; tries < 500 && !path; tries++) {
      const seen = new Set(), p = [[0, sr]]; seen.add('0,' + sr);
      while (p.length < n * n) {
        const [x, y] = p[p.length - 1]; if (x === n - 1 && y === er) { path = p; break; }
        const opts = shuffle([[1, 0], [0, 1], [0, -1], [1, 0], [-1, 0]], rnd).map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(a + ',' + b));
        if (!opts.length) break; const nx = opts[0]; p.push(nx); seen.add(nx.join(','));
      }
    }
    const masks = Array(n * n).fill(0);
    const dirBit = (a, b) => b[0] > a[0] ? 2 : b[0] < a[0] ? 8 : b[1] > a[1] ? 4 : 1;
    path.forEach((c, i) => {
      let m = 0; if (i === 0) m |= 8; else m |= dirBit(c, path[i - 1]);
      if (i === path.length - 1) m |= 2; else m |= dirBit(c, path[i + 1]);
      masks[c[1] * n + c[0]] = m;
    });
    const fillers = [5, 3, 7, 10, 6, 11];
    for (let i = 0; i < masks.length; i++) if (!masks[i]) masks[i] = fillers[Math.floor(rnd() * fillers.length)];
    const rots = masks.map(() => Math.floor(rnd() * 4));
    return { size: n, masks, rots, start: sr, end: er };
  }
  function pipesFlow(cfg, rots) {
    const n = cfg.size, cur = i => { let m = cfg.masks[i]; for (let k = 0; k < rots[i]; k++) m = rot(m); return m; };
    const s = cfg.start * n; if (!(cur(s) & 8)) return { ok: false, wet: new Set() };
    const wet = new Set([s]), q = [s];
    while (q.length) {
      const i = q.shift(), x = i % n, y = (i / n) | 0, m = cur(i);
      [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]].forEach(([b, dx, dy, opp]) => {
        if (!(m & b)) return; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= n || ny >= n) return;
        const j = ny * n + nx; if (!wet.has(j) && (cur(j) & opp)) { wet.add(j); q.push(j); }
      });
    }
    const e = cfg.end * n + n - 1; return { ok: wet.has(e) && !!(cur(e) & 2), wet };
  }
  function pipeSVG(m, wet) {
    const c = wet ? '#3E8FD6' : '#6E6A80', hi = wet ? '#A9E2FF' : '#A9A6B8';
    let s = `<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="#2B2D42"/>`;
    const arm = { 1: 'M50 50V0', 2: 'M50 50H100', 4: 'M50 50V100', 8: 'M50 50H0' };
    for (const b of [1, 2, 4, 8]) if (m & b) s += `<path d="${arm[b]}" stroke="${c}" stroke-width="26" stroke-linecap="round"/><path d="${arm[b]}" stroke="${hi}" stroke-width="7" transform="translate(-5 -5)"/>`;
    return s + `<circle cx="50" cy="50" r="15" fill="${c}"/></svg>`;
  }

  const T = {
    combination: {
      defaults: () => ({ code: '4271' }),
      render(h, p, ctx) {
        const code = String(p.config.code || '0000').replace(/\D/g, '') || '0'; const vals = Array(code.length).fill(0);
        const wheels = el('div', { class: 'pz-wheels' });
        const draw = () => { wheels.innerHTML = ''; vals.forEach((v, i) => wheels.append(el('div', { class: 'pz-wheel' },
          el('button', { class: 'pz-wbtn', onclick: () => { vals[i] = (v + 1) % 10; draw(); } }, '▲'), el('div', { class: 'pz-digit' }, String(v)),
          el('button', { class: 'pz-wbtn', onclick: () => { vals[i] = (v + 9) % 10; draw(); } }, '▼')))); };
        draw(); h.append(el('div', { class: 'pz-lock' }, wheels), submitRow(ctx, () => vals.join('') === code ? ctx.solved() : ctx.fail()));
      }
    },
    word: {
      defaults: () => ({ answer: { en: 'KEY', fr: 'CLE', es: 'LLAVE' } }),
      render(h, p, ctx) {
        const ans = ctx.L(p.config.answer); const inp = el('input', { class: 'pz-input', maxlength: '40', placeholder: '_ '.repeat(norm(ans).length).trim(), autocomplete: 'off' });
        const go = () => norm(inp.value) === norm(ans) ? ctx.solved() : ctx.fail();
        inp.addEventListener('keydown', e => e.key === 'Enter' && go());
        h.append(inp, submitRow(ctx, go)); setTimeout(() => inp.focus(), 50);
      }
    },
    directional: {
      defaults: () => ({ sequence: 'UDLRU' }),
      render(h, p, ctx) {
        const seq = (p.config.sequence || 'U').toUpperCase().replace(/[^UDLR]/g, ''); let cur = '';
        const out = el('div', { class: 'pz-dirout' });
        const upd = () => { out.textContent = [...cur].map(c => DIRS[c]).join(' ') || '·'; };
        const press = d => { cur += d; upd(); if (cur.length >= seq.length) { if (cur === seq) ctx.solved(); else { ctx.fail(); cur = ''; setTimeout(upd, 400); } } };
        const pad = el('div', { class: 'pz-dpad' }, el('span'), el('button', { onclick: () => press('U') }, DIRS.U), el('span'),
          el('button', { onclick: () => press('L') }, DIRS.L), el('div', { class: 'pz-dcenter' }), el('button', { onclick: () => press('R') }, DIRS.R),
          el('span'), el('button', { onclick: () => press('D') }, DIRS.D), el('span'));
        upd(); h.append(out, pad, el('div', { class: 'pz-row' }, el('button', { class: 'btn ghost', onclick: () => { cur = ''; upd(); } }, ctx.t('reset'))));
      }
    },
    choice: {
      defaults: () => ({ options: [{ text: { en: 'Red', fr: 'Rouge', es: 'Rojo' }, image: '🟥', correct: false }, { text: { en: 'Blue', fr: 'Bleu', es: 'Azul' }, image: '🟦', correct: true }, { text: { en: 'Green', fr: 'Vert', es: 'Verde' }, image: '🟩', correct: false }] }),
      render(h, p, ctx) {
        const grid = el('div', { class: 'pz-choices' });
        (p.config.options || []).forEach(o => grid.append(el('button', { class: 'pz-choice', onclick: e => o.correct ? ctx.solved() : (ctx.fail(), e.currentTarget.classList.add('bad')) },
          o.image ? visual(o.image, 'pz-cimg') : null, el('span', {}, ctx.L(o.text)))));
        h.append(grid);
      }
    },
    pattern: {
      defaults: () => ({ size: 4, cells: [0, 5, 10, 15, 3, 12], showTarget: false }),
      render(h, p, ctx) {
        const n = p.config.size || 4, target = new Set(p.config.cells || []), on = new Set();
        const wrap = el('div', { class: 'pz-row wrap' });
        const grid = el('div', { class: 'pz-grid', style: { gridTemplateColumns: `repeat(${n},1fr)` } });
        for (let i = 0; i < n * n; i++) { const c = el('button', { class: 'pz-cell', onclick: () => { on.has(i) ? on.delete(i) : on.add(i); c.classList.toggle('on'); } }); grid.append(c); }
        wrap.append(grid);
        if (p.config.showTarget) { const tg = el('div', { class: 'pz-grid small', style: { gridTemplateColumns: `repeat(${n},1fr)` } }); for (let i = 0; i < n * n; i++) tg.append(el('div', { class: 'pz-cell' + (target.has(i) ? ' on' : '') })); wrap.append(tg); }
        h.append(wrap, submitRow(ctx, () => (on.size === target.size && [...on].every(x => target.has(x))) ? ctx.solved() : ctx.fail(), () => { on.clear(); grid.querySelectorAll('.on').forEach(c => c.classList.remove('on')); }));
      }
    },
    sequence: {
      defaults: () => ({ buttons: [{ color: '#E04848', label: '' }, { color: '#2A9D8F', label: '' }, { color: '#E9A93A', label: '' }, { color: '#3E8FD6', label: '' }], order: [0, 2, 1, 3, 0], demo: true }),
      render(h, p, ctx) {
        const btns = p.config.buttons || [], order = p.config.order || []; let cur = [], busy = false;
        const pad = el('div', { class: 'pz-seq' }); const nodes = btns.map((b, i) => el('button', { class: 'pz-sbtn', style: { '--c': b.color }, onclick: () => press(i) }, b.label || ''));
        nodes.forEach(n => pad.append(n));
        const flash = (i, ms = 380) => new Promise(r => { nodes[i].classList.add('lit'); ctx.beep && ctx.beep(300 + i * 90); setTimeout(() => { nodes[i].classList.remove('lit'); setTimeout(r, 160); }, ms); });
        async function demo() { busy = true; for (const i of order) await flash(i); busy = false; }
        async function press(i) { if (busy) return; await flash(i, 200); cur.push(i); const k = cur.length - 1; if (cur[k] !== order[k]) { ctx.fail(); cur = []; return; } if (cur.length === order.length) ctx.solved(); }
        h.append(pad); if (p.config.demo) h.append(el('div', { class: 'pz-row' }, el('button', { class: 'btn ghost', onclick: () => { cur = []; demo(); } }, '▶ ' + ctx.t('showDemo').split('(')[0])));
        if (p.config.demo) setTimeout(demo, 500);
      }
    },
    wires: {
      defaults: () => ({ wires: [{ color: '#E04848', target: '★' }, { color: '#3E8FD6', target: '●' }, { color: '#E9A93A', target: '▲' }, { color: '#2A9D8F', target: '■' }] }),
      render(h, p, ctx) {
        const wires = p.config.wires || [], rights = shuffle(wires.map(w => w.target), seeded(wires.length * 7 + 3));
        const conn = {}; let sel = null;
        const box = el('div', { class: 'pz-wires' }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'pz-wsvg');
        const L = el('div', { class: 'pz-wcol' }), R = el('div', { class: 'pz-wcol' });
        const lnodes = wires.map((w, i) => el('button', { class: 'pz-wl', style: { background: w.color }, onclick: () => { sel = i; lnodes.forEach(n => n.classList.remove('sel')); lnodes[i].classList.add('sel'); } }));
        const rnodes = rights.map((t, j) => el('button', { class: 'pz-wr', onclick: () => { if (sel == null) return; for (const k in conn) if (conn[k] === j) delete conn[k]; conn[sel] = j; sel = null; lnodes.forEach(n => n.classList.remove('sel')); draw(); } }, t));
        lnodes.forEach(n => L.append(n)); rnodes.forEach(n => R.append(n)); box.append(L, svg, R);
        function draw() {
          svg.innerHTML = ''; const bb = box.getBoundingClientRect();
          for (const i in conn) { const a = lnodes[i].getBoundingClientRect(), b = rnodes[conn[i]].getBoundingClientRect();
            const x1 = a.right - bb.left, y1 = a.top + a.height / 2 - bb.top, x2 = b.left - bb.left, y2 = b.top + b.height / 2 - bb.top, mx = (x1 + x2) / 2;
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`);
            path.setAttribute('stroke', wires[i].color); path.setAttribute('stroke-width', '8'); path.setAttribute('fill', 'none'); path.setAttribute('stroke-linecap', 'round'); svg.append(path); }
        }
        h.append(box, submitRow(ctx, () => wires.every((w, i) => conn[i] != null && rights[conn[i]] === w.target) ? ctx.solved() : ctx.fail(), () => { for (const k in conn) delete conn[k]; draw(); }));
        new ResizeObserver(draw).observe(box);
      }
    },
    jigsaw: {
      defaults: () => ({ image: 'castle', grid: 3 }),
      render(h, p, ctx) {
        const n = p.config.grid || 3, src = imgSrc(p.config.image); let order = shuffle([...Array(n * n).keys()]); if (order.every((v, i) => v === i)) order.reverse();
        let pick = null; const board = el('div', { class: 'pz-jig', style: { gridTemplateColumns: `repeat(${n},1fr)` } });
        const draw = () => { board.innerHTML = ''; order.forEach((v, i) => board.append(el('div', { class: 'pz-tile' + (pick === i ? ' sel' : ''), onclick: () => click(i),
          style: { backgroundImage: `url("${src}")`, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: `${(v % n) / (n - 1) * 100}% ${Math.floor(v / n) / (n - 1) * 100}%` } }))); };
        const click = i => { if (pick == null) pick = i; else { [order[pick], order[i]] = [order[i], order[pick]]; pick = null; if (order.every((v, k) => v === k)) setTimeout(ctx.solved, 300); } draw(); };
        draw(); h.append(el('p', { class: 'pz-help' }, ctx.t('jigsawHelp')), board);
      }
    },
    slider: {
      defaults: () => ({ image: 'library', size: 3 }),
      render(h, p, ctx) {
        const n = p.config.size || 3, src = imgSrc(p.config.image), N = n * n; let s = [...Array(N).keys()], e = N - 1;
        for (let k = 0; k < 120 + n * 40; k++) { const nb = [e - 1, e + 1, e - n, e + n].filter(j => j >= 0 && j < N && (Math.abs((j % n) - (e % n)) + Math.abs(((j / n) | 0) - ((e / n) | 0)) === 1)); const j = nb[Math.floor(Math.random() * nb.length)]; [s[e], s[j]] = [s[j], s[e]]; e = j; }
        const board = el('div', { class: 'pz-jig', style: { gridTemplateColumns: `repeat(${n},1fr)` } });
        const draw = () => { board.innerHTML = ''; s.forEach((v, i) => board.append(v === N - 1 ? el('div', { class: 'pz-tile empty' }) : el('div', { class: 'pz-tile', onclick: () => move(i),
          style: { backgroundImage: `url("${src}")`, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: `${(v % n) / (n - 1) * 100}% ${Math.floor(v / n) / (n - 1) * 100}%` } }))); };
        const move = i => { const ei = s.indexOf(N - 1); if (Math.abs((i % n) - (ei % n)) + Math.abs(((i / n) | 0) - ((ei / n) | 0)) !== 1) return; [s[i], s[ei]] = [s[ei], s[i]]; draw(); if (s.every((v, k) => v === k)) setTimeout(ctx.solved, 300); };
        draw(); h.append(el('p', { class: 'pz-help' }, ctx.t('slideHelp')), board);
      }
    },
    pipes: {
      defaults: () => genPipes(5, Math.floor(Math.random() * 99999) + 1),
      render(h, p, ctx) {
        const cfg = p.config, n = cfg.size, rots = cfg.rots.slice();
        const board = el('div', { class: 'pz-pipes', style: { gridTemplateColumns: `24px repeat(${n},1fr) 24px` } });
        const draw = () => { const f = pipesFlow(cfg, rots); board.innerHTML = '';
          for (let y = 0; y < n; y++) { board.append(el('div', { class: 'pz-pend' }, y === cfg.start ? '💧' : ''));
            for (let x = 0; x < n; x++) { const i = y * n + x; let m = cfg.masks[i]; for (let k = 0; k < rots[i]; k++) m = rot(m);
              board.append(el('button', { class: 'pz-pipe', html: pipeSVG(m, f.wet.has(i)), onclick: () => { rots[i] = (rots[i] + 1) % 4; draw(); } })); }
            board.append(el('div', { class: 'pz-pend' }, y === cfg.end ? '🚰' : '')); }
          if (f.ok) setTimeout(ctx.solved, 400); };
        draw(); h.append(el('p', { class: 'pz-help' }, ctx.t('turnPipes')), board);
      }
    },
    memory: {
      defaults: () => ({ faces: ['🦉', '🔑', '🕯️', '📜', '💎', '🗝️'] }),
      render(h, p, ctx) {
        const cards = shuffle([...(p.config.faces || [])].flatMap(f => [f, f])); const open = [], done = new Set(); let lock = false;
        const board = el('div', { class: 'pz-mem', style: { gridTemplateColumns: `repeat(${Math.ceil(Math.sqrt(cards.length))},1fr)` } });
        const nodes = cards.map((f, i) => el('button', { class: 'pz-card', onclick: () => flip(i) }, el('span', { class: 'front' }, visual(f)), el('span', { class: 'back' }, '?')));
        nodes.forEach(n => board.append(n));
        function flip(i) { if (lock || done.has(i) || open.includes(i)) return; nodes[i].classList.add('up'); open.push(i);
          if (open.length === 2) { lock = true; const [a, b] = open; setTimeout(() => { if (cards[a] === cards[b]) { done.add(a); done.add(b); nodes[a].classList.add('done'); nodes[b].classList.add('done'); }
            else { nodes[a].classList.remove('up'); nodes[b].classList.remove('up'); } open.length = 0; lock = false; if (done.size === cards.length) ctx.solved(); }, 700); } }
        h.append(el('p', { class: 'pz-help' }, ctx.t('memoryHelp')), board);
      }
    },
    itemslot: {
      defaults: () => ({ slots: [] }),
      render(h, p, ctx) {
        const need = p.config.slots || [], placed = need.map(() => null);
        const row = el('div', { class: 'pz-slots' });
        const draw = () => { row.innerHTML = ''; need.forEach((_, i) => { const it = placed[i] && ctx.items[placed[i]];
          row.append(el('button', { class: 'pz-slot' + (it ? ' full' : ''), onclick: () => { const sel = ctx.selectedItem(); if (placed[i]) placed[i] = null; else if (sel && !placed.includes(sel)) placed[i] = sel; draw(); } }, it ? visual(it.icon) : '')); }); };
        draw(); h.append(el('p', { class: 'pz-help' }, ctx.t('slotHelp')), row, submitRow(ctx, () => need.every((id, i) => placed[i] === id) ? (ctx.removeItems(need), ctx.solved()) : ctx.fail()));
      }
    },
    cipher: {
      defaults: () => ({ shift: 3, answer: { en: 'LIBRARY', fr: 'BIBLIOTHEQUE', es: 'BIBLIOTECA' } }),
      render(h, p, ctx) {
        const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', sh = ((p.config.shift || 3) % 26 + 26) % 26, ans = norm(ctx.L(p.config.answer)).replace(/\d/g, '');
        const enc = [...ans].map(c => A[(A.indexOf(c) + sh) % 26]).join(''); let off = 0;
        const wheel = el('div', { class: 'pz-cwheel' });
        const draw = () => { wheel.innerHTML = ''; const outer = el('div', { class: 'pz-crow' }), inner = el('div', { class: 'pz-crow inner' });
          for (let i = 0; i < 26; i++) { outer.append(el('span', {}, A[i])); inner.append(el('span', {}, A[(i - off + 26) % 26])); } wheel.append(outer, inner); };
        draw();
        const inp = el('input', { class: 'pz-input', placeholder: '?', autocomplete: 'off' }); const go = () => norm(inp.value) === ans ? ctx.solved() : ctx.fail();
        inp.addEventListener('keydown', e => e.key === 'Enter' && go());
        h.append(el('div', { class: 'pz-cipher' }, enc), wheel, el('div', { class: 'pz-row' }, el('button', { class: 'btn ghost', onclick: () => { off = (off + 25) % 26; draw(); } }, '◀'), el('button', { class: 'btn ghost', onclick: () => { off = (off + 1) % 26; draw(); } }, '▶')), inp, submitRow(ctx, go));
      }
    },
    dial: {
      defaults: () => ({ numbers: [12, 30, 7], max: 40 }),
      render(h, p, ctx) {
        const max = p.config.max || 40, nums = p.config.numbers || []; let v = 0, entered = [];
        const face = el('div', { class: 'pz-dial' }), knob = el('div', { class: 'pz-knob' }), ind = el('div', { class: 'pz-dialv' }), got = el('div', { class: 'pz-dirout' });
        for (let i = 0; i < max; i += 5) face.append(el('span', { class: 'pz-tick', style: { transform: `rotate(${i / max * 360}deg)` } }, el('b', { style: { transform: `rotate(${-i / max * 360}deg)` } }, String(i))));
        face.append(knob);
        const upd = () => { knob.style.transform = `rotate(${-v / max * 360}deg)`; ind.textContent = v; got.textContent = entered.join(' – ') || '·'; };
        const turn = d => { v = (v + d + max) % max; ctx.beep && ctx.beep(900, 0.02); upd(); };
        upd(); h.append(el('div', { class: 'pz-row wrap' }, face, ind), el('div', { class: 'pz-row' },
          el('button', { class: 'btn ghost', onclick: () => turn(-1) }, '⟲'), el('button', { class: 'btn ghost', onclick: () => turn(1) }, '⟳'),
          el('button', { class: 'btn', onclick: () => { entered.push(v); upd(); if (entered.length === nums.length) { if (entered.every((x, i) => x === nums[i])) ctx.solved(); else { ctx.fail(); entered = []; setTimeout(upd, 300); } } } }, '✔')), got);
      }
    },
    lights: {
      defaults: () => ({ size: 4, presses: [1, 6, 11, 12] }),
      render(h, p, ctx) {
        const n = p.config.size || 4, s = Array(n * n).fill(false);
        const toggle = i => { const x = i % n, y = (i / n) | 0; [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < n && b < n) s[b * n + a] = !s[b * n + a]; }); };
        (p.config.presses || []).forEach(toggle); const init = s.slice();
        const grid = el('div', { class: 'pz-grid', style: { gridTemplateColumns: `repeat(${n},1fr)` } });
        const draw = () => { grid.innerHTML = ''; s.forEach((on, i) => grid.append(el('button', { class: 'pz-cell lamp' + (on ? ' on' : ''), onclick: () => { toggle(i); draw(); if (s.every(x => !x)) setTimeout(ctx.solved, 300); } }))); };
        draw(); h.append(grid, el('div', { class: 'pz-row' }, el('button', { class: 'btn ghost', onclick: () => { init.forEach((v, i) => s[i] = v); draw(); } }, ctx.t('reset'))));
      }
    }
  };
  g.PUZZLES = { TYPES: T, genPipes, el, norm, imgSrc, visual, isImg };
})(window);
