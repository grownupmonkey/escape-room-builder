/* Escape Room Builder – editor UI */
(function (g) {
  const { el } = g.PUZZLES, I = g.I18N, ART = g.ART, S = g.SAMPLES;
  const $ = s => document.querySelector(s);
  const store = {
    list() { try { return JSON.parse(localStorage.getItem('erb-index') || '[]'); } catch (e) { return []; } },
    saveIndex(l) { localStorage.setItem('erb-index', JSON.stringify(l)); },
    load(id) { try { return JSON.parse(localStorage.getItem('erb-game-' + id)); } catch (e) { return null; } },
    save(game) {
      localStorage.setItem('erb-game-' + game.id, JSON.stringify(game));
      const l = store.list().filter(x => x.id !== game.id); l.unshift({ id: game.id, title: game.title, updated: Date.now(), bg: firstBg(game) }); store.saveIndex(l);
    },
    remove(id) { localStorage.removeItem('erb-game-' + id); store.saveIndex(store.list().filter(x => x.id !== id)); }
  };
  const firstBg = gm => { const s = gm.scenes && gm.scenes[0]; return s && s.bg && s.bg.type === 'preset' ? s.bg.value : 'blank'; };

  let UI = localStorage.getItem('erb-ui') || (navigator.language || 'en').slice(0, 2); if (!I.LANGS.includes(UI)) UI = 'en';
  let CL = 'en'; // content (editing) language
  let game = null, tab = 'scenes', sceneId = null, selObj = null, selPuzzle = null, saveTimer = 0, studio = null;
  const t = k => I.t(UI, k), L = f => I.L(f, CL, 'en');

  /* ---------- generic widgets ---------- */
  function dirty() { clearTimeout(saveTimer); const s = $('#saveState'); if (s) s.textContent = '…'; saveTimer = setTimeout(save, 700); }
  function save() { if (!game) return; try { store.save(game); const s = $('#saveState'); if (s) s.textContent = '✔ ' + t('saved'); } catch (e) { alert('Storage full: ' + e.message + '\nExport your game file and remove large images.'); } }
  /* localized text field bound to obj[key][CL] */
  function LF(obj, key, opts = {}) {
    if (typeof obj[key] === 'string') obj[key] = { en: obj[key] };
    const cur = (obj[key] || {})[CL] || '';
    const ph = CL !== 'en' && obj[key] && obj[key].en ? 'EN: ' + obj[key].en : (opts.placeholder || '');
    const inp = el(opts.multi ? 'textarea' : 'input', { class: 'inp' + (opts.multi ? ' multi' : '') + (!cur && game.languages.includes(CL) && Object.values(obj[key] || {}).some(Boolean) ? ' missing' : ''), placeholder: ph, rows: opts.rows || 3 });
    inp.value = cur;
    inp.addEventListener('input', () => { if (!obj[key] || typeof obj[key] !== 'object') obj[key] = {}; obj[key][CL] = inp.value; inp.classList.toggle('missing', !inp.value); opts.onChange && opts.onChange(); dirty(); });
    return el('div', { class: 'lf' }, inp, el('span', { class: 'lf-badge', title: t('contentLang') }, CL.toUpperCase()));
  }
  function field(label, ...kids) { return el('label', { class: 'field' }, el('span', { class: 'flabel' }, label), ...kids); }
  function input(obj, key, attrs = {}, onChange) {
    const i = el('input', Object.assign({ class: 'inp' }, attrs)); i.value = obj[key] ?? '';
    i.addEventListener(attrs.type === 'checkbox' ? 'change' : 'input', () => { obj[key] = attrs.type === 'number' ? Number(i.value) : attrs.type === 'checkbox' ? i.checked : i.value; onChange && onChange(); dirty(); });
    if (attrs.type === 'checkbox') i.checked = !!obj[key]; return i;
  }
  function select(obj, key, options, onChange) {
    const s = el('select', { class: 'inp' }); options.forEach(([v, lab]) => s.append(el('option', { value: v }, lab))); s.value = obj[key] ?? '';
    s.addEventListener('change', () => { obj[key] = s.value; onChange && onChange(); dirty(); }); return s;
  }
  const sceneOpts = () => game.scenes.map(s => [s.id, L(s.name) || s.id]);
  const puzzleOpts = () => game.puzzles.map(p => [p.id, (L(p.title) || I.PUZZLE_NAMES[p.type][UI]) + ' · ' + I.PUZZLE_NAMES[p.type][UI]]);
  const itemOpts = () => game.items.map(i => [i.id, (i.icon && !g.PUZZLES.isImg(i.icon) ? i.icon + ' ' : '') + (L(i.name) || i.id)]);
  function allFlags() {
    const f = new Set(); const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk);
      if ((o.type === 'flag' || o.type === 'unflag') && o.flag) f.add(o.flag); if (o.showIf) f.add(o.showIf); if (o.hideIf) f.add(o.hideIf);
      if ((o.type === 'flag' || o.type === 'notflag') && o.value) f.add(o.value); Object.values(o).forEach(walk); }; walk(game); return [...f].filter(Boolean);
  }
  function flagInput(obj, key, onChange) {
    const id = 'fl' + Math.random().toString(36).slice(2); const i = input(obj, key, { list: id, placeholder: t('flagName') }, onChange);
    return el('span', {}, i, el('datalist', { id }, ...allFlags().map(f => el('option', { value: f }))));
  }
  function modal(title, body, buttons = []) {
    const ov = el('div', { class: 'b-overlay' }); const close = () => ov.remove();
    ov.append(el('div', { class: 'b-modal' }, el('div', { class: 'b-mhead' }, el('h3', {}, title), el('button', { class: 'icon-btn', onclick: close }, '✕')), body,
      buttons.length ? el('div', { class: 'b-mfoot' }, ...buttons.map(b => el('button', { class: 'btn ' + (b.cls || ''), onclick: () => { if (b.onclick() !== false) close(); } }, b.label))) : null));
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); }); document.body.append(ov); return close;
  }
  function iconPreview(icon, cls = 'ico') { return g.PUZZLES.visual(icon, cls); }
  function readImage(file, maxDim = 1600) {
    return new Promise(res => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => {
      const s = Math.min(1, maxDim / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.86)); }; img.src = r.result; }; r.readAsDataURL(file); });
  }
  function pickFile(accept, cb) { const f = el('input', { type: 'file', accept }); f.onchange = () => f.files[0] && cb(f.files[0]); f.click(); }

  /* art library picker: props, emoji, uploads */
  function iconPicker(cb, opts = {}) {
    const body = el('div', { class: 'picker' }); let close;
    const tabs = el('div', { class: 'ptabs' }); const grid = el('div', { class: 'pgrid' });
    const show = which => { grid.innerHTML = ''; tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === which));
      if (which === 'props') Object.entries(ART.PROPS).forEach(([k, p]) => grid.append(el('button', { class: 'pcell', title: L(p.name), onclick: () => { close(); cb(k, p); } }, el('img', { src: ART.propURL(k) }), el('small', {}, I.L(p.name, UI)))));
      if (which === 'emoji') ART.emojiList(ART.EMOJI.objects + ART.EMOJI.arrows).forEach(e => grid.append(el('button', { class: 'pcell emo', onclick: () => { close(); cb(e); } }, e)));
      if (which === 'up') { grid.append(el('button', { class: 'pcell add', onclick: () => pickFile('image/*', async f => { const d = await readImage(f, 900); (game.uploads = game.uploads || []).push(d); dirty(); close(); cb(d); }) }, '＋', el('small', {}, t('uploadImage'))));
        (game.uploads || []).forEach(u => grid.append(el('button', { class: 'pcell', onclick: () => { close(); cb(u); } }, el('img', { src: u })))); }
    };
    [['props', t('props')], ['emoji', t('emoji')], ['up', t('uploads')]].forEach(([k, lab]) => tabs.append(el('button', { 'data-k': k, onclick: () => show(k) }, lab)));
    body.append(tabs, grid); show(opts.start || 'props'); close = modal(t('objLibrary'), body);
  }

  /* ---------- action list editor ---------- */
  const ACTIONS = ['message', 'goto', 'puzzle', 'give', 'take', 'flag', 'unflag', 'dialogue', 'sound', 'addTime', 'win'];
  const aLabel = a => t('a' + a[0].toUpperCase() + a.slice(1));
  function actionList(list, rerender) {
    const box = el('div', { class: 'actions' });
    const draw = () => {
      box.innerHTML = '';
      list.forEach((a, i) => {
        const row = el('div', { class: 'action' });
        const typeSel = el('select', { class: 'inp small' }, ...ACTIONS.map(k => el('option', { value: k }, aLabel(k)))); typeSel.value = a.type;
        typeSel.onchange = () => { for (const k in a) delete a[k]; a.type = typeSel.value; if (a.type === 'dialogue') a.lines = [{ speaker: 'guide', text: {} }]; dirty(); draw(); };
        const ctl = el('div', { class: 'action-ctl' },
          el('button', { class: 'icon-btn', title: t('moveUp'), onclick: () => { if (i) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; dirty(); draw(); } } }, '↑'),
          el('button', { class: 'icon-btn', title: t('del'), onclick: () => { list.splice(i, 1); dirty(); draw(); } }, '🗑'));
        const body = el('div', { class: 'action-body' });
        if (a.type === 'message') body.append(LF(a, 'text', { multi: true, rows: 2 }));
        if (a.type === 'goto') body.append(select(a, 'scene', [['', t('none2')], ...sceneOpts()], () => tab === 'map' && rerender && rerender()));
        if (a.type === 'puzzle') body.append(select(a, 'puzzle', [['', t('none2')], ...puzzleOpts()]), a.puzzle ? el('button', { class: 'linkish', onclick: () => { selPuzzle = a.puzzle; setTab('puzzles'); } }, '✎') : null);
        if (a.type === 'give' || a.type === 'take') body.append(select(a, 'item', [['', t('none2')], ...itemOpts()]));
        if (a.type === 'flag' || a.type === 'unflag') body.append(flagInput(a, 'flag'));
        if (a.type === 'sound') body.append(select(a, 'sound', ['click', 'pickup', 'success', 'fail', 'unlock', 'creak', 'magic'].map(s => [s, s])));
        if (a.type === 'addTime') body.append(input(a, 'seconds', { type: 'number', step: 10 }));
        if (a.type === 'dialogue') body.append(dialogueEditor(a.lines = a.lines || []));
        row.append(el('div', { class: 'action-head' }, el('span', { class: 'num' }, i + 1), typeSel, ctl), body); box.append(row);
      });
      box.append(el('button', { class: 'btn small ghost', onclick: () => { list.push({ type: 'message', text: {} }); dirty(); draw(); } }, t('addAction')));
    };
    draw(); return box;
  }
  function dialogueEditor(lines) {
    const box = el('div', { class: 'dlg' });
    const draw = () => { box.innerHTML = '';
      lines.forEach((ln, i) => { const head = el('div', { class: 'dlg-head' }, select(ln, 'speaker', [['guide', '🧙 ' + t('guide')], ['narrator', '📜 ' + t('narrator')], ['npc', '🙂 ' + t('npc')]], draw),
          ln.speaker === 'npc' ? el('button', { class: 'icon-btn', onclick: () => iconPicker(v => { ln.icon = v; dirty(); draw(); }, { start: 'emoji' }) }, iconPreview(ln.icon || '🙂', 'ico sm')) : null,
          ln.speaker === 'npc' ? LF(ln, 'name', { placeholder: t('name') }) : null,
          el('button', { class: 'icon-btn', onclick: () => { if (i) { [lines[i - 1], lines[i]] = [lines[i], lines[i - 1]]; dirty(); draw(); } } }, '↑'),
          el('button', { class: 'icon-btn', onclick: () => { lines.splice(i, 1); dirty(); draw(); } }, '🗑'));
        box.append(el('div', { class: 'dlg-line' }, head, LF(ln, 'text', { multi: true, rows: 2 }))); });
      box.append(el('button', { class: 'btn small ghost', onclick: () => { lines.push({ speaker: 'guide', text: {} }); dirty(); draw(); } }, t('addLine')));
    };
    draw(); return box;
  }
  function conditionEditor(o, redraw) {
    o.condition = o.condition || { type: 'none' }; const c = o.condition;
    const wrap = el('div', {});
    const draw = () => { wrap.innerHTML = '';
      wrap.append(select(c, 'type', [['none', t('none')], ['item', t('hasItem')], ['flag', t('hasFlag')], ['notflag', t('notFlag')], ['solved', t('solved')]], draw));
      if (c.type === 'item') wrap.append(select(c, 'value', [['', t('none2')], ...itemOpts()]), el('label', { class: 'check' }, input(o, 'consume', { type: 'checkbox' }), t('consume')));
      if (c.type === 'flag' || c.type === 'notflag') wrap.append(flagInput(c, 'value'));
      if (c.type === 'solved') wrap.append(select(c, 'value', [['', t('none2')], ...puzzleOpts()]));
      if (c.type !== 'none') wrap.append(field(t('lockedText'), LF(o, 'lockedText', { multi: true, rows: 2 })));
    }; draw(); return wrap;
  }

  /* ---------- HOME ---------- */
  function home() {
    if (studio) { studio.dispose(); studio = null; }
    game = null; document.body.className = 'view-home'; const app = $('#app'); app.innerHTML = '';
    const list = store.list();
    app.append(el('header', { class: 'home-head' }, el('div', { class: 'brand' }, el('span', { class: 'logo' }, '🗝️'), el('h1', {}, t('appName'))), uiLangPicker()),
      el('section', { class: 'home-hero' },
        el('div', { class: 'hero-actions' },
          el('button', { class: 'card-btn', onclick: () => openGame(S.blankGame(), true) }, el('b', {}, '＋'), t('blank')),
          el('button', { class: 'card-btn', onclick: () => openGame(S.sampleGame(), true) }, el('b', {}, '🏫'), t('sample')),
          el('button', { class: 'card-btn', onclick: wizard }, el('b', {}, '🪄'), t('wizard')),
          el('button', { class: 'card-btn', onclick: () => pickFile('.json,application/json', f => f.text().then(tx => { try { const gm = JSON.parse(tx); gm.id = S.uid('game'); openGame(gm, true); } catch (e) { alert(e.message); } })) }, el('b', {}, '📂'), t('importJson'))),
        el('div', { class: 'hero-guide', id: 'heroGuide' })),
      el('h2', { class: 'section-title' }, t('myGames')),
      el('div', { class: 'game-grid' }, ...list.map(it => el('div', { class: 'game-card' },
        el('div', { class: 'thumb', style: { backgroundImage: `url("${ART.bgURL(it.bg || 'blank')}")` }, onclick: () => openGame(store.load(it.id)) }),
        el('div', { class: 'gc-body' }, el('b', {}, I.L(it.title, UI)), el('small', {}, new Date(it.updated).toLocaleString(UI)),
          el('div', { class: 'gc-actions' }, el('button', { class: 'btn small primary', onclick: () => openGame(store.load(it.id)) }, t('openGame')),
            el('button', { class: 'btn small', onclick: () => { const c = store.load(it.id); c.id = S.uid('game'); c.title = Object.fromEntries(Object.entries(c.title).map(([k, v]) => [k, v + ' (2)'])); store.save(c); home(); } }, t('duplicate')),
            el('button', { class: 'btn small ghost', onclick: () => { if (confirm(t('confirmDelete'))) { store.remove(it.id); home(); } } }, t('del'))))))));
    const hg = $('#heroGuide'); const mount = () => { if (g.Guide3D && hg.isConnected && !studio) studio = g.Guide3D.createGuide(hg, {}); };
    g.Guide3D ? mount() : g.addEventListener('guide3d-ready', mount, { once: true });
  }
  function uiLangPicker() {
    return el('div', { class: 'ui-lang' }, el('span', {}, '🌐'), ...I.LANGS.map(l => el('button', { class: 'chip' + (l === UI ? ' on' : ''), onclick: () => { UI = l; localStorage.setItem('erb-ui', l); game ? editor() : home(); } }, I.LANG_NAMES[l])));
  }
  function wizard() {
    const opt = { setting: 'castle', count: 3, types: ['combination', 'jigsaw', 'word'] };
    const types = el('div', { class: 'type-grid' }, ...Object.keys(g.PUZZLES.TYPES).filter(k => k !== 'itemslot').map(k => el('label', { class: 'check' },
      (() => { const c = el('input', { type: 'checkbox' }); c.checked = opt.types.includes(k); c.onchange = () => { opt.types = c.checked ? [...opt.types, k] : opt.types.filter(x => x !== k); }; return c; })(), I.PUZZLE_NAMES[k][UI])));
    const sets = el('div', { class: 'bg-grid' }); const drawSets = () => { sets.innerHTML = ''; Object.entries(ART.BACKGROUNDS).filter(([k]) => k !== 'blank').forEach(([k, b]) => sets.append(el('button', { class: 'bg-cell' + (opt.setting === k ? ' on' : ''), onclick: () => { opt.setting = k; drawSets(); } }, el('img', { src: ART.bgURL(k) }), el('small', {}, I.L(b.name, UI))))); };
    drawSets();
    modal('🪄 ' + t('wizard'), el('div', { class: 'wiz' }, field(t('wizTheme'), sets), field(t('wizRooms'), input(opt, 'count', { type: 'number', min: 1, max: 8 })), field(t('wizPuzzles'), types)),
      [{ label: t('cancel'), cls: 'ghost', onclick: () => { } }, { label: t('create'), cls: 'primary', onclick: () => { openGame(S.wizardGame({ ...opt, count: Math.max(1, Math.min(8, opt.count || 3)), types: opt.types.length ? opt.types : ['combination'] }), true); } }]);
  }

  /* ---------- EDITOR ---------- */
  function openGame(gm, isNew) {
    if (!gm) return; if (studio) { studio.dispose(); studio = null; }
    game = gm; game.languages = game.languages && game.languages.length ? game.languages : ['en'];
    CL = game.languages.includes(UI) ? UI : game.defaultLang || 'en';
    sceneId = game.startScene || (game.scenes[0] && game.scenes[0].id); selObj = null; selPuzzle = null; tab = 'scenes';
    if (isNew) save(); editor(); history.replaceState(null, '', '#edit=' + game.id);
  }
  const TABS = [['scenes', '🖼️'], ['puzzles', '🧩'], ['items', '🎒'], ['story', '📜'], ['map', '🗺️'], ['translate', '🌐'], ['settings', '⚙️'], ['guide', '🧙']];
  function setTab(k) { tab = k; editor(); }
  function editor() {
    if (studio) { studio.dispose(); studio = null; }
    document.body.className = 'view-editor'; const app = $('#app'); app.innerHTML = '';
    const clSel = el('select', { class: 'inp small', onchange: e => { CL = e.target.value; editor(); } }, ...I.LANGS.map(l => el('option', { value: l }, I.LANG_NAMES[l] + (game.languages.includes(l) ? '' : ' ✕'))));
    clSel.value = CL;
    const exportMenu = el('div', { class: 'menu' }, el('button', { class: 'btn', onclick: e => e.currentTarget.parentNode.classList.toggle('open') }, '⬇ ' + t('export') + ' ▾'),
      el('div', { class: 'menu-pop' }, el('button', { onclick: exportHTML }, '📄 ' + t('exportHtml')), el('button', { onclick: exportJSON }, '💾 ' + t('exportJson')), el('button', { onclick: shareLink }, '🔗 ' + t('shareLink'))));
    app.append(el('header', { class: 'topbar' },
      el('button', { class: 'btn ghost', onclick: () => { save(); history.replaceState(null, '', '#'); home(); } }, '⌂ ' + t('home')),
      el('div', { class: 'title-wrap' }, LF(game, 'title', { onChange: () => { } })),
      el('nav', { class: 'tabs' }, ...TABS.map(([k, ic]) => el('button', { class: tab === k ? 'on' : '', onclick: () => setTab(k) }, ic + ' ' + t('tab' + k[0].toUpperCase() + k.slice(1))))),
      el('div', { class: 'grow' }),
      el('label', { class: 'mini' }, t('contentLang'), clSel),
      el('span', { id: 'saveState', class: 'save-state' }, '✔ ' + t('saved')),
      el('button', { class: 'btn primary', onclick: () => playTest() }, '▶ ' + t('play')), exportMenu, uiLangPicker()));
    const main = el('main', { class: 'main tab-' + tab }); app.append(main);
    ({ scenes: tabScenes, puzzles: tabPuzzles, items: tabItems, story: tabStory, map: tabMap, translate: tabTranslate, settings: tabSettings, guide: tabGuide })[tab](main);
  }

  /* ----- Scenes tab ----- */
  function tabScenes(main) {
    if (!game.scenes.find(s => s.id === sceneId)) sceneId = game.scenes[0] && game.scenes[0].id;
    const scene = game.scenes.find(s => s.id === sceneId);
    // rooms tree
    const tree = el('aside', { class: 'panel tree' }, el('div', { class: 'panel-head' }, el('b', {}, t('rooms')), el('button', { class: 'btn small', onclick: () => { game.rooms.push({ id: S.uid('room'), name: { [CL]: t('room') + ' ' + (game.rooms.length + 1) } }); dirty(); editor(); } }, t('addRoom'))));
    game.rooms.forEach((r, ri) => {
      const scs = game.scenes.filter(s => s.roomId === r.id || (!game.rooms.find(x => x.id === s.roomId) && ri === 0));
      const roomEl = el('div', { class: 'room' }, el('div', { class: 'room-head' }, '📁 ', LF(r, 'name'),
        el('button', { class: 'icon-btn', title: t('moveUp'), onclick: () => { if (ri) { [game.rooms[ri - 1], game.rooms[ri]] = [game.rooms[ri], game.rooms[ri - 1]]; dirty(); editor(); } } }, '↑'),
        el('button', { class: 'icon-btn', title: t('addScene'), onclick: () => addScene(r.id) }, '＋'),
        game.rooms.length > 1 ? el('button', { class: 'icon-btn', onclick: () => { if (!confirm(t('confirmDelete'))) return; const other = game.rooms.find(x => x !== r); game.scenes.forEach(s => s.roomId === r.id && (s.roomId = other.id)); game.rooms.splice(ri, 1); dirty(); editor(); } }, '🗑') : null));
      scs.forEach(s => { const it = el('div', { class: 'scene-item' + (s.id === sceneId ? ' on' : ''), draggable: 'true', onclick: () => { sceneId = s.id; selObj = null; editor(); } },
          el('img', { src: s.bg && s.bg.type === 'image' ? s.bg.value : ART.bgURL(s.bg && s.bg.value) }), el('span', {}, (game.startScene === s.id ? '🏁 ' : '') + (L(s.name) || '—')));
        it.addEventListener('dragstart', e => e.dataTransfer.setData('text', s.id));
        it.addEventListener('dragover', e => e.preventDefault());
        it.addEventListener('drop', e => { e.preventDefault(); const from = game.scenes.findIndex(x => x.id === e.dataTransfer.getData('text')); if (from < 0) return; const [m] = game.scenes.splice(from, 1); m.roomId = s.roomId; game.scenes.splice(game.scenes.indexOf(s), 0, m); dirty(); editor(); });
        it.addEventListener('contextmenu', e => { e.preventDefault(); const n = prompt(t('rename'), L(s.name)); if (n != null) { s.name = s.name || {}; s.name[CL] = n; dirty(); editor(); } });
        roomEl.append(it); });
      roomEl.addEventListener('dragover', e => e.preventDefault());
      roomEl.addEventListener('drop', e => { const s = game.scenes.find(x => x.id === e.dataTransfer.getData('text')); if (s && s.roomId !== r.id) { s.roomId = r.id; dirty(); editor(); } });
      tree.append(roomEl);
    });
    main.append(tree);
    if (!scene) { main.append(el('div', { class: 'empty' }, el('button', { class: 'btn primary', onclick: () => addScene(game.rooms[0].id) }, t('addScene')))); return; }

    // stage
    const stage = el('div', { class: 'er-stage edit-stage' }); const stageWrap = el('div', { class: 'stage-wrap' }, stage);
    const toolbar = el('div', { class: 'stage-tools' },
      el('button', { class: 'btn small primary', onclick: () => iconPicker((icon, prop) => addObject(scene, icon, prop)) }, t('addObject')),
      el('button', { class: 'btn small', onclick: () => addObject(scene, '➡️', null, { arrow: true, w: 5, x: 92, y: 60 }) }, t('addArrow')),
      el('button', { class: 'btn small', onclick: () => bgPicker(scene) }, '🖼 ' + t('background')),
      el('div', { class: 'grow' }), el('span', { class: 'muted' }, L(scene.name)),
      el('button', { class: 'btn small ghost', onclick: () => playTest(scene.id) }, '▶ ' + t('scene')));
    const drawStage = () => {
      stage.innerHTML = ''; stage.append(el('img', { class: 'er-bg', src: scene.bg && scene.bg.type === 'image' ? scene.bg.value : ART.bgURL(scene.bg && scene.bg.value), draggable: 'false' }));
      scene.objects.forEach(o => { const n = g.ENGINE.objectNode(Object.assign({}, o, { showLabel: false }), L, null); n.classList.add('edit');
        if (selObj === o.id) { n.classList.add('sel'); n.append(el('div', { class: 'rs-handle' })); }
        if (o.showIf || o.hideIf || (o.condition && o.condition.type !== 'none')) n.append(el('span', { class: 'obj-badge' }, o.condition && o.condition.type !== 'none' ? '🔒' : '👁'));
        n.addEventListener('pointerdown', e => dragObj(e, o, n, stage)); stage.append(n); });
    };
    stage.addEventListener('pointerdown', e => { if (e.target === stage || e.target.classList.contains('er-bg')) { selObj = null; drawStage(); drawInspector(); } });
    const inspector = el('aside', { class: 'panel inspector' });
    const drawInspector = () => { inspector.innerHTML = ''; const o = scene.objects.find(x => x.id === selObj); o ? objectInspector(inspector, scene, o, drawStage, drawInspector) : sceneInspector(inspector, scene); };
    main.append(el('section', { class: 'stage-col' }, toolbar, stageWrap, el('p', { class: 'muted tip' }, '↔ ' + t('drag') + ' · Del · ← ↑ → ↓')), inspector);
    drawStage(); drawInspector();
    document.onkeydown = e => {
      if (tab !== 'scenes' || !selObj || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      const o = scene.objects.find(x => x.id === selObj); if (!o) return;
      const d = e.shiftKey ? 5 : 0.5;
      if (e.key === 'Delete' || e.key === 'Backspace') { scene.objects = scene.objects.filter(x => x !== o); selObj = null; }
      else if (e.key.startsWith('Arrow')) { o.x += e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0; o.y += e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0; }
      else return; e.preventDefault(); dirty(); drawStage(); drawInspector();
    };
  }
  function dragObj(e, o, n, stage) {
    e.preventDefault(); e.stopPropagation(); const resize = e.target.classList.contains('rs-handle');
    if (selObj !== o.id) { selObj = o.id; editor(); return; }
    const r = stage.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, ox = o.x, oy = o.y, ow = o.w;
    const mv = ev => { const dx = (ev.clientX - sx) / r.width * 100, dy = (ev.clientY - sy) / r.height * 100;
      if (resize) o.w = Math.max(2, Math.min(80, ow + dx * 2)); else { o.x = Math.round(Math.max(0, Math.min(100, ox + dx)) * 10) / 10; o.y = Math.round(Math.max(2, Math.min(102, oy + dy)) * 10) / 10; }
      n.style.left = o.x + '%'; n.style.top = o.y + '%'; n.style.width = o.w + '%'; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); dirty(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  function addScene(roomId) {
    const s = { id: S.uid('scene'), roomId, name: { [CL]: t('scene') + ' ' + (game.scenes.length + 1) }, bg: { type: 'preset', value: 'blank' }, objects: [], onEnter: [], hint: {}, mapX: 120 + game.scenes.length * 60, mapY: 300 };
    game.scenes.push(s); if (!game.startScene) game.startScene = s.id; sceneId = s.id; selObj = null; dirty(); editor();
  }
  function addObject(scene, icon, prop, extra = {}) {
    const ground = prop ? prop.ground : 'floor';
    const o = Object.assign({ id: S.uid('o'), icon, label: prop ? { ...prop.name } : {}, x: 50, y: ground === 'wall' ? 40 : 90, w: prop ? 14 : 8, ground, actions: [], condition: { type: 'none' }, z: 1 }, extra);
    scene.objects.push(o); selObj = o.id; dirty(); editor();
  }
  function bgPicker(scene) {
    const grid = el('div', { class: 'bg-grid' }); let close;
    grid.append(el('button', { class: 'bg-cell add', onclick: () => pickFile('image/*', async f => { scene.bg = { type: 'image', value: await readImage(f) }; dirty(); close(); editor(); }) }, '＋', el('small', {}, t('uploadImage'))));
    Object.entries(ART.BACKGROUNDS).forEach(([k, b]) => grid.append(el('button', { class: 'bg-cell' + (scene.bg && scene.bg.value === k ? ' on' : ''), onclick: () => { scene.bg = { type: 'preset', value: k }; dirty(); close(); editor(); } }, el('img', { src: ART.bgURL(k) }), el('small', {}, I.L(b.name, UI)))));
    close = modal(t('background'), grid);
  }
  function objectInspector(box, scene, o, drawStage, redraw) {
    if (o.shadow === undefined) o.shadow = !o.arrow && o.ground !== 'wall';
    box.append(el('div', { class: 'panel-head' }, el('b', {}, t('inspector')), el('div', {},
      el('button', { class: 'icon-btn', title: t('dupObj'), onclick: () => { const c = JSON.parse(JSON.stringify(o)); c.id = S.uid('o'); c.x += 4; scene.objects.push(c); selObj = c.id; dirty(); editor(); } }, '⧉'),
      el('button', { class: 'icon-btn', title: t('deleteObj'), onclick: () => { scene.objects = scene.objects.filter(x => x !== o); selObj = null; dirty(); editor(); } }, '🗑'))));
    box.append(
      field(t('icon'), el('div', { class: 'row' }, el('button', { class: 'icon-pick', onclick: () => iconPicker((ic, p) => { o.icon = ic; if (p) o.ground = p.ground; dirty(); drawStage(); redraw(); }) }, iconPreview(o.icon)),
        el('label', { class: 'check' }, input(o, 'showLabel', { type: 'checkbox' }), t('label')), el('label', { class: 'check' }, input(o, 'hotspot', { type: 'checkbox' }, drawStage), 'Hotspot'))),
      field(t('label'), LF(o, 'label')),
      field(t('size') + ' / ' + t('layer'), el('div', { class: 'row' }, input(o, 'w', { type: 'range', min: 2, max: 80, step: 0.5 }, drawStage), input(o, 'z', { type: 'number', min: 0, max: 20, style: 'width:60px' }, drawStage))),
      el('div', { class: 'row' }, el('label', { class: 'check' }, input(o, 'shadow', { type: 'checkbox' }, drawStage), 'Shadow'), el('label', { class: 'check' }, input(o, 'once', { type: 'checkbox' }), '1× (pick up)')),
      el('h4', {}, t('condition')), conditionEditor(o),
      el('h4', {}, t('onClick') + ' → ' + t('actions')), actionList(o.actions = o.actions || []),
      el('h4', {}, t('visibility')), field(t('showIf'), flagInput(o, 'showIf')), field(t('hideIf'), flagInput(o, 'hideIf')));
  }
  function sceneInspector(box, scene) {
    box.append(el('div', { class: 'panel-head' }, el('b', {}, t('scene')), el('div', {},
      el('button', { class: 'icon-btn', title: t('duplicate'), onclick: () => { const c = JSON.parse(JSON.stringify(scene)); c.id = S.uid('scene'); c.objects.forEach(o => o.id = S.uid('o')); game.scenes.push(c); sceneId = c.id; dirty(); editor(); } }, '⧉'),
      game.scenes.length > 1 ? el('button', { class: 'icon-btn', onclick: () => { if (!confirm(t('confirmDelete'))) return; game.scenes = game.scenes.filter(x => x !== scene); if (game.startScene === scene.id) game.startScene = game.scenes[0].id; dirty(); editor(); } }, '🗑') : null)),
      el('p', { class: 'muted' }, t('selectSomething')),
      field(t('name'), LF(scene, 'name')), field(t('room'), select(scene, 'roomId', game.rooms.map(r => [r.id, L(r.name) || r.id]), editor)),
      el('label', { class: 'check' }, (() => { const c = el('input', { type: 'checkbox' }); c.checked = game.startScene === scene.id; c.onchange = () => { game.startScene = scene.id; dirty(); editor(); }; return c; })(), '🏁 ' + t('startScene')),
      field('💡 ' + t('hint'), LF(scene, 'hint', { multi: true, rows: 2 })),
      el('h4', {}, t('onEnter')), actionList(scene.onEnter = scene.onEnter || []));
  }

  /* ----- Puzzles tab ----- */
  function tabPuzzles(main) {
    const list = el('aside', { class: 'panel tree' }, el('div', { class: 'panel-head' }, el('b', {}, t('puzzles'))));
    const addSel = el('select', { class: 'inp small' }, el('option', { value: '' }, t('addPuzzle')), ...Object.keys(g.PUZZLES.TYPES).map(k => el('option', { value: k }, I.PUZZLE_NAMES[k][UI])));
    addSel.onchange = () => { const k = addSel.value; if (!k) return; const p = { id: S.uid('pz'), type: k, title: { ...I.PUZZLE_NAMES[k] }, prompt: {}, hint: {}, config: g.PUZZLES.TYPES[k].defaults(), onSolve: [] }; game.puzzles.push(p); selPuzzle = p.id; dirty(); editor(); };
    list.append(addSel);
    game.puzzles.forEach(p => list.append(el('div', { class: 'scene-item' + (p.id === selPuzzle ? ' on' : ''), onclick: () => { selPuzzle = p.id; editor(); } }, el('span', { class: 'pz-type' }, typeIcon(p.type)), el('span', {}, L(p.title) || I.PUZZLE_NAMES[p.type][UI]))));
    main.append(list);
    const p = game.puzzles.find(x => x.id === selPuzzle) || game.puzzles[0];
    if (!p) { main.append(el('div', { class: 'empty' }, el('p', {}, '🧩'), addSel.cloneNode(true))); main.querySelector('.empty select').onchange = addSel.onchange; return; }
    selPuzzle = p.id;
    const used = []; game.scenes.forEach(s => s.objects.forEach(o => (o.actions || []).forEach(a => a.type === 'puzzle' && a.puzzle === p.id && used.push(L(s.name) + ' › ' + (L(o.label) || o.icon)))));
    const ed = el('section', { class: 'panel form wide' },
      el('div', { class: 'panel-head' }, el('b', {}, typeIcon(p.type) + ' ' + I.PUZZLE_NAMES[p.type][UI]), el('div', {},
        el('button', { class: 'btn small primary', onclick: () => testPuzzle(p) }, '▶ ' + t('testPuzzle')),
        el('button', { class: 'icon-btn', onclick: () => { const c = JSON.parse(JSON.stringify(p)); c.id = S.uid('pz'); game.puzzles.push(c); selPuzzle = c.id; dirty(); editor(); } }, '⧉'),
        el('button', { class: 'icon-btn', onclick: () => { if (!confirm(t('confirmDelete'))) return; game.puzzles = game.puzzles.filter(x => x !== p); selPuzzle = null; dirty(); editor(); } }, '🗑'))),
      used.length ? el('p', { class: 'muted' }, '📍 ' + used.join(' · ')) : el('p', { class: 'warn' }, '⚠ ' + t('aPuzzle') + ': —'),
      field(t('title'), LF(p, 'title')), field(t('prompt'), LF(p, 'prompt', { multi: true, rows: 2 })), field('💡 ' + t('hint'), LF(p, 'hint', { multi: true, rows: 2 })),
      el('h4', {}, '⚙ ' + t('type')), configEditor(p),
      el('h4', {}, '✔ ' + t('onSolve')), actionList(p.onSolve = p.onSolve || []));
    main.append(ed);
  }
  const typeIcon = k => ({ combination: '🔢', word: '🔤', directional: '🧭', choice: '🖼️', pattern: '▦', sequence: '🎵', wires: '🔌', jigsaw: '🧩', slider: '🔳', pipes: '🚰', memory: '🃏', itemslot: '🎒', cipher: '🔐', dial: '🎛️', lights: '💡' })[k] || '🧩';
  function configEditor(p) {
    const c = p.config, box = el('div', { class: 'config' }), redraw = () => { box.replaceWith(configEditor(p)); };
    switch (p.type) {
      case 'combination': box.append(field(t('code'), input(c, 'code', { inputmode: 'numeric', maxlength: 8 }))); break;
      case 'word': box.append(field(t('answer'), LF(c, 'answer'))); break;
      case 'cipher': box.append(field(t('answer'), LF(c, 'answer')), field('Shift', input(c, 'shift', { type: 'number', min: 1, max: 25 }))); break;
      case 'directional': box.append(field(t('directions') + ' (U D L R)', input(c, 'sequence', { style: 'text-transform:uppercase' }))); break;
      case 'dial': { const o = { v: (c.numbers || []).join(', ') }; box.append(field(t('code') + ' (0–' + (c.max - 1) + ')', input(o, 'v', {}, () => { c.numbers = o.v.split(/[ ,]+/).map(Number).filter(n => !isNaN(n)); })), field('Max', input(c, 'max', { type: 'number', min: 10, max: 100 }))); break; }
      case 'choice': (c.options = c.options || []).forEach((op, i) => box.append(el('div', { class: 'opt-row' },
        el('button', { class: 'icon-pick sm', onclick: () => iconPicker(v => { op.image = v; dirty(); redraw(); }, { start: 'emoji' }) }, iconPreview(op.image || '❔', 'ico sm')), LF(op, 'text'),
        el('label', { class: 'check' }, input(op, 'correct', { type: 'checkbox' }), t('correct')), el('button', { class: 'icon-btn', onclick: () => { c.options.splice(i, 1); dirty(); redraw(); } }, '🗑'))));
        box.append(el('button', { class: 'btn small ghost', onclick: () => { c.options.push({ text: {}, image: '', correct: false }); dirty(); redraw(); } }, t('addOption'))); break;
      case 'pattern': case 'lights': {
        const key = p.type === 'pattern' ? 'cells' : 'presses'; c[key] = c[key] || [];
        box.append(field(t('gridSize'), input(c, 'size', { type: 'number', min: 2, max: 7 }, redraw)), el('p', { class: 'muted' }, t('clickCells')));
        const grid = el('div', { class: 'pz-grid mini', style: { gridTemplateColumns: `repeat(${c.size},1fr)` } });
        for (let i = 0; i < c.size * c.size; i++) grid.append(el('button', { class: 'pz-cell' + (c[key].includes(i) ? ' on' : ''), onclick: e => { const k = c[key].indexOf(i); k >= 0 ? c[key].splice(k, 1) : c[key].push(i); e.target.classList.toggle('on'); dirty(); } }));
        box.append(grid); if (p.type === 'pattern') box.append(el('label', { class: 'check' }, input(c, 'showTarget', { type: 'checkbox' }), t('showTarget'))); break; }
      case 'sequence': {
        box.append(el('div', { class: 'row wrap' }, ...c.buttons.map((b, i) => el('span', { class: 'seq-btn' }, input(b, 'color', { type: 'color' }, redraw), input(b, 'label', { style: 'width:40px', maxlength: 3 }), el('b', {}, '#' + (i + 1)))),
          el('button', { class: 'btn small ghost', onclick: () => { c.buttons.push({ color: '#9B5DE5', label: '' }); dirty(); redraw(); } }, '+'), c.buttons.length > 2 ? el('button', { class: 'btn small ghost', onclick: () => { c.buttons.pop(); c.order = c.order.filter(x => x < c.buttons.length); dirty(); redraw(); } }, '−') : null));
        const o = { v: c.order.map(x => x + 1).join(' ') };
        box.append(field(t('order') + ' (1 2 3…)', input(o, 'v', {}, () => { c.order = o.v.split(/[ ,]+/).map(n => Number(n) - 1).filter(n => n >= 0 && n < c.buttons.length); })), el('label', { class: 'check' }, input(c, 'demo', { type: 'checkbox' }), t('showDemo'))); break; }
      case 'wires': c.wires.forEach((w, i) => box.append(el('div', { class: 'opt-row' }, input(w, 'color', { type: 'color' }), el('span', {}, '→ ' + t('target')), input(w, 'target', { maxlength: 3, style: 'width:60px' }),
        el('button', { class: 'icon-btn', onclick: () => { c.wires.splice(i, 1); dirty(); redraw(); } }, '🗑'))));
        box.append(el('button', { class: 'btn small ghost', onclick: () => { c.wires.push({ color: '#ffffff', target: '◆' }); dirty(); redraw(); } }, '+')); break;
      case 'jigsaw': case 'slider': {
        const key = p.type === 'jigsaw' ? 'grid' : 'size';
        box.append(field(t('gridSize'), input(c, key, { type: 'number', min: 2, max: 6 })), field(t('image'), el('div', { class: 'row' },
          el('img', { class: 'cfg-img', src: g.PUZZLES.imgSrc(c.image) }),
          el('button', { class: 'btn small', onclick: () => { const grid = el('div', { class: 'bg-grid' }); let close;
            grid.append(el('button', { class: 'bg-cell add', onclick: () => pickFile('image/*', async f => { c.image = await readImage(f, 1200); dirty(); close(); redraw(); }) }, '＋', el('small', {}, t('uploadImage'))));
            Object.entries(ART.BACKGROUNDS).forEach(([k, b]) => grid.append(el('button', { class: 'bg-cell', onclick: () => { c.image = k; dirty(); close(); redraw(); } }, el('img', { src: ART.bgURL(k) }), el('small', {}, I.L(b.name, UI)))));
            close = modal(t('image'), grid); } }, t('image'))))); break; }
      case 'pipes': box.append(field(t('gridSize'), (() => { const s = el('select', { class: 'inp small' }, ...[4, 5, 6, 7].map(n => el('option', { value: n }, n + '×' + n))); s.value = c.size; s.onchange = () => { p.config = g.PUZZLES.genPipes(+s.value, Math.floor(Math.random() * 99999) + 1); dirty(); redraw(); }; return s; })()),
        el('button', { class: 'btn small', onclick: () => { p.config = g.PUZZLES.genPipes(c.size, Math.floor(Math.random() * 99999) + 1); dirty(); } }, '🎲 ' + t('regenerate'))); break;
      case 'memory': box.append(field(t('pairs'), el('div', { class: 'row wrap' }, ...c.faces.map((f, i) => el('button', { class: 'icon-pick sm', title: t('del'), onclick: () => { c.faces.splice(i, 1); dirty(); redraw(); } }, iconPreview(f, 'ico sm'))),
        el('button', { class: 'btn small ghost', onclick: () => iconPicker(v => { c.faces.push(v); dirty(); redraw(); }, { start: 'emoji' }) }, '+')))); break;
      case 'itemslot': box.append(field(t('slots'), el('div', { class: 'col' }, ...(c.slots || []).map((s, i) => el('div', { class: 'row' }, select(c.slots, i, itemOpts()), el('button', { class: 'icon-btn', onclick: () => { c.slots.splice(i, 1); dirty(); redraw(); } }, '🗑'))),
        el('button', { class: 'btn small ghost', onclick: () => { if (!game.items.length) { alert(t('addItem')); return; } (c.slots = c.slots || []).push(game.items[0].id); dirty(); redraw(); } }, '+')))); break;
    }
    return box;
  }
  function testPuzzle(p) {
    const host = el('div', { class: 'test-host' }); const ov = el('div', { class: 'b-overlay' }, host); document.body.append(ov);
    const tmp = JSON.parse(JSON.stringify(game)); tmp.intro = []; tmp.timerMinutes = 0;
    const r = g.ENGINE.run(host, tmp, { lang: CL, startScene: game.scenes[0].id, onExit: () => ov.remove() });
    r.testPuzzle(p).then(() => { r.destroy(); ov.remove(); });
    ov.addEventListener('mousedown', e => { if (e.target === ov) { r.destroy(); ov.remove(); } });
  }

  /* ----- Items tab ----- */
  function tabItems(main) {
    const box = el('section', { class: 'panel form wide' }, el('div', { class: 'panel-head' }, el('b', {}, '🎒 ' + t('items')),
      el('button', { class: 'btn small primary', onclick: () => { game.items.push({ id: S.uid('item'), icon: '🔑', name: { [CL]: t('items') + ' ' + (game.items.length + 1) }, desc: {} }); dirty(); editor(); } }, t('addItem'))));
    game.items.forEach((it, i) => box.append(el('div', { class: 'item-row' },
      el('button', { class: 'icon-pick', onclick: () => iconPicker(v => { it.icon = v; dirty(); editor(); }, { start: 'emoji' }) }, iconPreview(it.icon)),
      el('div', { class: 'col grow' }, field(t('name'), LF(it, 'name')), field(t('description'), LF(it, 'desc'))),
      el('code', { class: 'muted' }, it.id), el('button', { class: 'icon-btn', onclick: () => { if (confirm(t('confirmDelete'))) { game.items.splice(i, 1); dirty(); editor(); } } }, '🗑'))));
    const cb = el('section', { class: 'panel form' }, el('div', { class: 'panel-head' }, el('b', {}, '✨ ' + t('combos')),
      el('button', { class: 'btn small', onclick: () => { if (game.items.length < 3) { alert(t('addItem') + ' ×3'); return; } game.combos.push({ a: game.items[0].id, b: game.items[1].id, result: game.items[2].id }); dirty(); editor(); } }, t('addCombo'))));
    (game.combos = game.combos || []).forEach((c, i) => cb.append(el('div', { class: 'opt-row' }, select(c, 'a', itemOpts()), '+', select(c, 'b', itemOpts()), t('makes'), select(c, 'result', itemOpts()),
      el('button', { class: 'icon-btn', onclick: () => { game.combos.splice(i, 1); dirty(); editor(); } }, '🗑'))));
    main.append(box, cb);
  }

  /* ----- Story tab ----- */
  function tabStory(main) {
    main.append(el('section', { class: 'panel form wide' }, el('div', { class: 'panel-head' }, el('b', {}, '🎬 ' + t('intro'))), dialogueEditor(game.intro = game.intro || [])),
      el('section', { class: 'panel form' }, el('div', { class: 'panel-head' }, el('b', {}, '🏆 ' + t('outro'))), LF(game, 'outro', { multi: true, rows: 4 }),
        el('div', { class: 'panel-head' }, el('b', {}, '⌛ ' + t('loseText'))), LF(game, 'loseText', { multi: true, rows: 3 }),
        el('div', { class: 'panel-head' }, el('b', {}, t('gameDesc'))), LF(game, 'description', { multi: true, rows: 4 })));
  }

  /* ----- Map tab ----- */
  function tabMap(main) {
    const W = 1400, H = 800, NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'map');
    game.scenes.forEach((s, i) => { if (s.mapX == null) { s.mapX = 120 + (i % 5) * 240; s.mapY = 120 + Math.floor(i / 5) * 200; } });
    const outs = s => { const set = new Set(); let win = false; const scan = list => (list || []).forEach(a => { if (a.type === 'goto' && a.scene) set.add(a.scene); if (a.type === 'win') win = true; if (a.type === 'puzzle') { const p = game.puzzles.find(x => x.id === a.puzzle); p && scan(p.onSolve); } });
      s.objects.forEach(o => scan(o.actions)); scan(s.onEnter); return { set, win }; };
    const draw = () => {
      svg.innerHTML = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#F2C46D"/></marker></defs>`;
      game.scenes.forEach(s => { const o = outs(s); o.set.forEach(tid => { const tg = game.scenes.find(x => x.id === tid); if (!tg) return;
        const dx = tg.mapX - s.mapX, dy = tg.mapY - s.mapY, d = Math.hypot(dx, dy) || 1, ox = -dy / d * 10, oy = dx / d * 10;
        const ln = document.createElementNS(NS, 'line'); Object.entries({ x1: s.mapX + ox + dx / d * 80, y1: s.mapY + oy + dy / d * 50, x2: tg.mapX + ox - dx / d * 84, y2: tg.mapY + oy - dy / d * 54, stroke: '#F2C46D', 'stroke-width': 3, 'marker-end': 'url(#ah)' }).forEach(([k, v]) => ln.setAttribute(k, v)); svg.append(ln); }); });
      game.scenes.forEach(s => { const o = outs(s), dead = !o.set.size && !o.win, g2 = document.createElementNS(NS, 'g'); g2.setAttribute('transform', `translate(${s.mapX - 80} ${s.mapY - 50})`); g2.setAttribute('class', 'node' + (dead ? ' dead' : ''));
        g2.innerHTML = `<rect width="160" height="100" rx="12"/><image href="${s.bg && s.bg.type === 'image' ? s.bg.value : ART.bgURL(s.bg && s.bg.value)}" x="6" y="6" width="148" height="62" preserveAspectRatio="xMidYMid slice" clip-path="inset(0 round 8px)"/><text x="80" y="88" text-anchor="middle"></text>${o.win ? '<text x="148" y="22" font-size="20">🏆</text>' : ''}${game.startScene === s.id ? '<text x="6" y="24" font-size="20">🏁</text>' : ''}`;
        g2.querySelector('text').textContent = (L(s.name) || '—').slice(0, 20); if (dead) { const tt = document.createElementNS(NS, 'title'); tt.textContent = t('deadEnd'); g2.append(tt); }
        g2.addEventListener('pointerdown', e => { const pt = svg.createSVGPoint(), m = svg.getScreenCTM().inverse(); const sx = s.mapX, sy = s.mapY; pt.x = e.clientX; pt.y = e.clientY; const p0 = pt.matrixTransform(m);
          const mv = ev => { pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(m); s.mapX = Math.round(sx + p.x - p0.x); s.mapY = Math.round(sy + p.y - p0.y); draw(); };
          const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); dirty(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
        g2.addEventListener('dblclick', () => { sceneId = s.id; setTab('scenes'); }); svg.append(g2); });
    };
    draw(); main.append(el('section', { class: 'panel wide map-wrap' }, el('p', { class: 'muted' }, '🗺️ ' + t('mapHelp')), svg));
  }

  /* ----- Translations tab ----- */
  function collectStrings() {
    const out = [], isLoc = v => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length && Object.keys(v).every(k => I.LANGS.includes(k)) && Object.values(v).every(x => typeof x === 'string');
    const walk = (o, path) => { if (!o || typeof o !== 'object') return; for (const k in o) { const v = o[k]; if (isLoc(v)) out.push({ obj: o, key: k, path: path + '.' + k }); else if (v && typeof v === 'object' && k !== 'colors') walk(v, path + '.' + k); } };
    walk(game, ''); return out.filter(s => Object.values(s.obj[s.key]).some(x => x && x.trim()));
  }
  function tabTranslate(main) {
    const rows = collectStrings(), langs = game.languages;
    const stats = langs.map(l => [l, rows.filter(r => !(r.obj[r.key][l] || '').trim()).length]);
    const tbl = el('table', { class: 'tr-table' }, el('thead', {}, el('tr', {}, el('th', {}, t('field')), ...langs.map(l => el('th', {}, I.LANG_NAMES[l])))));
    const tb = el('tbody'); tbl.append(tb);
    rows.forEach(r => tb.append(el('tr', {}, el('td', { class: 'muted path' }, r.path.replace(/^\./, '').replace(/\.(\d+)\./g, '[$1].').slice(-46)),
      ...langs.map(l => { const ta = el('textarea', { class: 'inp' + (!(r.obj[r.key][l] || '').trim() ? ' missing' : ''), rows: 2 }); ta.value = r.obj[r.key][l] || '';
        ta.oninput = () => { r.obj[r.key][l] = ta.value; ta.classList.toggle('missing', !ta.value.trim()); dirty(); }; return el('td', {}, ta); }))));
    main.append(el('section', { class: 'panel wide' },
      el('div', { class: 'panel-head' }, el('b', {}, '🌐 ' + t('tabTranslate')), el('div', { class: 'row' }, ...stats.map(([l, n]) => el('span', { class: 'pill' + (n ? ' warn' : ' ok') }, I.LANG_NAMES[l] + ': ' + (n ? n + ' ' + t('missing') : '✔'))),
        el('button', { class: 'btn small ghost', onclick: () => { rows.forEach(r => langs.forEach(l => { if (!(r.obj[r.key][l] || '').trim()) r.obj[r.key][l] = r.obj[r.key].en || ''; })); dirty(); editor(); } }, t('copyFrom')))),
      stats.every(s => !s[1]) ? el('p', { class: 'ok-msg' }, '✔ ' + t('allTranslated')) : null, el('div', { class: 'tr-scroll' }, tbl)));
  }

  /* ----- Settings tab ----- */
  function tabSettings(main) {
    const langBox = el('div', { class: 'row' }, ...I.LANGS.map(l => el('label', { class: 'check' }, (() => { const c = el('input', { type: 'checkbox' }); c.checked = game.languages.includes(l);
      c.onchange = () => { game.languages = c.checked ? [...new Set([...game.languages, l])] : game.languages.filter(x => x !== l); if (!game.languages.length) game.languages = ['en']; if (!game.languages.includes(game.defaultLang)) game.defaultLang = game.languages[0]; dirty(); editor(); }; return c; })(), I.LANG_NAMES[l])));
    const themes = el('div', { class: 'theme-grid' }, ...g.ENGINE.THEMES.map(th => el('button', { class: 'theme-swatch theme-' + th + (game.theme === th ? ' on' : ''), onclick: () => { game.theme = th; dirty(); editor(); } }, el('span', { class: 'er-player theme-' + th, style: 'min-height:0' }, el('i'), el('i'), el('i')), th)));
    main.append(el('section', { class: 'panel form wide' }, el('div', { class: 'panel-head' }, el('b', {}, '⚙ ' + t('tabSettings'))),
      field(t('gameTitle'), LF(game, 'title')), field(t('gameDesc'), LF(game, 'description', { multi: true })),
      field(t('languages'), langBox), field(t('defaultLang'), select(game, 'defaultLang', game.languages.map(l => [l, I.LANG_NAMES[l]]))),
      field(t('theme'), themes),
      el('div', { class: 'row wrap' }, field(t('timer'), input(game, 'timerMinutes', { type: 'number', min: 0, max: 240 })), field(t('hintPenalty'), input(game, 'hintPenalty', { type: 'number', min: 0, max: 600, step: 5 })),
        field(t('transition'), select(game, 'transition', g.ENGINE.TRANSITIONS.map(x => [x, x]))), field(t('startScene'), select(game, 'startScene', sceneOpts()))),
      el('label', { class: 'check' }, input(game, 'scoreTable', { type: 'checkbox' }), t('scoreTable'))));
  }

  /* ----- Guide character tab ----- */
  function tabGuide(main) {
    game.guide = game.guide || { name: {}, colors: {}, pedestal: 'cobble' }; const gd = game.guide; gd.colors = gd.colors || {};
    const cols = Object.assign({}, g.Guide3D ? g.Guide3D.DEFAULT_COLORS : {}, gd.colors);
    const view = el('div', { class: 'studio' });
    const upd = () => studio && studio.setColors(Object.assign({}, cols));
    const form = el('section', { class: 'panel form' }, el('div', { class: 'panel-head' }, el('b', {}, '🧙 ' + t('tabGuide'))), field(t('guideName'), LF(gd, 'name')),
      ...['coat', 'hair', 'skin', 'eyes', 'scarf', 'trim'].map(k => field(t(k), (() => { const i = el('input', { type: 'color', class: 'inp color' }); i.value = cols[k] || '#888888';
        let tm; i.oninput = () => { cols[k] = gd.colors[k] = i.value; dirty(); clearTimeout(tm); tm = setTimeout(upd, 120); }; return i; })())),
      field(t('pedestal'), select(gd, 'pedestal', [['cobble', t('cobble')], ['tech', t('tech')], ['moss', t('moss')]], () => studio && studio.setPedestal(gd.pedestal))),
      el('p', { class: 'muted' }, '🖱 ' + t('inspect')));
    main.append(el('section', { class: 'panel wide studio-panel' }, view), form);
    const mount = () => { if (g.Guide3D && view.isConnected) studio = g.Guide3D.createGuide(view, { colors: cols, pedestal: gd.pedestal }); };
    g.Guide3D ? mount() : g.addEventListener('guide3d-ready', mount, { once: true });
  }

  /* ---------- play test ---------- */
  function playTest(startScene) {
    save(); const host = el('div', { class: 'test-host full' }); const ov = el('div', { class: 'b-overlay dark' }, host); document.body.append(ov);
    const keep = document.onkeydown; document.onkeydown = null;
    g.ENGINE.run(host, JSON.parse(JSON.stringify(game)), { lang: CL, startScene, onExit: () => { ov.remove(); document.onkeydown = keep; } });
  }

  /* ---------- export / share ---------- */
  function download(name, data, type) { const a = el('a', { href: URL.createObjectURL(new Blob([data], { type })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  const slug = () => (I.L(game.title, game.defaultLang) || 'escape-room').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '');
  function exportJSON() { save(); download(slug() + '.json', JSON.stringify(game, null, 1), 'application/json'); }
  async function exportHTML() {
    save();
    const files = ['css/player.css', 'js/i18n.js', 'js/art.js', 'js/puzzles.js', 'js/engine.js', 'js/guide3d.js'];
    const [css, ...js] = await Promise.all(files.map(f => fetch(f).then(r => r.text())));
    const esc = s => s.replace(/<\/script/gi, '<\\/script');
    const html = `<!DOCTYPE html><html lang="${game.defaultLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${(I.L(game.title, game.defaultLang) || 'Escape Room').replace(/</g, '&lt;')}</title><style>html,body{margin:0;height:100%;background:#000}#game{position:fixed;inset:0}${css}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}<\/script>
</head><body><div id="game"></div>
${js.slice(0, 4).map(s => '<script>' + esc(s) + '<\/script>').join('\n')}
<script>window.GAME=${esc(JSON.stringify(game))};ENGINE.run(document.getElementById('game'),GAME,{lang:new URLSearchParams(location.search).get('lang')||undefined});<\/script>
<script type="module">${esc(js[4])}<\/script></body></html>`;
    download(slug() + '.html', html, 'text/html');
  }
  async function packGame(gm) {
    const bytes = new TextEncoder().encode(JSON.stringify(gm));
    const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function shareLink() {
    save(); const z = await packGame(game); const url = new URL('play.html', location.href).href + '#g=' + z;
    if (url.length > 60000) alert(t('linkTooBig'));
    try { await navigator.clipboard.writeText(url); alert(t('linkCopied') + '\n\n' + (url.length > 300 ? url.slice(0, 300) + '…' : url)); } catch (e) { prompt(t('shareLink'), url); }
  }

  /* ---------- boot ---------- */
  document.addEventListener('click', e => { document.querySelectorAll('.menu.open').forEach(m => { if (!m.contains(e.target)) m.classList.remove('open'); }); });
  function boot() {
    const m = location.hash.match(/edit=([\w-]+)/); const gm = m && store.load(m[1]);
    if (gm) openGame(gm); else home();
  }
  g.BUILDER = { boot, packGame };
  boot();
})(window);
