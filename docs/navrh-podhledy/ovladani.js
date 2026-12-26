/* Ovládání makety: stavy, pohledy, klik a tah v půdorysu, Zpět a Znovu. Vše mění jen model S.m, zbytek se dopočte. */
let K = null;
const POHL = [['np', '1.NP'], ['pod', 'Podhledy 1.NP'], ['rez', 'Řez A–A'], ['3d', '3D zdola'], ['list', 'Výkres D.1.1-12'], ['vyp', 'Výpis podhledů']];
const vych = (o) => Object.assign(S, { m: mHotovy(), sel: null, tab: 'pridat', arm: null, page: null, pr: 'rovny', v: 2650, kam: 0, sk: 'PO1', view: 'pod', okna: true, zas: [], znovu: [], ai: 0, pk: { k: 1, v: 2500, kol: 900, sklon: 40, sk: 'PO4' }, volny: false, rada: '', duch: null, najet: false, lupa: false, kos: {} }, o);
const STAVY = {
  novy: ['Nový podhled', () => vych({ m: mPrazdny(), view: 'np', okna: false })],
  rovny: ['Rovný podhled', () => vych({ m: mZaklad() })],
  hotovy: ['Hotový obývák', () => vych({})],
  uroven: ['Ostrůvek', () => vych({ sel: { k: 'uroven', id: 'u4' }, tab: 'nastavit' })],
  led: ['LED kaslík', () => vych({ sel: { k: 'hrana', id: 'u1|u2' }, tab: 'nastavit' })],
  zaclony: ['Záclonový kaslík', () => vych({ sel: { k: 'stena', id: 'b' }, tab: 'nastavit' })],
  nastaveni: ['Nastavení', () => vych({ tab: 'nastavit' })],
  kazety: ['Kazety', () => { vych({ m: { ...mZaklad(2600), typ: 'PO5' }, sel: { k: 'uroven', id: 'u1' }, tab: 'nastavit' }); }],
  ai: ['Popsat slovy', () => vych({ m: mZaklad(), page: 'ai' })],
  podkrovi: ['Podkroví', () => vych({ view: 'pk', okna: false, tab: 'nastavit' })],
  zdola: ['3D zdola', () => vych({ view: '3d' })],
  vykres: ['Výkres', () => vych({ view: 'list', okna: false, tab: 'nastavit' })],
  vypis: ['Výpis', () => vych({ view: 'vyp', okna: false, tab: 'nastavit' })],
};
let STAV = 'hotovy', cas;
function stav(n) { STAV = STAVY[n] ? n : 'hotovy'; STAVY[STAV][1](); vykresli(); }
const rekni = (t) => { S.rada = t; clearTimeout(cas); cas = setTimeout(() => { S.rada = ''; rada(); }, 4500); };
/** Každá změna modelu jde tudy: jeden krok Zpět. */
function zmen(fn) { S.zas.push(JSON.stringify(S.m)); S.znovu = []; fn(S.m); if (S.zas.length > 60) S.zas.shift(); }
function krok(z, na) { if (!z.length) return; na.push(JSON.stringify(S.m)); S.m = JSON.parse(z.pop()); K = spocti(S.m); const v = S.sel; if (v && ((v.k === 'uroven' && !uId(S.m, v.id)) || (v.k === 'zn' && !S.m.sv[v.id]) || (v.k === 'hrana' && !vybrHr().length))) S.sel = null; S.ai = 0; S.arm = null; if (!S.m.je) { S.sel = null; S.tab = 'pridat'; if (S.view !== 'np') S.view = 'np'; } }

