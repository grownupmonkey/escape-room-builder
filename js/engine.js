/* Player engine: runs a game object inside a host element. */
(function (g) {
  const { el } = g.PUZZLES;
  const THEMES = ['midnight', 'obsidian', 'forest', 'crimson', 'ocean', 'slate', 'parchment'];
  const TRANSITIONS = ['fade', 'slide', 'iris', 'pixelate', 'none'];

  /* tiny WebAudio synth, no assets needed */
  let AC = null, muted = false;
  function beep(freq = 600, dur = 0.08, type = 'sine', vol = 0.08) {
    if (muted) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), gn = AC.createGain();
      o.type = type; o.frequency.value = freq; gn.gain.setValueAtTime(vol, AC.currentTime); gn.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
      o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur); } catch (e) { }
  }
  const SFX = {
    click: () => beep(520, 0.05, 'triangle'), pickup: () => { beep(660, 0.08); setTimeout(() => beep(990, 0.1), 70); },
    success: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.14, 'triangle', 0.09), i * 90)),
    fail: () => { beep(200, 0.18, 'sawtooth', 0.05); setTimeout(() => beep(150, 0.22, 'sawtooth', 0.05), 120); },
    unlock: () => { beep(300, 0.05, 'square', 0.05); setTimeout(() => beep(700, 0.12, 'triangle'), 80); },
    creak: () => { for (let i = 0; i < 6; i++) setTimeout(() => beep(120 + i * 18, 0.07, 'sawtooth', 0.03), i * 40); },
    magic: () => [880, 1175, 1480, 1760, 2350].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'sine', 0.05), i * 60))
  };

  function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function run(host, game, opts = {}) {
    const I = g.I18N;
    const st = {
      lang: opts.lang && game.languages.includes(opts.lang) ? opts.lang : (game.defaultLang || game.languages[0] || 'en'),
      scene: null, flags: new Set(), inv: [], sel: [], hints: 0, start: 0, penalty: 0, entered: new Set(), over: false, timer: 0, modalPuzzle: null
    };
    const t = k => I.t(st.lang, k), L = f => I.L(f, st.lang, game.defaultLang);
    const items = Object.fromEntries((game.items || []).map(i => [i.id, i]));
    const scenes = Object.fromEntries((game.scenes || []).map(s => [s.id, s]));
    const puzzles = Object.fromEntries((game.puzzles || []).map(p => [p.id, p]));
    const guideCfg = game.guide || {};
    const guides = [];

    host.innerHTML = '';
    const root = el('div', { class: 'er-player theme-' + (game.theme || 'midnight') }); host.append(root);
    const toastBox = el('div', { class: 'er-toasts' }); root.append(toastBox);
    function toast(msg, kind = '') { const n = el('div', { class: 'er-toast ' + kind }, msg); toastBox.append(n); setTimeout(() => n.classList.add('out'), 1800); setTimeout(() => n.remove(), 2300); }

    function mountGuide(box, portrait) {
      const go = () => { if (!g.Guide3D || !box.isConnected) return; try { guides.push(g.Guide3D.createGuide(box, { colors: guideCfg.colors, pedestal: guideCfg.pedestal, portrait })); } catch (e) { box.textContent = guideCfg.fallback || '🧙'; box.classList.add('fallback'); } };
      if (g.Guide3D) go(); else { box.textContent = '🧙'; box.classList.add('fallback'); g.addEventListener('guide3d-ready', () => { box.textContent = ''; box.classList.remove('fallback'); go(); }, { once: true }); }
    }
    function killGuides() { while (guides.length) { try { guides.pop().dispose(); } catch (e) { } } }

    /* ------------ start screen ------------ */
    function startScreen() {
      killGuides(); root.querySelectorAll('.er-screen').forEach(n => n.remove());
      const scr = el('div', { class: 'er-screen er-start' });
      const langs = el('div', { class: 'er-langs' }, el('span', {}, t('chooseLang') + ':'),
        ...game.languages.map(l => el('button', { class: 'chip' + (l === st.lang ? ' on' : ''), onclick: () => { st.lang = l; startScreen(); } }, I.LANG_NAMES[l])));
      const gbox = el('div', { class: 'er-guide-stage' });
      const scores = loadScores();
      scr.append(el('div', { class: 'er-start-card' },
        el('h1', {}, L(game.title) || 'Escape Room'), el('p', { class: 'er-desc' }, L(game.description)), game.languages.length > 1 ? langs : null,
        el('button', { class: 'btn primary big', onclick: begin }, t('start')),
        scores.length ? el('div', { class: 'er-scores' }, el('h3', {}, t('highScores')), el('ol', {}, ...scores.slice(0, 5).map(s => el('li', {}, el('b', {}, s.name), ' — ' + fmtTime(s.time) + (s.hints ? ` (${s.hints}💡)` : ''))))) : null,
        el('div', { class: 'er-guide-name' }, guideCfg.name ? L(guideCfg.name) : ''), el('small', { class: 'er-built' }, t('builtWith'))), gbox);
      root.append(scr); mountGuide(gbox, false);
    }

    /* ------------ game screen ------------ */
    let stage, invBar, timerEl, sceneTitle;
    function begin() {
      SFX.click(); killGuides(); root.querySelectorAll('.er-screen').forEach(n => n.remove());
      Object.assign(st, { flags: new Set(), inv: [], sel: [], hints: 0, penalty: 0, entered: new Set(), over: false, start: performance.now() });
      const scr = el('div', { class: 'er-screen er-game' });
      timerEl = el('span', { class: 'er-timer' }); sceneTitle = el('span', { class: 'er-scene-title' });
      const hud = el('div', { class: 'er-hud' }, el('button', { class: 'hud-btn', title: t('menu'), onclick: () => { if (confirm(t('restart') + '?')) { stopTimer(); startScreen(); } } }, '☰'), sceneTitle,
        el('div', { class: 'grow' }), timerEl, el('button', { class: 'hud-btn', onclick: hint }, '💡 ' + t('hintBtn')),
        el('button', { class: 'hud-btn', title: t('mute'), onclick: e => { muted = !muted; e.currentTarget.textContent = muted ? '🔇' : '🔊'; } }, muted ? '🔇' : '🔊'),
        opts.onExit ? el('button', { class: 'hud-btn', onclick: () => { destroy(); opts.onExit(); } }, '✕') : null);
      stage = el('div', { class: 'er-stage' }); const stageWrap = el('div', { class: 'er-stage-wrap' }, stage);
      invBar = el('div', { class: 'er-inv' });
      scr.append(hud, stageWrap, invBar); root.append(scr);
      st.timer = setInterval(tickTimer, 250); tickTimer();
      const first = opts.startScene || game.startScene || (game.scenes[0] && game.scenes[0].id);
      const afterIntro = () => gotoScene(first, true);
      if (game.intro && game.intro.length && !opts.startScene) { gotoScene(first, true, true); dialogue(game.intro).then(() => runEnter()); } else afterIntro();
    }
    function elapsed() { return (performance.now() - st.start) / 1000 + st.penalty; }
    function tickTimer() {
      if (st.over) return; const lim = (game.timerMinutes || 0) * 60;
      if (lim > 0) { const left = lim - elapsed(); timerEl.textContent = '⏳ ' + fmtTime(left); timerEl.classList.toggle('low', left < 60); if (left <= 0) lose(); }
      else timerEl.textContent = '⏱ ' + fmtTime(elapsed());
    }
    function stopTimer() { clearInterval(st.timer); }

    /* ------------ scenes ------------ */
    function bgSrc(s) { const b = s.bg || {}; if (b.type === 'image' && b.value) return b.value; return g.ART.bgURL(b.value || 'blank'); }
    function transition(kind, swap) {
      kind = kind || 'fade'; if (kind === 'none' || !stage.childElementCount) { swap(); return; }
      if (kind === 'pixelate') {
        const ov = el('div', { class: 'er-pix' }); const n = 12 * 7; for (let i = 0; i < n; i++) ov.append(el('i', { style: { animationDelay: (Math.random() * 0.25).toFixed(2) + 's' } }));
        stage.parentNode.append(ov); setTimeout(swap, 330); setTimeout(() => ov.classList.add('out'), 360); setTimeout(() => ov.remove(), 800); return;
      }
      stage.classList.add('tr-' + kind + '-out'); setTimeout(() => { swap(); stage.classList.remove('tr-' + kind + '-out'); stage.classList.add('tr-' + kind + '-in'); setTimeout(() => stage.classList.remove('tr-' + kind + '-in'), 420); }, 300);
    }
    function gotoScene(id, instant, skipEnter) {
      const s = scenes[id]; if (!s) return; st.scene = s;
      const swap = () => { renderScene(); if (!skipEnter) runEnter(); };
      instant ? swap() : transition(game.transition, swap);
    }
    function runEnter() { const s = st.scene; if (s && !st.entered.has(s.id)) { st.entered.add(s.id); if (s.onEnter && s.onEnter.length) runActions(s.onEnter); } }
    function visible(o) {
      if (st.flags.has('_gone:' + o.id)) return false;
      if (o.showIf && !st.flags.has(o.showIf)) return false;
      if (o.hideIf && st.flags.has(o.hideIf)) return false; return true;
    }
    function renderScene() {
      const s = st.scene; if (!s) return; sceneTitle.textContent = L(s.name);
      stage.innerHTML = ''; stage.append(el('img', { class: 'er-bg', src: bgSrc(s), alt: '', draggable: 'false' }));
      (s.objects || []).filter(visible).forEach(o => stage.append(renderObject(o, true)));
      renderInv();
    }
    function renderObject(o, interactive) { return g.ENGINE.objectNode(o, L, interactive ? () => clickObj(o) : null); }

    function condOK(c) {
      if (!c || !c.type || c.type === 'none') return true;
      if (c.type === 'item') return st.inv.includes(c.value);
      if (c.type === 'flag') return st.flags.has(c.value);
      if (c.type === 'notflag') return !st.flags.has(c.value);
      if (c.type === 'solved') return st.flags.has('solved:' + c.value);
      return true;
    }
    async function clickObj(o) {
      if (st.over || st.busy) return; SFX.click();
      if (!condOK(o.condition)) { if (o.condition && o.condition.type === 'item' && st.sel.length && st.sel[0] !== o.condition.value) toast(t('nothing')); await message(L(o.lockedText) || t('locked')); return; }
      if (o.condition && o.condition.type === 'item' && o.consume) { removeItems([o.condition.value]); SFX.unlock(); }
      if (o.once) st.flags.add('_gone:' + o.id);
      await runActions(o.actions || []);
      if (o.once) renderScene();
      if (!(o.actions || []).length) toast(L(o.label) || t('nothing'));
    }

    /* ------------ actions ------------ */
    async function runActions(list) {
      st.busy = true;
      try {
        for (const a of list) {
          if (st.over) break;
          switch (a.type) {
            case 'message': await message(L(a.text), a.image); break;
            case 'goto': gotoScene(a.scene); await new Promise(r => setTimeout(r, 350)); break;
            case 'puzzle': if (!st.flags.has('solved:' + a.puzzle)) { const ok = await openPuzzle(puzzles[a.puzzle]); if (!ok) return; } break;
            case 'give': if (a.item && !st.inv.includes(a.item)) { st.inv.push(a.item); SFX.pickup(); toast('+ ' + (items[a.item] ? (!g.PUZZLES.isImg(items[a.item].icon) ? items[a.item].icon + ' ' : '') + L(items[a.item].name) : a.item), 'good'); renderInv(); } break;
            case 'take': removeItems([a.item]); break;
            case 'flag': st.flags.add(a.flag); renderScene(); break;
            case 'unflag': st.flags.delete(a.flag); renderScene(); break;
            case 'dialogue': await dialogue(a.lines || []); break;
            case 'sound': (SFX[a.sound] || SFX.click)(); break;
            case 'addTime': st.penalty -= Number(a.seconds || 0); toast((a.seconds > 0 ? '+' : '') + a.seconds + ' s'); break;
            case 'win': win(); break;
          }
        }
      } finally { st.busy = false; }
    }
    function removeItems(ids) { st.inv = st.inv.filter(i => !ids.includes(i)); st.sel = st.sel.filter(i => !ids.includes(i)); renderInv(); }

    /* ------------ inventory ------------ */
    function renderInv() {
      if (!invBar) return; invBar.innerHTML = '';
      invBar.append(el('span', { class: 'er-inv-label' }, t('inventory')));
      if (!st.inv.length) invBar.append(el('span', { class: 'er-inv-empty' }, '—'));
      st.inv.forEach(id => { const it = items[id]; if (!it) return;
        invBar.append(el('button', { class: 'er-item' + (st.sel.includes(id) ? ' sel' : ''), title: L(it.name) + (L(it.desc) ? ' — ' + L(it.desc) : ''), onclick: () => selectItem(id), ondblclick: () => message(L(it.desc) || L(it.name), it.icon) },
          g.PUZZLES.visual(it.icon, 'er-item-img'), el('span', {}, L(it.name)))); });
      if (st.inv.length > 1) invBar.append(el('span', { class: 'er-inv-tip' }, t('combineHint')));
    }
    function selectItem(id) {
      SFX.click();
      if (st.sel.includes(id)) st.sel = st.sel.filter(x => x !== id); else st.sel.push(id);
      if (st.sel.length === 2 && !st.modalPuzzle) {
        const [a, b] = st.sel, c = (game.combos || []).find(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
        st.sel = [];
        if (c) { removeItems([a, b]); st.inv.push(c.result); SFX.magic(); toast('✨ ' + L(items[c.result] && items[c.result].name), 'good'); }
        else toast(t('cantCombine'));
      }
      if (st.sel.length > 2) st.sel = [id];
      renderInv();
    }

    /* ------------ overlays ------------ */
    function modal(content, cls = '') {
      const ov = el('div', { class: 'er-overlay' }), box = el('div', { class: 'er-modal ' + cls }, content); ov.append(box); root.append(ov);
      requestAnimationFrame(() => ov.classList.add('in')); return { ov, box, close: () => { ov.classList.remove('in'); setTimeout(() => ov.remove(), 200); } };
    }
    function message(text, image) {
      return new Promise(res => { const m = modal(el('div', { class: 'er-msg' }, image ? g.PUZZLES.visual(image, 'er-msg-img') : null, el('p', {}, text),
        el('button', { class: 'btn primary', onclick: () => { m.close(); res(); } }, t('ok')))); m.box.querySelector('button').focus(); });
    }
    function dialogue(lines) {
      return new Promise(res => {
        let i = 0; const ov = el('div', { class: 'er-dialogue' }); root.append(ov);
        const port = el('div', { class: 'er-portrait' }), name = el('div', { class: 'er-dname' }), txt = el('div', { class: 'er-dtext' });
        const box = el('div', { class: 'er-dbox' }, port, el('div', { class: 'er-dbody' }, name, txt, el('div', { class: 'er-dnext' }, t('clickToContinue') + ' ▸')));
        ov.append(box); let typing = 0, full = '', guideMounted = false;
        const show = () => {
          const ln = lines[i]; full = L(ln.text); txt.textContent = ''; let k = 0; clearInterval(typing);
          typing = setInterval(() => { txt.textContent = full.slice(0, ++k); if (k >= full.length) clearInterval(typing); }, 18);
          port.className = 'er-portrait sp-' + (ln.speaker || 'guide');
          if (ln.speaker === 'guide' || !ln.speaker) { name.textContent = L(guideCfg.name) || t('guide'); if (!guideMounted) { port.innerHTML = ''; const b = el('div', { class: 'er-pguide' }); port.append(b); mountGuide(b, true); guideMounted = true; } port.querySelector('.er-pguide').style.display = ''; port.querySelectorAll('.er-picon').forEach(n => n.remove()); }
          else { name.textContent = ln.speaker === 'narrator' ? '' : (L(ln.name) || t('npc')); const pg = port.querySelector('.er-pguide'); if (pg) pg.style.display = 'none'; port.querySelectorAll('.er-picon').forEach(n => n.remove()); if (ln.speaker === 'npc') port.append(g.PUZZLES.visual(ln.icon || '🙂', 'er-picon')); }
          guides.forEach(gd => gd.setTalking && gd.setTalking(true)); setTimeout(() => guides.forEach(gd => gd.setTalking && gd.setTalking(false)), Math.min(4000, full.length * 30));
        };
        ov.addEventListener('click', () => {
          if (txt.textContent.length < full.length) { clearInterval(typing); txt.textContent = full; return; }
          SFX.click(); i++; if (i >= lines.length) { clearInterval(typing); if (guideMounted) { const gd = guides.pop(); gd && gd.dispose(); } ov.remove(); res(); } else show();
        });
        if (!lines.length) { ov.remove(); res(); } else show();
      });
    }
    function openPuzzle(p) {
      return new Promise(res => {
        if (!p) return res(true);
        const def = g.PUZZLES.TYPES[p.type]; if (!def) return res(true);
        const body = el('div', { class: 'pz-body' }); let done = false;
        const m = modal(el('div', { class: 'pz' }, el('div', { class: 'pz-head' }, el('h2', {}, L(p.title) || I.PUZZLE_NAMES[p.type][st.lang]),
          el('button', { class: 'hud-btn', onclick: () => { m.close(); st.modalPuzzle = null; res(false); } }, '✕')), L(p.prompt) ? el('p', { class: 'pz-prompt' }, L(p.prompt)) : null, body), 'puzzle-modal');
        st.modalPuzzle = p;
        const ctx = { lang: st.lang, t, L, items, beep, inventory: () => st.inv, selectedItem: () => st.sel[0], removeItems,
          solved: async () => { if (done) return; done = true; SFX.success(); m.box.classList.add('solved'); toast(t('solvedMsg'), 'good'); st.flags.add('solved:' + p.id);
            await new Promise(r => setTimeout(r, 650)); m.close(); st.modalPuzzle = null; renderScene(); await runActions(p.onSolve || []); res(true); },
          fail: () => { SFX.fail(); m.box.classList.remove('shake'); void m.box.offsetWidth; m.box.classList.add('shake'); toast(t('wrong'), 'bad'); } };
        def.render(body, p, ctx);
      });
    }
    async function hint() {
      const p = st.modalPuzzle, h = p ? L(p.hint) : L(st.scene && st.scene.hint);
      if (!h) { message(t('noHint')); return; }
      st.hints++; st.penalty += Number(game.hintPenalty || 0);
      const m = modal(el('div', { class: 'er-msg' }, el('div', { class: 'er-msg-img pz-emoji' }, '💡'), el('p', {}, h), game.hintPenalty ? el('small', {}, t('hintCost').replace('{s}', game.hintPenalty)) : null,
        el('button', { class: 'btn primary', onclick: () => m.close() }, t('ok'))));
    }

    /* ------------ end ------------ */
    function loadScores() { try { return JSON.parse(localStorage.getItem('er-scores-' + game.id) || '[]'); } catch (e) { return []; } }
    function win() { if (st.over) return; st.over = true; stopTimer(); SFX.success(); endScreen(true); }
    function lose() { if (st.over) return; st.over = true; stopTimer(); SFX.fail(); endScreen(false); }
    function endScreen(won) {
      const time = elapsed(); root.querySelectorAll('.er-overlay,.er-dialogue').forEach(n => n.remove());
      const scr = el('div', { class: 'er-screen er-end ' + (won ? 'won' : 'lost') });
      const nameIn = el('input', { class: 'pz-input', placeholder: t('yourName'), maxlength: '20' });
      const gbox = el('div', { class: 'er-guide-stage small' });
      const card = el('div', { class: 'er-start-card' }, el('h1', {}, won ? t('youEscaped') : t('timeUp')), el('p', { class: 'er-desc' }, L(won ? game.outro : game.loseText)),
        won ? el('div', { class: 'er-stats' }, el('div', {}, el('b', {}, fmtTime(time)), el('small', {}, t('yourTime'))), el('div', {}, el('b', {}, String(st.hints)), el('small', {}, t('hintsUsed')))) : null,
        won && game.scoreTable !== false ? el('div', { class: 'pz-row' }, nameIn, el('button', { class: 'btn', onclick: e => { const s = loadScores(); s.push({ name: nameIn.value || '???', time, hints: st.hints }); s.sort((a, b) => a.time - b.time);
          try { localStorage.setItem('er-scores-' + game.id, JSON.stringify(s.slice(0, 20))); } catch (er) { } e.currentTarget.disabled = true; toast('✔'); } }, t('saveScore'))) : null,
        el('button', { class: 'btn primary big', onclick: startScreen }, t('playAgain')));
      scr.append(card, gbox); root.append(scr); if (won) { mountGuide(gbox, false); confetti(scr); }
    }
    function confetti(box) { const cols = ['#F2C46D', '#7FD6C8', '#E07AF0', '#A9E2FF', '#FF8A8A']; for (let i = 0; i < 70; i++) box.append(el('i', { class: 'er-conf', style: { left: Math.random() * 100 + '%', background: cols[i % 5], animationDelay: Math.random() * 1.5 + 's', animationDuration: 2 + Math.random() * 2 + 's' } })); }
    function destroy() { stopTimer(); killGuides(); host.innerHTML = ''; }

    if (opts.startScene) begin(); else startScreen();
    return { destroy, testPuzzle: p => openPuzzle(p) };
  }

  /* shared object renderer (used by player + builder) */
  function objectNode(o, L, onClick) {
    const n = el('div', { class: 'er-obj' + (onClick ? ' live' : '') + (o.arrow ? ' arrow' : ''), 'data-id': o.id,
      style: { left: o.x + '%', top: o.y + '%', width: (o.w || 10) + '%', zIndex: o.z || 1 } });
    if (o.shadow !== false && !o.arrow && o.ground !== 'wall') n.append(el('div', { class: 'er-shadow' }));
    n.append(g.PUZZLES.visual(o.icon || '❓', 'er-obj-img'));
    if (o.hotspot) n.classList.add('hotspot');
    if (o.showLabel && L(o.label)) n.append(el('span', { class: 'er-obj-label' }, L(o.label)));
    if (onClick) { n.title = L(o.label) || ''; n.addEventListener('click', e => { e.stopPropagation(); onClick(); }); }
    return n;
  }

  g.ENGINE = { run, objectNode, THEMES, TRANSITIONS, SFX, fmtTime };
})(window);
