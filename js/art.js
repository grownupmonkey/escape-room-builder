/* Art library: SVG scene backgrounds + shaded SVG props.
   One light source from the top-left; each prop uses highlight / body / shade tones. */
(function (g) {
  const svgURL = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const W = 1600, H = 900, FY = 600;

  function lg(id, stops, x2 = 0, y2 = 1, x1 = 0, y1 = 0) {
    return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
      stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('') + '</linearGradient>';
  }
  function base(p) {
    // p: wall [top,bottom], floor [near,far], board, extra(svg), floorKind
    let floor = '';
    if (p.floorKind === 'planks') {
      for (let i = 0; i < 14; i++) {
        const xT = (i / 13) * W, xB = W / 2 + (xT - W / 2) * 2.6;
        floor += `<line x1="${xT}" y1="${FY}" x2="${xB}" y2="${H}" stroke="rgba(0,0,0,.18)" stroke-width="3"/>`;
      }
    } else if (p.floorKind === 'tiles') {
      for (let i = 0; i < 18; i++) { const xT = (i / 17) * W, xB = W / 2 + (xT - W / 2) * 2.6; floor += `<line x1="${xT}" y1="${FY}" x2="${xB}" y2="${H}" stroke="rgba(0,0,0,.14)" stroke-width="2"/>`; }
      [640, 690, 755, 830].forEach(y => floor += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="rgba(0,0,0,.14)" stroke-width="2"/>`);
    } else if (p.floorKind === 'stone') {
      let y = FY, r = 0;
      while (y < H) { const h = 28 + r * 14; for (let x = (r % 2) * 60; x < W; x += 120 + r * 20) floor += `<rect x="${x}" y="${y}" width="${116 + r * 20}" height="${h - 4}" rx="10" fill="rgba(255,255,255,.05)" stroke="rgba(0,0,0,.22)" stroke-width="3"/>`; y += h; r++; }
    } else if (p.floorKind === 'metal') {
      for (let i = 0; i < 9; i++) { const xT = (i / 8) * W, xB = W / 2 + (xT - W / 2) * 2.6; floor += `<line x1="${xT}" y1="${FY}" x2="${xB}" y2="${H}" stroke="rgba(120,200,255,.25)" stroke-width="3"/>`; }
      [650, 730, 840].forEach(y => floor += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="rgba(120,200,255,.2)" stroke-width="3"/>`);
    } else if (p.floorKind === 'grass') {
      for (let i = 0; i < 140; i++) { const x = (i * 97) % W, y = FY + 20 + ((i * 53) % 270); floor += `<path d="M${x} ${y}q4 -18 2 -30M${x + 6} ${y}q8 -14 14 -22" stroke="rgba(30,70,30,.35)" stroke-width="3" fill="none"/>`; }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>
      ${lg('wall', p.wall)}${lg('floor', p.floor)}
      <radialGradient id="light" cx="0.15" cy="0.05" r="0.9"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="10"/></filter>${p.defs || ''}</defs>
      <rect width="${W}" height="${FY}" fill="url(#wall)"/>${p.wallDeco || ''}
      <rect y="${FY}" width="${W}" height="${H - FY}" fill="url(#floor)"/>${floor}
      <rect y="${FY - 22}" width="${W}" height="26" fill="${p.board}"/><rect y="${FY - 22}" width="${W}" height="5" fill="rgba(255,255,255,.25)"/><rect y="${FY + 2}" width="${W}" height="10" fill="rgba(0,0,0,.25)"/>
      ${p.extra || ''}<rect width="${W}" height="${H}" fill="url(#light)"/></svg>`;
  }
  function windowSVG(x, y, w, h, sky1, sky2, frame) {
    return `<defs>${lg('sky' + x, [sky1, sky2])}</defs>
    <rect x="${x + 14}" y="${y + 18}" width="${w}" height="${h}" rx="6" fill="rgba(0,0,0,.25)" filter="url(#blur)"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${frame}"/>
    <rect x="${x + 14}" y="${y + 14}" width="${w - 28}" height="${h - 28}" fill="url(#sky${x})"/>
    <rect x="${x + w / 2 - 6}" y="${y + 14}" width="12" height="${h - 28}" fill="${frame}"/><rect x="${x + 14}" y="${y + h / 2 - 6}" width="${w - 28}" height="12" fill="${frame}"/>
    <path d="M${x + 30} ${y + 30} l60 0 l-50 80z" fill="rgba(255,255,255,.25)"/>`;
  }
  function wallBricks(color) { let s = ''; for (let r = 0; r < 14; r++) for (let c = -1; c < 18; c++) { const x = c * 100 + (r % 2) * 50, y = r * 44; s += `<rect x="${x + 3}" y="${y + 3}" width="94" height="38" rx="5" fill="${color}" stroke="rgba(0,0,0,.25)" stroke-width="3"/>`; } return s; }

  const BACKGROUNDS = {
    classroom: { name: { en: 'Classroom', fr: 'Salle de classe', es: 'Aula' }, svg: () => base({
      wall: ['#FFF1D6', '#EFD7AE'], floor: ['#C08A55', '#8A5A30'], board: '#7A4A22', floorKind: 'planks',
      wallDeco: `<rect x="420" y="110" width="760" height="330" rx="10" fill="#7A4A22"/><rect x="440" y="128" width="720" height="294" fill="#2F5D4A"/><rect x="440" y="128" width="720" height="40" fill="rgba(255,255,255,.08)"/>
        <rect x="430" y="440" width="740" height="16" rx="4" fill="#A46B3A"/><rect x="540" y="430" width="60" height="12" rx="3" fill="#fff"/>` + windowSVG(1260, 120, 260, 320, '#A9E2FF', '#E8F6FF', '#E2B07A') + windowSVG(80, 120, 260, 320, '#A9E2FF', '#E8F6FF', '#E2B07A') }) },
    lab: { name: { en: 'Laboratory', fr: 'Laboratoire', es: 'Laboratorio' }, svg: () => base({
      wall: ['#DDEFF0', '#B9D6D8'], floor: ['#9FB4B8', '#6D8286'], board: '#4E6468', floorKind: 'tiles',
      wallDeco: (() => { let s = ''; for (let i = 0; i < 16; i++) for (let j = 0; j < 7; j++) s += `<rect x="${i * 100}" y="${j * 85}" width="98" height="83" fill="none" stroke="rgba(0,0,0,.06)" stroke-width="2"/>`; return s; })() +
        `<rect x="120" y="140" width="420" height="22" rx="4" fill="#7A8E92"/><rect x="1060" y="140" width="420" height="22" rx="4" fill="#7A8E92"/>
         <rect x="660" y="90" width="280" height="200" rx="14" fill="#2B2D42"/><rect x="676" y="106" width="248" height="168" rx="8" fill="#3E8FD6"/><path d="M690 230 l40 -40 l30 25 l50 -70 l60 50" stroke="#A9E2FF" stroke-width="6" fill="none"/>` }) },
    castle: { name: { en: 'Castle hall', fr: 'Salle du château', es: 'Salón del castillo' }, svg: () => base({
      wall: ['#8C8577', '#5E594F'], floor: ['#6F675B', '#433E36'], board: '#3A352E', floorKind: 'stone',
      wallDeco: wallBricks('rgba(255,255,255,.06)') + `<path d="M680 600 v-330 a120 120 0 0 1 240 0 v330z" fill="#2A2520"/><path d="M700 600 v-320 a100 100 0 0 1 200 0 v320z" fill="#1B1714"/>
        <rect x="200" y="130" width="140" height="240" fill="#8E1B1B"/><path d="M200 370 l70 40 l70 -40z" fill="#8E1B1B"/><circle cx="270" cy="230" r="34" fill="#E9A93A"/>
        <rect x="1260" y="130" width="140" height="240" fill="#1B3F8E"/><path d="M1260 370 l70 40 l70 -40z" fill="#1B3F8E"/><circle cx="1330" cy="230" r="34" fill="#E9A93A"/>` }) },
    library: { name: { en: 'Library', fr: 'Bibliothèque', es: 'Biblioteca' }, svg: () => base({
      wall: ['#6B3E2A', '#4A2A1C'], floor: ['#8C2F2F', '#561B1B'], board: '#3A2014', floorKind: 'none',
      wallDeco: (() => { let s = ''; const cols = ['#8E1B1B', '#1B3F8E', '#2A6B3A', '#9C6A1C', '#5B2D82', '#2B2D42'];
        [[60, 360], [1180, 360]].forEach(([x0, w]) => { s += `<rect x="${x0}" y="60" width="${w}" height="520" fill="#4A2A1C" stroke="#2A170E" stroke-width="10"/>`;
          for (let sh = 0; sh < 4; sh++) { const y = 80 + sh * 125; s += `<rect x="${x0}" y="${y + 100}" width="${w}" height="16" fill="#7A4A22"/>`;
            for (let b = 0, x = x0 + 12; x < x0 + w - 30; b++) { const bw = 18 + ((b * 7 + sh * 3) % 4) * 6, bh = 70 + ((b * 5 + sh) % 3) * 10; s += `<rect x="${x}" y="${y + 100 - bh}" width="${bw}" height="${bh}" fill="${cols[(b + sh) % 6]}"/><rect x="${x}" y="${y + 100 - bh}" width="4" height="${bh}" fill="rgba(255,255,255,.25)"/>`; x += bw + 3; } } });
        return s + windowSVG(620, 90, 360, 400, '#1B2050', '#5B5F80', '#7A4A22'); })() }) },
    spaceship: { name: { en: 'Spaceship', fr: 'Vaisseau spatial', es: 'Nave espacial' }, svg: () => base({
      wall: ['#2B3348', '#151A28'], floor: ['#3A4258', '#1A1F2E'], board: '#0E1220', floorKind: 'metal',
      wallDeco: `<ellipse cx="800" cy="280" rx="300" ry="200" fill="#0B0E18" stroke="#5B6480" stroke-width="18"/>` +
        Array.from({ length: 50 }, (_, i) => `<circle cx="${520 + (i * 131) % 560}" cy="${100 + (i * 71) % 360}" r="${1 + (i % 3)}" fill="#fff" opacity=".8"/>`).join('') +
        `<circle cx="920" cy="230" r="70" fill="#E9A93A"/><circle cx="900" cy="210" r="70" fill="rgba(255,255,255,.2)"/>
         <rect x="80" y="160" width="300" height="160" rx="12" fill="#1F2638" stroke="#5B6480" stroke-width="6"/><rect x="1220" y="160" width="300" height="160" rx="12" fill="#1F2638" stroke="#5B6480" stroke-width="6"/>` +
        [0, 1, 2, 3, 4].map(i => `<circle cx="${120 + i * 50}" cy="270" r="12" fill="${['#ff5a5a', '#5aff8a', '#5ac8ff', '#ffd25a', '#ff5ad2'][i]}"/>`).join('') }) },
    crypt: { name: { en: 'Spooky crypt', fr: 'Crypte hantée', es: 'Cripta embrujada' }, svg: () => base({
      wall: ['#3A3448', '#1E1A28'], floor: ['#3A3640', '#1C1A20'], board: '#141218', floorKind: 'stone',
      wallDeco: wallBricks('rgba(255,255,255,.04)') + `<path d="M620 600 v-300 a180 180 0 0 1 360 0 v300z" fill="#0E0C12"/>
        <path d="M120 80 q60 80 0 160 M1480 80 q-60 80 0 160" stroke="rgba(220,220,220,.25)" stroke-width="3" fill="none"/>` }) },
    tomb: { name: { en: 'Egyptian tomb', fr: 'Tombeau égyptien', es: 'Tumba egipcia' }, svg: () => base({
      wall: ['#E2B07A', '#B9844E'], floor: ['#C9A36A', '#8E6A3C'], board: '#7A5428', floorKind: 'stone',
      wallDeco: `<rect x="0" y="60" width="1600" height="40" fill="#2A6B8E"/><rect x="0" y="100" width="1600" height="12" fill="#E9A93A"/>` +
        Array.from({ length: 10 }, (_, i) => `<g transform="translate(${100 + i * 150} 200)" fill="#6A4020" opacity=".55"><circle cx="20" cy="20" r="14"/><rect x="8" y="40" width="24" height="60"/><path d="M60 30 l30 30 l-30 30z"/><rect x="0" y="140" width="80" height="8"/><path d="M10 200 q30 -40 60 0" stroke="#6A4020" stroke-width="6" fill="none"/></g>`).join('') +
        `<path d="M680 600 v-260 h240 v260z" fill="#3A2410"/><path d="M660 340 h280 l-20 -40 h-240z" fill="#E9A93A"/>` }) },
    office: { name: { en: 'Office', fr: 'Bureau', es: 'Oficina' }, svg: () => base({
      wall: ['#E8E6EF', '#C9C6D6'], floor: ['#5B5F80', '#2B2D42'], board: '#2B2D42', floorKind: 'none',
      wallDeco: windowSVG(120, 100, 520, 360, '#7FB8E6', '#DCEFFF', '#9AA0B8') + `<g fill="#5B6480" opacity=".5">${Array.from({ length: 8 }, (_, i) => `<rect x="${150 + i * 58}" y="${300 - (i % 3) * 50}" width="48" height="${140 + (i % 3) * 50}"/>`).join('')}</g>
        <rect x="900" y="140" width="220" height="150" fill="#fff" stroke="#9AA0B8" stroke-width="8"/><path d="M920 260 l50 -60 l40 40 l60 -70" stroke="#2A9D8F" stroke-width="8" fill="none"/>` }) },
    forest: { name: { en: 'Forest clearing', fr: 'Clairière', es: 'Claro del bosque' }, svg: () => base({
      wall: ['#BFE3F2', '#E8F4D8'], floor: ['#5E9A4A', '#2F5D2A'], board: 'rgba(0,0,0,0)', floorKind: 'grass',
      wallDeco: `<path d="M0 520 q200 -120 400 -40 t400 -20 t400 -60 t400 40 v200 h-1600z" fill="#8DBF7A"/>` +
        [[120, 1], [380, .8], [1240, .9], [1480, 1.1]].map(([x, s]) => `<g transform="translate(${x} 600) scale(${s})"><rect x="-22" y="-200" width="44" height="200" fill="#6A4020"/><rect x="-22" y="-200" width="12" height="200" fill="#9A6234"/><circle cx="0" cy="-260" r="120" fill="#2F6B2A"/><circle cx="-30" cy="-290" r="80" fill="#4C9A40"/></g>`).join('') }) },
    blank: { name: { en: 'Plain studio', fr: 'Studio neutre', es: 'Estudio neutro' }, svg: () => base({ wall: ['#F2EEE6', '#D9D2C4'], floor: ['#B9AE9A', '#8C826E'], board: '#6E6452', floorKind: 'none' }) }
  };

  /* ---------- props: 200x200 viewBox, resting on y≈185 ---------- */
  const P = (body, defs) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>${defs || ''}</defs>${body}</svg>`;
  const PROPS = {
    door: { name: { en: 'Door', fr: 'Porte', es: 'Puerta' }, ground: 'floor', aspect: 0.6, svg: P(
      `<rect x="40" y="10" width="120" height="180" rx="6" fill="url(#dw)"/><rect x="40" y="10" width="10" height="180" fill="#C08A55"/><rect x="150" y="10" width="10" height="180" fill="#5A3518"/>
       <rect x="58" y="28" width="84" height="64" rx="4" fill="none" stroke="#5A3518" stroke-width="4"/><rect x="58" y="108" width="84" height="64" rx="4" fill="none" stroke="#5A3518" stroke-width="4"/>
       <circle cx="138" cy="104" r="8" fill="url(#gold)"/><circle cx="135" cy="101" r="2.5" fill="#fff"/>`,
      lg('dw', ['#B57A44', '#8A5A30', '#6A4020'], 1, 0) + lg('gold', ['#FBD98C', '#E9A93A', '#9C6A1C'], 1, 1)) },
    chest: { name: { en: 'Treasure chest', fr: 'Coffre', es: 'Cofre' }, ground: 'floor', svg: P(
      `<path d="M30 95 q70 -60 140 0 z" fill="url(#cl)"/><rect x="30" y="95" width="140" height="85" rx="6" fill="url(#cb)"/>
       <rect x="30" y="95" width="140" height="10" fill="#5A3518"/><rect x="45" y="60" width="12" height="120" fill="url(#gold)"/><rect x="143" y="60" width="12" height="120" fill="url(#gold)"/>
       <rect x="86" y="98" width="28" height="34" rx="4" fill="url(#gold)"/><circle cx="100" cy="112" r="4" fill="#3B1E0C"/><rect x="98" y="112" width="4" height="10" fill="#3B1E0C"/><path d="M60 72 q40 -26 80 0" stroke="rgba(255,255,255,.3)" stroke-width="4" fill="none"/>`,
      lg('cl', ['#C08A55', '#8A5A30']) + lg('cb', ['#B57A44', '#8A5A30', '#5A3518'], 1, 0) + lg('gold', ['#FBD98C', '#E9A93A', '#9C6A1C'], 1, 1)) },
    safe: { name: { en: 'Safe', fr: 'Coffre-fort', es: 'Caja fuerte' }, ground: 'floor', svg: P(
      `<rect x="35" y="35" width="130" height="145" rx="10" fill="url(#sb)"/><rect x="50" y="50" width="100" height="115" rx="6" fill="url(#sd)"/>
       <circle cx="100" cy="105" r="28" fill="url(#sk)"/><circle cx="100" cy="105" r="18" fill="#2B2D42"/><rect x="98" y="80" width="4" height="10" fill="#FBD98C"/><circle cx="92" cy="97" r="5" fill="rgba(255,255,255,.4)"/>
       <rect x="138" y="90" width="8" height="30" rx="3" fill="#9AA0B8"/><rect x="45" y="180" width="20" height="8" fill="#15161F"/><rect x="135" y="180" width="20" height="8" fill="#15161F"/>`,
      lg('sb', ['#7A7F99', '#4A5164', '#252A36'], 1, 1) + lg('sd', ['#5B6178', '#363C4E'], 1, 1) + `<radialGradient id="sk" cx=".35" cy=".35"><stop offset="0" stop-color="#E0E4F0"/><stop offset=".6" stop-color="#9AA0B8"/><stop offset="1" stop-color="#4A5164"/></radialGradient>`) },
    bookshelf: { name: { en: 'Bookshelf', fr: 'Étagère', es: 'Estantería' }, ground: 'floor', aspect: 0.75, svg: P(
      `<rect x="30" y="10" width="140" height="180" fill="url(#bw)"/><rect x="40" y="18" width="120" height="164" fill="#3A2014"/>` +
      [0, 1, 2].map(s => { const y = 18 + s * 55; let r = `<rect x="40" y="${y + 50}" width="120" height="6" fill="#A46B3A"/>`; const c = ['#8E1B1B', '#1B3F8E', '#2A6B3A', '#9C6A1C', '#5B2D82'];
        for (let i = 0, x = 44; x < 150; i++) { const w = 10 + ((i + s) % 3) * 4, h = 34 + ((i * 3 + s) % 3) * 6; r += `<rect x="${x}" y="${y + 50 - h}" width="${w}" height="${h}" fill="${c[(i + s) % 5]}"/><rect x="${x}" y="${y + 50 - h}" width="3" height="${h}" fill="rgba(255,255,255,.3)"/>`; x += w + 2; } return r; }).join(''),
      lg('bw', ['#B57A44', '#7A4A22', '#5A3518'], 1, 0)) },
    desk: { name: { en: 'Desk', fr: 'Bureau', es: 'Escritorio' }, ground: 'floor', aspect: 1.6, svg: P(
      `<rect x="10" y="80" width="180" height="16" rx="3" fill="url(#dt)"/><rect x="10" y="80" width="180" height="4" fill="#F0C896"/>
       <rect x="20" y="96" width="60" height="88" fill="url(#df)"/><rect x="28" y="108" width="44" height="28" rx="3" fill="none" stroke="#5A3518" stroke-width="3"/><rect x="28" y="144" width="44" height="28" rx="3" fill="none" stroke="#5A3518" stroke-width="3"/>
       <rect x="46" y="120" width="8" height="4" fill="#FBD98C"/><rect x="46" y="156" width="8" height="4" fill="#FBD98C"/><rect x="170" y="96" width="12" height="88" fill="#6A4020"/>`,
      lg('dt', ['#E2B07A', '#C08A55']) + lg('df', ['#9A6234', '#6A4020'], 1, 0)) },
    lamp: { name: { en: 'Desk lamp', fr: 'Lampe', es: 'Lámpara' }, ground: 'floor', svg: P(
      `<ellipse cx="100" cy="182" rx="40" ry="8" fill="url(#lb)"/><rect x="95" y="80" width="10" height="100" fill="url(#lp)"/>
       <path d="M60 85 L80 30 h40 L140 85z" fill="url(#ls)"/><ellipse cx="100" cy="85" rx="40" ry="8" fill="#FFF1A8"/><path d="M84 36 l-12 40" stroke="rgba(255,255,255,.45)" stroke-width="6"/>`,
      lg('lb', ['#4A5164', '#252A36']) + lg('lp', ['#9AA0B8', '#4A5164'], 1, 0) + lg('ls', ['#7FD6C8', '#2A9D8F', '#17594F'], 1, 0)) },
    key: { name: { en: 'Key', fr: 'Clé', es: 'Llave' }, ground: 'floor', svg: P(
      `<g transform="translate(0 30)"><circle cx="60" cy="100" r="30" fill="url(#gold)"/><circle cx="60" cy="100" r="14" fill="none"/><circle cx="60" cy="100" r="13" fill="rgba(0,0,0,.35)"/>
       <rect x="86" y="93" width="90" height="14" rx="4" fill="url(#gold)"/><rect x="150" y="107" width="10" height="20" fill="#9C6A1C"/><rect x="166" y="107" width="10" height="14" fill="#9C6A1C"/><circle cx="50" cy="88" r="7" fill="rgba(255,255,255,.6)"/></g>`,
      lg('gold', ['#FBD98C', '#E9A93A', '#9C6A1C'], 1, 1)) },
    note: { name: { en: 'Paper note', fr: 'Note', es: 'Nota' }, ground: 'floor', svg: P(
      `<path d="M30 150 L150 132 L176 168 L52 186z" fill="#E9DCC0"/><path d="M30 146 L150 128 L176 164 L52 182z" fill="url(#pn)"/>
       <path d="M58 156 l80 -12 M64 166 l84 -12 M70 175 l60 -9" stroke="#5B5F80" stroke-width="3"/>`, lg('pn', ['#FFFDF5', '#EFE6CF'], 1, 1)) },
    potion: { name: { en: 'Potion', fr: 'Potion', es: 'Poción' }, ground: 'floor', svg: P(
      `<rect x="88" y="30" width="24" height="14" rx="3" fill="#8A5A30"/><rect x="90" y="44" width="20" height="30" fill="rgba(200,230,255,.6)"/>
       <circle cx="100" cy="130" r="54" fill="rgba(200,230,255,.45)"/><path d="M48 135 a52 52 0 0 0 104 0 q-26 -12 -52 0 t-52 0z" fill="url(#pl)"/>
       <ellipse cx="80" cy="108" rx="12" ry="20" fill="rgba(255,255,255,.55)" transform="rotate(25 80 108)"/>`,
      lg('pl', ['#E07AF0', '#8E2AA6', '#4A0F5C'], 1, 1)) },
    computer: { name: { en: 'Computer', fr: 'Ordinateur', es: 'Computadora' }, ground: 'floor', svg: P(
      `<rect x="25" y="30" width="150" height="105" rx="8" fill="url(#cm)"/><rect x="35" y="40" width="130" height="85" rx="4" fill="url(#cs)"/>
       <path d="M40 45 l50 0 l-40 60z" fill="rgba(255,255,255,.18)"/><rect x="90" y="135" width="20" height="30" fill="#252A36"/><path d="M60 180 l20 -18 h40 l20 18z" fill="url(#cm)"/>
       <text x="100" y="92" text-anchor="middle" font-family="monospace" font-size="22" fill="#E8F6FF">****</text>`,
      lg('cm', ['#4A5164', '#252A36'], 1, 1) + lg('cs', ['#A9E2FF', '#3E8FD6'], 1, 1)) },
    painting: { name: { en: 'Painting', fr: 'Tableau', es: 'Cuadro' }, ground: 'wall', svg: P(
      `<rect x="20" y="30" width="160" height="130" rx="4" fill="url(#gold)"/><rect x="34" y="44" width="132" height="102" fill="url(#ps)"/>
       <path d="M34 146 l40 -50 l30 30 l24 -20 l38 40z" fill="#2F6B2A"/><circle cx="135" cy="72" r="14" fill="#FBD98C"/>`,
      lg('gold', ['#FBD98C', '#E9A93A', '#9C6A1C'], 1, 1) + lg('ps', ['#A9E2FF', '#E8F6FF'])) },
    clock: { name: { en: 'Wall clock', fr: 'Horloge', es: 'Reloj' }, ground: 'wall', svg: P(
      `<circle cx="100" cy="100" r="78" fill="url(#ck)"/><circle cx="100" cy="100" r="64" fill="#FFFDF5"/>` +
      Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<rect x="97" y="40" width="6" height="${i % 3 ? 8 : 14}" fill="#2B2D42" transform="rotate(${i * 30} 100 100)"/>`; }).join('') +
      `<rect x="96" y="58" width="8" height="46" rx="3" fill="#2B2D42" transform="rotate(-50 100 100)"/><rect x="97" y="48" width="6" height="56" rx="3" fill="#8E1B1B" transform="rotate(80 100 100)"/><circle cx="100" cy="100" r="7" fill="#E9A93A"/>`,
      lg('ck', ['#C08A55', '#6A4020'], 1, 1)) },
    plant: { name: { en: 'Potted plant', fr: 'Plante', es: 'Planta' }, ground: 'floor', svg: P(
      `<path d="M100 120 q-60 -30 -70 -90 q50 20 70 90 M100 120 q60 -30 70 -100 q-55 25 -70 100 M100 120 q-10 -60 0 -110 q15 50 0 110" fill="url(#lf)"/>
       <path d="M62 120 h76 l-10 62 h-56z" fill="url(#pt)"/><rect x="58" y="114" width="84" height="14" rx="3" fill="#C9744A"/>`,
      lg('lf', ['#7BC96A', '#2F6B2A'], 1, 1) + lg('pt', ['#D98A5E', '#A04E2A', '#6E2E14'], 1, 0)) },
    crate: { name: { en: 'Crate', fr: 'Caisse', es: 'Caja' }, ground: 'floor', svg: P(
      `<rect x="30" y="50" width="140" height="132" fill="url(#cr)"/><rect x="30" y="50" width="140" height="14" fill="#C08A55"/><rect x="30" y="168" width="140" height="14" fill="#6A4020"/>
       <rect x="30" y="50" width="14" height="132" fill="#C08A55"/><rect x="156" y="50" width="14" height="132" fill="#6A4020"/><path d="M44 64 L156 168" stroke="#7A4A22" stroke-width="14"/>`,
      lg('cr', ['#B57A44', '#8A5A30'], 1, 1)) },
    keypad: { name: { en: 'Keypad', fr: 'Clavier', es: 'Teclado' }, ground: 'wall', svg: P(
      `<rect x="50" y="20" width="100" height="160" rx="10" fill="url(#kp)"/><rect x="62" y="32" width="76" height="26" rx="3" fill="#17594F"/><text x="100" y="52" text-anchor="middle" font-family="monospace" font-size="18" fill="#7FD6C8">----</text>` +
      Array.from({ length: 12 }, (_, i) => `<rect x="${64 + (i % 3) * 25}" y="${68 + Math.floor(i / 3) * 26}" width="20" height="20" rx="4" fill="url(#kb)"/>`).join(''),
      lg('kp', ['#5B6178', '#252A36'], 1, 1) + lg('kb', ['#E0E4F0', '#9AA0B8'])) },
    mug: { name: { en: 'Mug', fr: 'Tasse', es: 'Taza' }, ground: 'floor', svg: P(
      `<path d="M140 100 q36 0 36 30 t-36 30" stroke="#2A9D8F" stroke-width="14" fill="none"/><path d="M60 80 h84 v86 q0 16 -16 16 h-52 q-16 0 -16 -16z" fill="url(#mg)"/>
       <ellipse cx="102" cy="80" rx="42" ry="10" fill="#17594F"/><ellipse cx="102" cy="82" rx="36" ry="7" fill="url(#cf)"/><rect x="70" y="92" width="10" height="60" rx="5" fill="rgba(255,255,255,.4)"/>`,
      lg('mg', ['#7FD6C8', '#2A9D8F', '#17594F'], 1, 0) + lg('cf', ['#7A4420', '#3B1E0C'])) },
    statue: { name: { en: 'Statue', fr: 'Statue', es: 'Estatua' }, ground: 'floor', aspect: 0.6, svg: P(
      `<rect x="55" y="150" width="90" height="35" fill="url(#st)"/><path d="M75 150 q-8 -60 25 -80 q33 20 25 80z" fill="url(#st)"/><circle cx="100" cy="52" r="22" fill="url(#st)"/><path d="M84 40 q16 -14 30 2" stroke="rgba(255,255,255,.5)" stroke-width="4" fill="none"/>`,
      lg('st', ['#E8E6EF', '#A9A6B8', '#6E6A80'], 1, 0)) },
    torch: { name: { en: 'Wall torch', fr: 'Torche', es: 'Antorcha' }, ground: 'wall', svg: P(
      `<path d="M85 100 h30 l-8 80 h-14z" fill="url(#tw)"/><path d="M100 20 q30 40 14 70 q-14 14 -28 0 q-16 -30 14 -70z" fill="url(#fl)"/><path d="M100 50 q12 20 4 36 h-8 q-8 -16 4 -36z" fill="#FFF1A8"/>`,
      lg('tw', ['#9A6234', '#5A3518'], 1, 0) + lg('fl', ['#FFD25A', '#FF7A1A', '#C2300E'])) }
  };
  const EMOJI = {
    objects: '🔑🗝️🔒🔓📦🧰🗃️🗄️📜📖📕📚✉️📝📎✂️🖊️🔦🕯️💡🔋🧲🧪⚗️🔬🔭💊🩹⌛⏰🕰️📷📺💻🖥️⌨️🖱️📱☎️📡🎒👓🧭🗺️🧩🎲♟️🎨🖼️🪞🪑🛏️🚪🪟🧸🎁💎💍👑🪙💰🏺⚱️🗿🦴💀🕸️🧿🔮🪄⚙️🔧🔨🪛⛓️🧯🪜🧹🧺🎻🎹🥁🎺🍎🍌🥕🧀🍪☕🍵🧃🌵🌲🌸🍄🐈🐕🦉🐍🦇🕷️🐟⭐🌙☀️⚡🔥💧❄️',
    arrows: '⬅️➡️⬆️⬇️↩️↪️🔙🚪'
  };
  g.ART = {
    BACKGROUNDS, PROPS, EMOJI,
    bgURL(key) { const b = BACKGROUNDS[key] || BACKGROUNDS.blank; return b._url || (b._url = svgURL(b.svg())); },
    propURL(key) { const p = PROPS[key]; return p ? (p._url || (p._url = svgURL(p.svg))) : ''; },
    emojiList(s) { return Array.from(new Intl.Segmenter ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : s); }
  };
})(window);