/* ---- změny modelu ---- */
function zaloz(pr, v, sk, r) {
  const m = mZaklad(v); m.typ = sk;
  if (r) Object.assign(m.u[0], r);
  const pr2 = (u, e) => { m.u.push({ id: 'u2', ...u }); m.n = 3; if (e) m.e['u1|u2'] = e; };
  if (pr === 'pasled') pr2({ k: 'pas', n: 'Pás po obvodu', w: 500, v: v - 150 }, 'led');
  if (pr === 'zvyseni') { m.u[0].v = v - 150; pr2({ k: 'zvyseni', n: 'Zvýšený střed', x: 900, y: 900, w: MIST.w - 1800, h: MIST.h - 1800, v }, 'led'); }
  if (pr === 'snizeni') pr2({ k: 'snizeni', n: 'Nad linkou', x: 0, y: 0, w: 3600, h: 1500, v: 2400 });
  if (pr === 'ostruvek') pr2({ k: 'ostruvek', n: 'Ostrůvek', x: 1000, y: 2250, w: 1800, h: 900, v: v - 200 });
  S.zas.push(JSON.stringify(S.m)); S.znovu = []; S.m = m; Object.assign(S, { view: 'pod', okna: true, arm: null, sel: null, tab: 'pridat', duch: null });
  rekni(r ? 'Podhled s vlastním obrysem je hotový. Teď můžete přidat úrovně.' : 'Podhled je v celé místnosti. Přidejte úroveň, hranu nebo světla.');
}
const VEL = { snizeni: [1800, 900], ostruvek: [1800, 900], zvyseni: [2400, 1500], obrys: [1800, 1200] };
function pridejU(k, r) {
  let id; zmen((m) => {
    id = 'u' + m.n++; const z = m.u[0].v;
    if (k === 'pas') { m.u.splice(1, 0, { id, k, n: 'Pás po obvodu', w: 500, v: z - 150 }); return; }
    m.u.push({ id, k: k === 'obrys' ? 'snizeni' : k, n: { snizeni: 'Sníženina', ostruvek: 'Ostrůvek', zvyseni: 'Zvýšený střed', obrys: 'Vlastní obrys' }[k], ...r, v: k === 'zvyseni' ? Math.min(STROP - 45, z + 100) : z - 200 });
  });
  Object.assign(S, { arm: null, duch: null, sel: { k: 'uroven', id }, tab: 'nastavit' });
}
function dejHranu(typ) {
  const v = S.sel;
  zmen((m) => {
    if (v.k === 'stena') { m.w[v.id] = typ; return; }
    const l = v.k === 'uroven' ? K.hrany.filter((h) => (h.lo === v.id || h.hi === v.id) && (h.hi[0] !== 'w' || h.hi === 'w0')) : vybrHr();
    for (const h of l) { if (v.k === 'hrana' && v.id === h.id) m.eu[h.id] = typ; else { m.e[h.par] = typ; for (const e of Object.keys(m.eu)) if (e.startsWith(h.par + '|')) delete m.eu[e]; } }
  });
}
function smaz() {
  const v = S.sel; if (!v) return;
  if (v.k === 'zn') zmen((m) => m.sv.splice(v.id, 1));
  else if (v.k === 'uroven') { if (v.id === 'u1') { S.zas.push(JSON.stringify(S.m)); S.m = mPrazdny(); S.view = 'np'; S.okna = false; rekni('Podhled je smazaný. Zpět ho vrátí.'); } else zmen((m) => { m.u = m.u.filter((u) => u.id !== v.id); for (const e of Object.keys(m.e)) if (e.split('|').includes(v.id)) delete m.e[e]; }); }
  else if (v.k === 'hrana') { S.sel = v; dejHranu('celo'); return; } else { zmen((m) => { m.w[v.id] = 'pevne'; }); return; }
  S.sel = null; S.tab = 'pridat';
}
const bunka = (x, y) => K.bunky.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
/** Souvislý obdélník úrovně kolem buňky: u sníženiny celá, u pásu jedna strana. */
function rozsah(b) {
  const u = uId(S.m, b.o); if (u.x !== undefined) return u;
  const jde = (dx, dy) => { let c = b; for (;;) { const n = K.bunky.find((q) => q.o === b.o && (dx ? q.y === b.y && (dx > 0 ? q.x === c.x + c.w : q.x + q.w === c.x) : q.x === b.x && (dy > 0 ? q.y === c.y + c.h : q.y + q.h === c.y))); if (!n) return c; c = n; } };
  const [l, p, n, d] = [jde(-1, 0), jde(1, 0), jde(0, -1), jde(0, 1)], w = p.x + p.w - l.x, h = d.y + d.h - n.y;
  if (u.k === 'pas') return w > h ? { x: l.x, w, y: b.y, h: b.h } : { x: b.x, w: b.w, y: n.y, h };
  return { x: l.x, w, y: n.y, h };
}
function dejZnak(k, x, y) {
  const b = bunka(x, y); if (!b || b.o[0] === 'w') { rekni('Tady podhled není. Klikněte do jeho plochy.'); return; }
  zmen((m) => {
    if (k !== 'rada') { m.sv.push({ k, x: Math.round(x / 50) * 50, y: Math.round(y / 50) * 50 }); return; }
    const c = rozsah(b), vod = c.w >= c.h, L = vod ? c.w : c.h, n = Math.max(1, Math.round(L / 900));
    for (let i = 0; i < n; i++) { const q = (vod ? c.x : c.y) + ((i + 0.5) * L) / n; m.sv.push({ k: 'bod', x: Math.round(vod ? q : c.x + c.w / 2), y: Math.round(vod ? c.y + c.h / 2 : q) }); }
  });
}
/** Přichycení obdélníku ke stěnám, na osu místnosti a osu stolu; jinak po 50 mm. */
function chyt(r) {
  const o = { ...r }, f = (a, d, M, os) => { for (const [c, n] of [[0, 0], [M - d, M - d], [(M - d) / 2, (M - d) / 2], [os - d / 2, os - d / 2]]) if (Math.abs(a - c) < 130) return Math.round(n); return Math.max(0, Math.min(M - d, Math.round(a / 50) * 50)); };
  o.x = f(o.x, o.w, MIST.w, 1900); o.y = f(o.y, o.h, MIST.h, 2700); return o;
}
const zTahu = (a, b) => { const g = (v, M) => { v = Math.max(0, Math.min(M, v)); return v < 130 ? 0 : v > M - 130 ? M : Math.round(v / 50) * 50; }; const [x1, x2] = [g(a[0], MIST.w), g(b[0], MIST.w)].sort((p, q) => p - q), [y1, y2] = [g(a[1], MIST.h), g(b[1], MIST.h)].sort((p, q) => p - q); return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; };

/* ---- vykreslení ---- */
const VB = { np: [-1000, -650, 8900, 6300], pod: [-700, -600, 8300, 6350], rez: [-900, -3200, 6700, 3550] };
const svg = (vb, s, kl = '') => `<svg class="v ${kl}" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet">${s}</svg>`;
const duch = () => (S.duch ? (S.duch.zn ? `<g style="opacity:.65">${znak(S.duch.zn === 'rada' ? 'bod' : S.duch.zn, S.duch.x, S.duch.y, 'on')}</g>` : `<rect class="duch" x="${S.duch.x}" y="${S.duch.y}" width="${S.duch.w}" height="${S.duch.h}"/>`) : '');
const rezA = () => `<path class="znr" d="M1900 -330v200M1900 -330h170M1900 ${MIST.h + 330}v200M1900 ${MIST.h + 530}h170"/><text class="tlus" x="1700" y="-200" font-size="200">A</text><text class="tlus" x="1700" y="${MIST.h + 520}" font-size="200">A</text>`;
function tabVyp() {
  const m = S.m, v = vymery(m, K), T = (h, r, p) => `<table><thead><tr>${h.map((n, i) => `<th class="${i > 1 ? 'c' : ''}">${n}</th>`).join('')}</tr></thead><tbody>${r.map((q) => `<tr>${q.map((n, i) => `<td class="${i > 1 ? 'c' : ''}">${n}</td>`).join('')}</tr>`).join('')}</tbody>${p ? `<tfoot><tr>${p.map((n, i) => `<td class="${i > 1 ? 'c' : ''}">${n}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
  if (!m.je) return '<div class="tab"><h2>Výpis podhledů</h2><p class="pozn">V projektu zatím žádný podhled není.</p></div>';
  const zac = 'trbl'.split('').filter((q) => m.w[q][0] === 'g').reduce((s, q) => s + (q === 't' || q === 'b' ? MIST.w : MIST.h) / 1000, 0);
  return `<div class="tab"><h2>Podhledy</h2>${T(['Ozn.', 'Skladba a úroveň', 'Místnost', 'Světlá výška', 'Plocha'], v.ur.filter(([, a]) => a).map(([u, a]) => [`<b>${sklU(m, u)}</b>`, `${SKL[sklU(m, u)].d}<br><small>${u.n}</small>`, MIST.cislo, `${mm(u.v)} mm`, `${cz(a)} m²`]), ['', 'Celkem', '', '', `${cz(v.plocha)} m²`])}
  ${K.hrany.length ? `<h2>Čela a kaslíky</h2>${T(['Ozn.', 'Druh', 'Výška', 'Délka', 'Rozvinutá plocha'], Object.entries(v.kasl).map(([t, r]) => [`<b>${t[0] === 'g' ? 'KZ' : t.startsWith('led') ? 'KL' : 'Č'}</b>`, NAZH[t], [...r.dz].sort((a, b) => a - b).join(' / ') + ' mm', `${cz(r.d)} m`, `${cz(r.a)} m²`]), ['', 'Celkem', '', '', `${cz(v.cela)} m²`])}` : ''}
  <h2>Délky a kusy</h2>${T(['', 'Položka', 'Množství'], [['', 'Napojení na stěny', `${cz(v.stena)} m`], ...(v.led ? [['', 'LED pásek v hliníkovém profilu', `${cz(v.led)} m`]] : []), ...(zac ? [['', 'Záclonová kolejnice dvojitá', `${cz(zac)} m`]] : []), ...Object.entries(v.kus).map(([k, n]) => ['', NAZS[k], `${n} ks`])])}
  <p class="pozn" style="margin-top:1.4rem">Plochy bez prořezu. Čela a kaslíky jsou v rozvinuté ploše, tak je počítá i český ceník suché výstavby.</p></div>`;
}
function plocha() {
  const v = S.view, m = S.m, sv = mm(vymery(m, K).min), dve = S.okna && ['np', 'pod', '3d'].includes(v), zb = S.arm || !m.je;
  const P = {
    np: () => svg(VB.np, pudorys(m, K, { klik: m.je, vyb: S.sel, najet: S.najet, sv }) + duch(), 'pl'),
    pod: () => svg(VB.pod, VZORY() + pudorys(m, K, { podh: 1, klik: m.je, vyb: S.sel, sklad: new Set(m.u.map((u) => sklU(m, u))).size > 1 }) + duch() + (dve ? rezA() : ''), 'pl'),
    rez: (h) => svg(h ? [-700, -3120, 6300, 1560] : VB.rez, rezMist(m, K, 'y', 1900, { t: h ? 95 : 130 })),
    '3d': () => svg([-420, -340, 840, 700], pohled3d(m, K), 'bb'),
    list: () => `<div class="roluj">${svg([0, 0, 420, 297], list(m, K), S.lupa ? 'lupa' : '')}</div><button class="b lupab" data-a="lupa">${S.lupa ? 'Celý list' : 'Zvětšit'}</button>`,
    vyp: () => `<div class="roluj">${tabVyp()}</div>`,
    pk: () => svg([-700, -3000, 6600, 4000], podkrovi(S.pk).s, 'bb'),
  };
  const jm = { np: 'Půdorys 1.NP', pod: 'Výkres podhledů 1.NP', rez: 'Řez A–A', '3d': '3D zdola', list: 'D.1.1-12 Podhledy 1.NP', vyp: 'Výpis podhledů', pk: 'Řez podkrovím' };
  const p = $('#plocha'), rol = p.querySelector('.roluj'), kde = rol && [rol.scrollLeft, rol.scrollTop];
  p.className = `plocha${dve ? ' dve' : ''}${zb ? ' zbran' : ''}`;
  p.innerHTML = `<div class="hl">${P[v]()}<span class="jm">${jm[v]}</span></div>${dve ? `<div class="rz">${P.rez(1)}<span class="jm">Řez A–A, horní část</span></div>` : ''}<div class="rada hide" role="status"></div>`;
  for (const s of p.querySelectorAll('svg.bb')) { const b = s.getBBox(), o = b.width * 0.04; s.setAttribute('viewBox', `${b.x - o} ${b.y - o} ${b.width + 2 * o} ${b.height + 2 * o}`); }
  const r2 = p.querySelector('.roluj'); if (r2 && kde) [r2.scrollLeft, r2.scrollTop] = kde;
  rada();
}
function rada() {
  const a = S.arm, m = S.m;
  const t = S.rada || (!m.je && S.view !== 'pk' ? (S.kam ? 'Tažením nakreslete obrys podhledu.' : 'Klikněte do místnosti, podhled vyplní její obrys.') : !a ? '' : VEL[a] ? 'Kliknutím položíte, tažením dáte vlastní rozměr. Esc zruší.' : HRANY.includes(a) ? 'Klikněte na hranu mezi dvěma výškami. Esc zruší.' : USTENY.includes(a) ? 'Klikněte ke stěně. Esc zruší.' : a === 'rada' ? 'Klikněte do úrovně, bodovky se v ní rozdělí samy. Esc zruší.' : 'Klikněte do podhledu. Esc zruší.');
  const e = $('.rada'); if (e) { e.textContent = t; e.classList.toggle('hide', !t); }
}
function panel() {
  const m = S.m, v = S.sel, pk = S.view === 'pk'; let n = 'Podhled', p = `${MIST.cislo} ${MIST.nazev}`, o = uobr('pas'), t;
  if (S.page === 'ai') t = sAi();
  else if (pk) { n = 'Podhled v podkroví'; p = 'Drží se krokví a kleštin'; o = '<svg class="pic" viewBox="0 0 100 62"><path class="sdk0" d="M10 58V44L38 20H62L90 44V58" stroke-width="6"/></svg>'; t = sPodkrovi(); }
  else if (!m.je) { n = 'Nový podhled'; p = 'Vyberte předlohu a klikněte do místnosti'; o = uobr(S.pr); t = sNovy(); }
  else {
    if (v?.k === 'uroven') { const u = uId(m, v.id); n = u.n; p = `Úroveň podhledu, ${vm(u.v)}`; o = uobr({ zaklad: 'rovny' }[u.k] || u.k); }
    if (v?.k === 'hrana') { const h = vybrHr()[0]; n = NAZH[h.typ]; p = h.hi === 'w0' ? 'Volný okraj podhledu' : `Hrana ${uId(m, h.lo).n} / ${uId(m, h.hi).n}`; o = obrRez(h.typ); }
    if (v?.k === 'stena') { n = NAZH[m.w[v.id]]; p = `Stěna ${STRANY[v.id]}`; o = obrRez(m.w[v.id]); }
    if (v?.k === 'zn') { n = NAZS[m.sv[v.id].k]; p = 'Zařízení v podhledu'; o = zobr(m.sv[v.id].k); }
    t = S.tab === 'nastavit' ? sNastavit() : sPridat();
  }
  const dv = m.je && !pk && !S.page && (!v || v.k === 'uroven');
  const e = $('#panel'), po = e.querySelector('.p-in')?.scrollTop || 0, kl = [n, S.tab, S.page].join();
  e.innerHTML = `<div class="p-hd">${o}<div><h2>${n}</h2><p>${p}</p></div><div class="p-ak">${v && m.je ? `<button class="x" data-a="smaz" title="${v.k === 'hrana' || v.k === 'stena' ? 'Vrátit na obyčejné' : 'Smazat'}" aria-label="Smazat">${ik(I.kos)}</button><button class="x" data-a="zrus" title="Celý podhled" aria-label="Zrušit výběr">${ik(I.x)}</button>` : ''}</div></div>${dv ? `<div class="seg" role="group"><button data-tab="pridat" aria-pressed="${S.tab === 'pridat'}">Přidat</button><button data-tab="nastavit" aria-pressed="${S.tab === 'nastavit'}">Nastavit</button></div>` : ''}<div class="p-in">${t}</div>`;
  if (e.dataset.kl === kl) e.querySelector('.p-in').scrollTop = po; e.dataset.kl = kl;
}
const PAL = [['Modelovat', [['Stěna', 'M2 6h12M2 10h12M5 6v4M10 6v4'], ['Okno', 'M2 5h12v6H2zM2 8h12'], ['Dveře', 'M3 13V3h1M4 13A10 10 0 0 0 13 4'], ['Deska', 'M2 9l6-4 6 4-6 4z'], ['Podhled', 'M2 3h12M5 3v5M11 3v5M2 8h4v3h4V8h4'], ['Střecha', 'M2 10l6-6 6 6'], ['Schodiště', 'M2 13h3v-3h3V7h3V4h3'], ['Místnost', 'M3 3h10v10H3zM6 8h4'], ['Nábytek', 'M3 3h10v9H3zM8 3v9M4 12v2M12 12v2']]], ['Dokumentovat', [['Kóta', 'M2 8h12M3 5v6M13 5v6'], ['Popisek', 'M3 3h10v6H7l-3 3V9H3z'], ['Řez', 'M2 12l12-8M2 12v-3M14 4v3'], ['Výkres', 'M4 2h6l3 3v9H4z']]], ['Kreslit 2D', [['Čára', 'M3 13L13 3'], ['Oblouk', 'M3 12A9 9 0 0 1 12 3'], ['Šrafa', 'M3 3h10v10H3zM3 8l5-5M3 13L13 3M8 13l5-5'], ['Text', 'M4 4h8M8 4v9']]]];
function vykresli() {
  K = spocti(S.m); panel(); plocha();
  $('#zal').innerHTML = [...POHL, ...(S.view === 'pk' ? [['pk', 'Řez podkrovím']] : [])].map(([k, n]) => `<button data-v="${k}" aria-pressed="${S.view === k}">${n}</button>`).join('') + `<button class="okna" data-a="okna" aria-pressed="${S.okna}">Dvě okna</button>`;
  $('#zpet').disabled = !S.zas.length; $('#znovu').disabled = !S.znovu.length;
  for (const b of document.querySelectorAll('[data-stav]')) b.setAttribute('aria-pressed', b.dataset.stav === STAV);
  $('#pocty').textContent = S.m.je ? `Světlá výška ${mm(vymery(S.m, K).min)} mm` : 'Světlá výška 2 800 mm';
}

/* ---- klik v panelu ---- */
const vyber = (k, id) => { Object.assign(S, { sel: { k, id }, arm: null, duch: null, page: null, tab: 'nastavit' }); };
const zrus = () => Object.assign(S, { sel: null, arm: null, duch: null, page: null, tab: 'pridat' });
const AKCE = {
  zpetP: () => { S.page = null; S.ai = 0; }, zrus, smaz, okna: () => { S.okna = !S.okna; if (S.okna && !['np', 'pod', '3d'].includes(S.view)) S.view = 'pod'; }, lupa: () => { S.lupa = !S.lupa; },
  undo: () => krok(S.zas, S.znovu), redo: () => krok(S.znovu, S.zas),
  zosa: () => { const z = S.m.sv[S.sel.id], b = bunka(z.x, z.y); if (b) zmen((m) => Object.assign(m.sv[S.sel.id], b.w < b.h ? { x: Math.round(b.x + b.w / 2) } : { y: Math.round(b.y + b.h / 2) })); },
  uosa: () => zmen((m) => { const u = uId(m, S.sel.id); u.x = (MIST.w - u.w) / 2; u.y = (MIST.h - u.h) / 2; }),
  ustul: () => zmen((m) => Object.assign(uId(m, S.sel.id), { x: 1000, y: 2250, w: 1800, h: 900 })),
  vazba: () => { S.volny = !S.volny; rekni(S.volny ? 'Obrys je volný, změna stěn s ním nehne.' : 'Podhled se drží obrysu místnosti.'); },
  vypis: () => { S.view = 'vyp'; }, predl: () => rekni('Předloha je uložená a příště bude mezi obrázky u nového podhledu.'),
  ed2: () => rekni('V programu se tu otevře Editor 2D s řezem hrany.'), aiprof: () => { S.page = 'ai'; },
  ainavrh: () => { S.zas.push(JSON.stringify(S.m)); S.znovu = []; S.m = mHotovy(); S.ai = 2; S.view = 'pod'; S.sel = null; S.okna = true; },
  aizpet: () => { krok(S.zas, S.znovu); S.page = 'ai'; }, aiok: () => { S.ai = 0; S.page = null; rekni('Hotovo. Každou část upravíte kliknutím.'); },
};
const SEGA = {
  kam: (i) => { S.kam = i; }, roh: (i) => zmen((m) => { uId(m, S.sel.id).roh = i; }),
  rozsah: (i) => { const h = K.hrany.find((q) => q.id === (S.sel.us || S.sel.id)) || vybrHr()[0]; if (i) S.sel = { k: 'hrana', id: h.id, us: h.id }; else { zmen((m) => { m.e[h.par] = h.typ; for (const e of Object.keys(m.eu)) if (e.startsWith(h.par + '|')) delete m.eu[e]; }); S.sel = { k: 'hrana', id: h.par, us: h.id }; } },
  steny: (i) => { if (i) zmen((m) => { for (const q of 'trbl') m.w[q] = m.w[S.sel.id]; }); },
};
function dlazdice(f) {
  const v = S.sel; S.rada = '';
  if (f === 'aiu') { S.page = 'ai'; return; }
  if (f === 'pas') { const u = S.m.u.find((q) => q.k === 'pas'); if (u) { vyber('uroven', u.id); rekni('Pás po obvodu už tu je. Změňte jeho šířku nebo výšku.'); } else pridejU('pas'); return; }
  if (HRANY.includes(f) && (v?.k === 'hrana' || v?.k === 'uroven')) return dejHranu(f);
  if (USTENY.includes(f) && v?.k === 'stena') return dejHranu(f);
  if (HRANY.includes(f) && !K.hrany.some((h) => h.hi[0] !== 'w' || h.hi === 'w0')) return rekni('Podhled má jednu výšku. Nejdřív přidejte úroveň, hrana vznikne sama.');
  S.arm = S.arm === f ? null : f; S.duch = null; if (S.arm && S.view !== 'np') S.view = 'pod';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.stav) { if (location.hash === '#' + d.stav) stav(d.stav); else location.hash = d.stav; return; }
  if (d.v) { S.view = d.v; S.arm = null; if (d.v === 'list' || d.v === 'vyp') { S.sel = null; S.page = null; if (S.m.je) S.tab = 'nastavit'; } }
  else if (d.tab) S.tab = d.tab; else if (d.a) AKCE[d.a]?.(); else if (d.f) dlazdice(d.f);
  else if (d.pr) { S.pr = d.pr; if (d.pr === 'ai') { S.zas.push(JSON.stringify(S.m)); S.m = mZaklad(S.v); S.view = 'pod'; S.page = 'ai'; } }
  else if (d.sk) { if (S.view === 'pk') S.pk.sk = d.sk; else if (!S.m.je) S.sk = d.sk; else zmen((m) => { if (S.sel?.k === 'uroven') { const u = uId(m, S.sel.id); if (d.sk === m.typ) delete u.sk; else u.sk = d.sk; } else { m.typ = d.sk; for (const u of m.u) delete u.sk; } }); }
  else if (d.seg) SEGA[d.seg]?.(+d.i); else if (d.u) vyber('uroven', d.u); else if (d.s) { if (d.s === '0') vyber('hrana', K.hrany.find((h) => h.hi === 'w0').par); else vyber('stena', d.s); } else if (d.p) vyber('hrana', d.p);
  else if (d.pk) { S.pk.k = +d.pk; S.pk.v = [2850, 2500, 2500][d.pk]; }
  else if (d.nas !== undefined) { if (d.nas === 'Podhled') location.hash = 'novy'; else rekni(`${d.nas}: v této maketě pracuje jen Podhled.`), rada(); return; }
  else return;
  vykresli();
});
document.addEventListener('change', (e) => {
  const el = e.target, k = el.dataset.k; if (k === undefined) return;
  if (!k || (k[0] === 'x' && k !== 'x')) { S.kos[el.id] = el.value; return; }
  let n = parseFloat(String(el.value).replace(/\s/g, '').replace(',', '.')); const ok = Number.isFinite(n), mez = (a, b) => { const q = Math.max(a, Math.min(b, Math.round(n))); if (q !== Math.round(n)) rekni(`Hodnota jde od ${mm(a)} do ${mm(b)}.`); return q; };
  if (ok) {
    if (k === 'v' || k === 'pod') { const v = k === 'v' ? mez(2000, STROP - 30) : STROP - mez(30, 800); if (!S.m.je) S.v = v; else zmen((m) => { uId(m, S.sel.id).v = v; }); }
    else if (k.startsWith('mir:')) { const [, t, q] = k.split(':'); zmen((m) => { m.miry[t][q] = q === 'pas' ? n : q === 'u' ? mez(20, 80) : mez(5, 500); }); }
    else if (k[0] === 'p') { S.pk[{ pkv: 'v', pkk: 'kol', pks: 'sklon' }[k]] = k === 'pks' ? mez(20, 55) : k === 'pkk' ? mez(0, 1800) : mez(2000, 2900); }
    else if (k[0] === 'z') zmen((m) => { m.sv[S.sel.id][k[1]] = mez(0, k === 'zx' ? MIST.w : MIST.h); });
    else if (k[0] === 'u') zmen((m) => { const u = uId(m, S.sel.id); if (k === 'uw') { u.w = u.k === 'pas' ? mez(100, 2000) : mez(200, MIST.w); if (u.k !== 'pas') u.x = Math.min(u.x, MIST.w - u.w); } if (k === 'uh') { u.h = mez(200, MIST.h); u.y = Math.min(u.y, MIST.h - u.h); } if (k === 'ux') u.x = mez(0, MIST.w - u.w); if (k === 'ur') u.x = MIST.w - u.w - mez(0, MIST.w - u.w); if (k === 'uy') u.y = mez(0, MIST.h - u.h); if (k === 'ub') u.y = MIST.h - u.h - mez(0, MIST.h - u.h); });
  }
  vykresli();
});

/* ---- myš v půdorysu ---- */
let tah = null;
const bod = (e, s) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return [p.x, p.y]; };
const uvnitr = ([x, y]) => x >= 0 && y >= 0 && x <= MIST.w && y <= MIST.h;
const plo = $('#plocha');
plo.addEventListener('pointerdown', (e) => {
  const s = e.target.closest('svg.pl'); if (!s || e.button) return;
  const p = bod(e, s), d = e.target.dataset, u = S.sel?.k === 'uroven' && uId(S.m, S.sel.id);
  tah = { p, d: { ...d }, t: 0, u: !S.arm && u && u.x !== undefined && d.u === u.id ? { ...u } : null, z: !S.arm && d.z !== undefined ? +d.z : null, puv: JSON.stringify(S.m) };
  if (S.arm || !S.m.je || tah.u || tah.z !== null) e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  const s = $('#plocha svg.pl'); if (!s) return; const nad = e.target.closest?.('svg.pl');
  if (!nad && !tah) { if (S.duch || S.najet) { S.duch = null; S.najet = false; plocha(); } return; }
  const p = bod(e, s);
  if (tah && Math.hypot(p[0] - tah.p[0], p[1] - tah.p[1]) > 90) tah.t = 1;
  const obd = VEL[S.arm] || (!S.m.je && S.kam);
  if (tah?.t && obd) { S.duch = zTahu(tah.p, p); plocha(); return; }
  if (tah?.t && tah.u) { const r = chyt({ ...tah.u, x: tah.u.x + p[0] - tah.p[0], y: tah.u.y + p[1] - tah.p[1] }); Object.assign(uId(S.m, tah.u.id), { x: r.x, y: r.y }); K = spocti(S.m); plocha(); return; }
  if (tah?.t && tah.z !== null) { const z = S.m.sv[tah.z]; z.x = Math.round(Math.max(0, Math.min(MIST.w, p[0])) / 50) * 50; z.y = Math.round(Math.max(0, Math.min(MIST.h, p[1])) / 50) * 50; S.sel = { k: 'zn', id: tah.z }; plocha(); return; }
  if (tah) return;
  if (VEL[S.arm]) { const [w, h] = VEL[S.arm]; S.duch = uvnitr(p) ? chyt({ x: p[0] - w / 2, y: p[1] - h / 2, w, h }) : null; plocha(); }
  else if (ZARIZ.includes(S.arm)) { S.duch = uvnitr(p) ? { zn: S.arm, x: p[0], y: p[1] } : null; plocha(); }
  else if (!S.m.je && !S.kam && uvnitr(p) !== S.najet) { S.najet = uvnitr(p); plocha(); }
});
window.addEventListener('pointerup', (e) => {
  if (!tah) return; const t = tah, s = $('#plocha svg.pl'); tah = null; if (!s) return; const p = bod(e, s), d = t.d;
  if (!S.m.je) { if (S.kam) { const r = zTahu(t.p, p); if (r.w > 300 && r.h > 300) zaloz('rovny', S.v, S.sk, r); else { S.duch = null; } } else if (uvnitr(p)) { S.najet = false; zaloz(S.pr, S.v, S.sk); } }
  else if (VEL[S.arm]) { const [w, h] = VEL[S.arm], r = t.t ? zTahu(t.p, p) : chyt({ x: p[0] - w / 2, y: p[1] - h / 2, w, h }); if (r.w >= 200 && r.h >= 200 && (t.t || uvnitr(p))) pridejU(S.arm, r); }
  else if (ZARIZ.includes(S.arm)) { dejZnak(S.arm, ...p); }
  else if (t.t && (t.u || t.z !== null)) { S.zas.push(t.puv); S.znovu = []; if (t.z !== null) S.tab = 'nastavit'; }
  else if (t.t) return;
  else {
    const h = d.h && K.hrany.find((q) => q.id === d.h), st = d.s || (h && h.hi[0] === 'w' && h.hi !== 'w0' ? h.hi[1] : null), a = S.arm;
    if (HRANY.includes(a)) { if (!h || st) { rekni('Tady hrana mezi výškami není. Klikněte na čáru, kde se mění výška.'); rada(); return; } S.sel = { k: 'hrana', id: h.par, us: h.id }; dejHranu(a); S.arm = null; S.tab = 'nastavit'; }
    else if (USTENY.includes(a)) { const q = st || (d.u?.[0] === 'w' ? d.u[1] : null) || blizko(p); if (q && q !== '0') { vyber('stena', q); dejHranu(a); } }
    else if (d.z !== undefined) vyber('zn', +d.z); else if (st) vyber('stena', st); else if (h) { vyber('hrana', h.par); S.sel.us = h.id; }
    else if (d.u) { if (d.u[0] === 'w') { if (d.u !== 'w0') vyber('stena', d.u[1]); else zrus(); } else vyber('uroven', d.u); } else if (d.mist && S.m.je) zrus(); else if (S.sel) zrus(); else return;
  }
  vykresli();
});
const blizko = ([x, y]) => [['l', x], ['r', MIST.w - x], ['t', y], ['b', MIST.h - y]].sort((a, b) => a[1] - b[1])[0][0];
document.addEventListener('keydown', (e) => {
  const pis = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName), c = e.ctrlKey || e.metaKey;
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.target.blur(); return; }
  if (pis) return;
  if (e.key === 'Escape') { if (S.arm) { S.arm = null; S.duch = null; } else if (S.page) S.page = null; else if (S.sel) zrus(); else return; }
  else if (e.key === 'Delete' && S.sel) smaz(); else if (c && e.key === 'z' && !e.shiftKey) { e.preventDefault(); AKCE.undo(); } else if (c && (e.key === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); AKCE.redo(); } else return;
  vykresli();
});
$('#stavy').innerHTML = '<b>Maketa:</b>' + Object.entries(STAVY).map(([k, [n]]) => `<button data-stav="${k}">${n}</button>`).join('');
$('#paleta').innerHTML = PAL.map(([n, l]) => `<p>${n}</p><div>${l.map(([a, d]) => `<button class="${a === 'Podhled' ? '' : 'nej'}" data-nas="${a}" title="${a}" aria-label="${a}" aria-pressed="${a === 'Podhled'}">${ik(d, 1.3)}</button>`).join('')}</div>`).join('');
$('#zpet').innerHTML = ik(I.undo); $('#znovu').innerHTML = ik(I.redo);
const zHashe = () => stav(location.hash.slice(1) || 'hotovy');
window.addEventListener('hashchange', zHashe); zHashe();
