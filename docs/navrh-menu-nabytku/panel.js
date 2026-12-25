/* Panel: hlava, přepínač Přidat | Nastavit, stránky, pole. Stav S, vykresli() překreslí vše. */
const $ = (s) => document.querySelector(s);
const ik = (d) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { dal: 'M6 3l5 5-5 5', zpet: 'M10 3L5 8l5 5', x: 'M4 4l8 8M12 4l-8 8', kos: 'M3 4.5h10M6.5 4.500V3h3v1.500M4.500 4.500l.6 8.500h5.800l.6 -8.500M6.800 7v3.600M9.200 7v3.600', lupa: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM11 11l3 3' };
const S = {}, SMAZ = ['pricka', 'police', 'tyc', 'celo'];
const vychozi = (o) => Object.assign(S, { scena: 'skrin', sel: null, tab: 'pridat', page: null, arm: null, q: '', v: { styl: 'st_ramova', uchytka: 'uch_madlo', uchP: 'uchSvis', sokl: 'soklZ', pant: 'pantN', vzor: 'ca_kosoctverce', podnoz: 'pod_frame', top: 'top_rect', profil: 'pr_4040', sikmina: 'sikmina', spoj: 'spojP', tyc: 'oval', calKam: 'calDeska' }, poli: 2, pov: 0, dil: null, host: 'dvere', strana: 0, odkud: null, druh: null, filtr: 'vše', rada: '', ai: null, hot: [], mezi: [] }, o);
let wide = false;
const NAZ = { skrin: ['Šatní skříň', 'S01', 'd_satni'], stul: ['Pracovní stůl', 'N02', 'd_stul'], sestava: ['Kuchyňská linka', 'K01, 7 kusů', 'd_sestava'], novy: ['Nový kus nábytku', 'vyberte druh', 'd_atyp'], skrinDil: ['Skříň s dvířky', 'S04', 'd_dvirka'], lava: ['Lavice', 'N05', 'd_lavice'], mezera: ['Dětská stěna', 'K02, 3 kusy', 'sedakMezi'] };
const rod = () => (S.scena === 'skrinDil' && S.odkud) || S.scena;
const kat = () => (KATALOG[rod()] || KATALOG.skrin).split(' ');

/* ---- stavební kousky ---- */
const dlazd = (id, o = {}) => {
  const [n, p] = F[id], on = o.volba ? S.v[o.volba] === id : S.arm === id;
  return `<button class="t" data-f="${id}"${o.volba ? ` data-v="${o.volba}"` : ''} aria-pressed="${on}">${picOf(PICOF[id] || id)}<span>${n}</span>${o.pod || p ? `<small>${o.pod || p}</small>` : ''}</button>`;
};
const dl = (ids, o) => `<div class="dl${/uchP|profil/.test(o?.volba) ? ' c4' : ''}">${ids.split(' ').filter(Boolean).map((i) => dlazd(i, o)).join('')}</div>`;
const skup = (g) => { const [n, p, s] = G[g]; return `<button class="t" data-g="${g}">${picOf(p, p[0] === 'd' && p[1] === '_' ? 'seda' : '')}<span>${n}</span></button>`; };
const cast = (n, h) => `<section>${n ? `<h3>${n}</h3>` : ''}${h}</section>`;
const pole = (l, c = 3) => `<div class="pole${c !== 3 ? ' c' + c : ''}">${l.map(([n, v, j = 'mm', k, vy]) => `<label class="f"><span>${n}</span><span class="bx">${Array.isArray(v) ? `<select${k ? ` data-k="${k}"` : ''}>${v.map((q, i) => `<option${(k === 'strana' && i === S.strana) || i === vy ? ' selected' : ''}>${q}</option>`).join('')}</select>` : `<input value="${v}"${k ? ` data-k="${k}"` : ''} inputmode="${j ? 'numeric' : 'text'}">${j ? `<i>${j}</i>` : ''}`}</span></label>`).join('')}</div>`;
const krok = (n, v, k) => `<div class="f"><span>${n}</span><div class="krok"><button data-m="${k}" aria-label="${n} méně">−</button><output>${v}</output><button data-p="${k}" aria-label="${n} více">+</button></div></div>`;
const radek = (n, p, s, d, cur) => `<button class="rad" ${d}${cur ? ' aria-current="true"' : ''}>${picOf(p, p.startsWith('d_') ? 'seda' : '')}<span><b>${n}</b><small>${s}</small></span>${ik(I.dal)}</button>`;
const mat = (n, v, c) => `<button class="mat" data-r="Vzorník materiálů: dekory, laky, látky."><i style="background:${c}"></i><span>${n}<small>${v}</small></span><em>Změnit</em></button>`;
const tl = (l) => `<div class="tlac">${l.map(([n, r, p]) => `<button class="b${p || ''}" data-r="${r}">${n}</button>`).join('')}</div>`;
const DUB = 'linear-gradient(90deg,#c9a26b,#b98d54 40%,#cfa973 60%,#b98d54)', BILA = '#f4f3ef', LAT = '#5f7f86', CERNA = '#2b2d30';
const zpet = (n) => `<button class="zpet" data-zpet>${ik(I.zpet)}${n}</button>`;

/* ---- pole pod dlaždicemi skupiny ---- */
const DOPL = {
  styl: () => cast('Míry stylu', pole([['Šířka rámu', 80], ['Zapuštění', 6], ['Rozteč lamel', 40]])) + cast('Použít na', `<div class="dl c2">${['Všechna čela', 'Jen vybrané'].map((n, i) => `<button class="t" data-w="kde" aria-pressed="${(S.v.kde || 0) == i}" data-i="${i}"><span>${n}</span></button>`).join('')}</div>`) + tl([['Nový styl', 'Kopie stylu, kterou si upravíte a pojmenujete.'], ['Smazat styl', 'Smaže vlastní styl; čela, která ho mají, dostanou hladké.']]),
  uchytka: () => cast('Míry', pole([['Od boku', 40], ['Od kraje', 60], ['Rozteč madla', ['128', '160', '192', '320'], '']])) + tl([['Další úchytka z AI', '@aiNova']]),
  kamCal: () => cast('Tloušťka a potah', pole([['Pěna', 40], ['Přesah hrany', 0]], 2)) + mat('Potah', 'látka petrolejová', LAT) + `<p class="pozn">Vzor jde na sedák, opěrák, dvířka, bok i zeď za lavicí.</p>`,
  sokl: () => cast('Rozměry', pole([['Výška', 80], ['Ustoupení', 40]], 2)) + (/soklN|nozky|nohy|kolecka|podAi/.test(S.v.sokl) ? cast('Nožky', `<div class="pole">${krok('Počet', S.v.noh || 4, 'noh')}${pole([['Řada', ['Podle výšky', '80', '100', '120', '150']]], 1)}${pole([['Zadní', ['Ano', 'Ne']]], 1)}</div>` + pole([['Od čela', 50], ['Od zad', 50], ['Od boku', 60]])) + (S.v.sokl === 'soklN' ? pole([['Klipy lišty', ['Podle délky', '2', '3', '4']], ['Zapuštění', 40]], 2) : '') : ''),
  listy: () => (S.v.sikmina === 'sikRuc' ? cast('Ruční šikmina', pole([['Nízká strana', ['Vlevo', 'Vpravo', 'Vzadu', 'Vpředu']], ['Sklon', 38, '°'], ['Nízká výška', 900]])) : '') + cast('Šířky a odstup', pole([['Lišta vlevo', 50], ['Lišta vpravo', 50], ['Od střechy', 20]])),
  deskaSt: () => cast('Rozměry', pole([['Délka', 1600], ['Hloubka', 800], ['Tloušťka', 25]])) + mat('Deska', 'dub přírodní', DUB),
  podnoz: () => cast('Rozměry', `<div class="pole">${krok('Podnoží', S.v.pocet || 1, 'pocet')}${pole([['Od konců', 50]], 1)}${pole([['Od boků', 50]], 1)}</div>`) + mat('Podnož', 'ocel, černý lak', CERNA) + tl([['Jiná podnož z AI', '@aidily']]),
  presah: () => cast('Přesahy desky', pole([['Vpředu', 20], ['Vlevo', 0], ['Vpravo', 10], ['Tloušťka', 38], ['Výška hrany', 900]])) + mat('Deska', 'kompakt šedý', '#8b8f92'),
  posuvne: () => cast('Křídla', `<div class="pole">${krok('Počet křídel', S.v.kridla || 3, 'kridla')}${pole([['Počet kolejí', 2, '']], 1)}${pole([['Překrytí', 40]], 1)}</div>`) + `<button class="b p ful" data-r="Posuvné dveře zakryjí celou skříň.">Nasadit na skříň</button>`,
  kusy: () => S.scena === 'mezera' ? cast('Pořadí v řadě', MODULY.map(([n, , w, d]) => radek(n, { P: 'd_dvirka', Z: 'd_komoda', R: 'd_regal' }[d], `${w * 10} × 1 500 × 450`, 'data-r="Vybere kus v řadě."')).join('')) : cast('Pořadí v řadě', KUSY.map(([id, n, , , , , d]) => radek(n, { lednice: 'lednice', Z: 'd_kuchS', PAR: n[0] === 'H' ? 'd_kuchH' : 'd_drez', tr: 'trouba', V: 'mycka' }[d], id === 'k1' ? '600 × 1 960 × 600' : n[0] === 'H' ? '900 × 650 × 350' : 'spodní, 720 × 560', `data-s="kus:${id}"`, S.sel?.id === id)).join('')),
};
function skupina(g) {
  if (g === 'aidily') return strDily();
  if (g === 'calouneni') return strCal();
  if (g === 'sablony') return cast('Začít ze šablony', `<div class="dl">${DRUHY[0][1].slice(1, 7).map(([p, n]) => `<button class="t" data-r="Vnitřek a čela se vymění podle šablony ${n}. Rozměry zůstanou.">${picOf(p, 'seda')}<span>${n}</span></button>`).join('')}</div>`) + cast('Moje atypy', `<div class="dl"><button class="t" data-r="Atyp se vloží jako nový kus.">${picOf('d_satni', 'seda')}<span>Šatna chodba</span></button><button class="t" data-r="Atyp se vloží jako nový kus.">${picOf('d_lavice', 'seda')}<span>Lavice u okna</span></button><button class="t" data-r="Uloží tento kus do knihovny Moje atypy.">${picOf('ulozit')}<span>Uložit tento kus</span></button></div>`);
  const [, , , sk, dop] = G[g];
  return sk.map(([n, ids, v]) => cast(n, dl(ids, { volba: v }))).join('') + (dop ? DOPL[dop]() : '');
}
/* ---- čalounění: celá deska, samostatný panel, výplň mezery ---- */
function strCal() {
  const [vz, co, mez] = G.calouneni[3].map(([n, ids, v]) => [n, ids, v]), pan = S.v.calKam === 'calPanel', a = S.dil?.id === 'panel' ? S.dil : dilNovy('panel', null);
  const top = cast(co[0], `<div class="dl c2 nizke">${co[1].split(' ').map((i) => dlazd(i, { volba: co[2] })).join('')}</div>`), zbyt = cast(mez[0], dl(mez[1]));
  if (!pan) return top + cast(vz[0], dl(vz[1], { volba: vz[2] })) + DOPL.kamCal() + zbyt;
  return top + (S.scena === 'skrinDil' ? naCem() : '') + cast('Míry panelu', pole([['Šířka', a.w, 'mm', 'w'], ['Výška', a.h, 'mm', 'h'], ['Tloušťka', a.t, 'mm', 't']])) + cast(`Vzor: ${F[S.v.vzor][0].replace('\u00ad', '').toLowerCase()}`, `<div class="dl vzory">${vz[1].split(' ').map((i) => `<button class="t" data-f="${i}" data-v="vzor" title="${F[i][0]}" aria-label="${F[i][0]}" aria-pressed="${S.v.vzor === i}">${picOf(i)}</button>`).join('')}</div>`) + zbyt + mat('Potah', 'látka petrolejová', LAT) + tl([['Jiný tvar panelu od AI', '@aiPanel']]);
}
/** Kusy, na které panel dosáhne, a ten, na kterém právě je. */
const kusyP = () => (rod() === 'stul' ? ['stul', 'zed'] : rod() === 'lava' ? ['lava', 'zed'] : ['s01', 's02', 'zed']);
const kusP = () => Object.keys(PKUSY).find((k) => PKUSY[k][1].includes(S.host)) || 's01';
function naCem() {
  const k = kusP(), l = kusyP(), d = PKUSY[k][1];
  return cast('Na čem drží', '<div class="radky">' + pole([['Kus', l.map((q) => PKUSY[q][0]), '', 'kus', l.indexOf(k)]], 1) + pole([['Deska', d.map((q) => NOSIC[q][0]), '', 'host', d.indexOf(S.host)], ['Strana', NOSIC[S.host][3], '', 'strana']], 2) + '</div>');
}
const strVzor = () => dl(G.calouneni[3][0][1], { volba: 'vzor' });
const vzorRad = (vz) => radek('Vzor', vz, F[vz][0].replace('\u00ad', ''), 'data-n="vzor"') + mat('Potah', 'látka petrolejová', LAT);
function nastavPanel() {
  const a = S.dil, p = a.p, [W, H] = celek(a), z = (v) => Math.round(v * MM), d = p.d;
  return cast('Míry', pole([['Šířka', a.w, 'mm', 'w'], ['Výška', a.h, 'mm', 'h'], ['Tloušťka', a.t, 'mm', 't']])) + naCem() +
    cast('Od hran desky', pole([['Zleva', z(p.x - W / 2 - d.x), '', 'zl'], ['Zprava', z(d.x + d.w - p.x - W / 2), '', 'zp'], ['Shora', z(p.y - H / 2 - d.y), '', 'sh'], ['Zespodu', z(d.y + d.h - p.y - H / 2), '', 'zs']], 4)) +
    cast('Řada a mřížka', `<div class="pole">${krok('Vedle sebe', a.sl, 'sl')}${krok('Nad sebou', a.poc, 'poc')}${pole([['Mezera', a.mez, 'mm', 'mez']], 1)}</div>`) +
    cast('Otočení', `<div class="pole">${pole([['Úhel', a.rot, '°', 'rot']], 1)}<div class="f"><span>&nbsp;</span><button class="b ful" data-rot>+ 90°</button></div><div class="f"><span>Podle osy</span><button class="b ful" data-sym style="${a.sym ? 'background:var(--accent-soft);border-color:var(--accent)' : ''}">${a.sym ? 'Souměrně' : 'Ne'}</button></div></div>`) +
    tl([['Přesunout jinam', '@presun'], ['Vyplnit desku', '@vypln']]) + cast('Vzhled', vzorRad(a.vz));
}
function nastavMezi() {
  const m = S.mezi.find((q) => q.id === S.sel.id), sed = m.k === 'sedakMezi';
  const drzi = `<div class="f"><span>Podle mezery</span><button class="b ful" data-drzi style="${m.w ? '' : 'background:var(--accent-soft);border-color:var(--accent)'}">${m.w ? 'Ne' : 'Ano'}</button></div>`;
  return cast('Míry', `<div class="radky"><div class="pole">${pole([['Šířka', sirkaMez(m), 'mm', 'mw']], 1)}${drzi}${sed ? pole([['Výška sedu', m.v, 'mm', 'mv']], 1) : pole([['Výška', m.vy, 'mm', 'mvy']], 1)}</div>` +
    pole(sed ? [['Hloubka', m.hl, 'mm', 'mhl'], ['Tloušťka', m.t, 'mm', 'mt'], ['Pod sedákem', ['Deska', 'Nic'], '', 'mdd', m.dd]] : [['Od podlahy', m.v, 'mm', 'mv'], ['Tloušťka', m.t, 'mm', 'mt'], ['Drží na', ['Stěně', 'Zádech']]]) + '</div>') +
    `<p class="pozn">Šířka se bere z mezery. Když skříňky posunete, ${sed ? 'sedák' : 'opěrák'} se přizpůsobí.</p>` +
    cast('Dělení', `<div class="pole">${krok('Počet polí', m.n, 'mn')}</div>`) + cast('Vzhled', vzorRad(m.vz));
}
/* ---- díly z AI ---- */
function strDily() {
  const druhy = rod() === 'stul' ? ['vše', 'podnož', 'noha', 'čalounění', 'ozdoba'] : ['vše', 'ozdoba', 'noha', 'úchytka', 'čalounění', 'podpěra'];
  const l = DILY.filter((d) => (S.filtr === 'vše' || d[1] === S.filtr) && (rod() === 'stul' ? /podnož|ozdoba|noha|čal/.test(d[1]) : d[1] !== 'podnož'));
  return `<div class="tlac male" role="group" aria-label="Druh dílu">${druhy.map((d) => `<button class="b" data-fil="${d}" ${S.filtr === d ? 'style="background:var(--accent-soft);border-color:var(--accent)"' : ''}>${d}</button>`).join('')}</div>` +
    `<div class="dl">${l.map((d) => dlazd(d[0], { pod: d[1] })).join('')}<button class="t" data-ai="1">${picOf('ai')}<span>Nechat AI vymode&shy;lovat…</span></button></div>` +
    `<p class="pozn">Klikněte na díl a ukažte místo. Přichytí se na osu, hranu a roh plochy.</p>` + tl([['Spravovat díly…', 'Otevře Knihovnu › Vlastní šablony: přejmenovat, upravit, smazat.']]);
}
function strAi() {
  const h = S.ai.hotovo, pn = S.ai.panel;
  const K1 = [['podX', 'Podnož stolu'], ['nohaS', 'Noha'], ['uch_tremen', 'Úchytka'], ['ca_usak', 'Čalounění'], ['rozeta', 'Ozdobný díl'], ['konzoleV', 'Podpěra police']];
  if (h) return cast('Návrh od AI', `<div class="velky">${picOf(pn ? 'ca_lem' : 'rozeta')}</div>`) + pole([['Název', pn ? 'Panel' : 'Rozeta', ''], ['Šířka', pn ? 400 : 160], ['Výška', pn ? 400 : 160]]) + `<label class="f"><span>Co změnit</span><textarea placeholder="${pn ? 'Například: větší zaoblení rohů' : 'Například: víc okvětních lístků, menší střed'}"></textarea></label>` +
    `<div class="tlac"><button class="b" data-r="AI díl upraví a ukáže nový návrh.">Upravit slovy</button><button class="b p" data-uloz>Uložit a umístit</button></div>`;
  return cast('K čemu díl bude', `<div class="dl">${K1.map(([p, n], i) => `<button class="t" data-w="kcemu" data-i="${i}" aria-pressed="${(pn ? 3 : S.v.kcemu ?? 4) == i}">${picOf(p)}<span>${n}</span></button>`).join('')}</div>`) +
    `<label class="f"><span>Popis</span><textarea>${pn ? 'Čalouněný čtverec se zaoblenými rohy a lemem, do dětského pokoje.' : 'Kulatá řezaná rozeta s osmi lístky, na střed dvířek.'}</textarea></label>` + pole(pn ? [['Šířka', 400], ['Výška', 400], ['Hloubka', 60]] : [['Šířka', 160], ['Výška', 160], ['Hloubka', 12]]) +
    `<div class="tlac"><button class="b" data-r="Vyberete fotku nebo skicu z počítače.">Přidat skicu</button><button class="b p" data-vymod>Vymodelovat</button></div>`;
}
/* ---- nastavit ---- */
/** Desky, které přicházejí v úvahu; vybraná je první. */
const NOS = () => { const l = rod() === 'stul' ? ['stul'] : rod() === 'lava' ? ['operak'] : ['dvere', 'bokL', 'bokP', 'p1', 'strop', 'dno']; return [S.host, ...l.filter((k) => k !== S.host)]; };
function nastavDil() {
  const a = S.dil, d = DILY.find((q) => q[0] === a.id);
  return cast('Míry', pole([['Šířka', a.w, 'mm', 'w'], ['Výška', a.h, 'mm', 'h'], ['Tloušťka', a.t, 'mm', 't']])) +
    cast('Na čem drží', `<div class="pole c2">${pole([['Deska', NOS().map((k) => NOSIC[k][0]), '', 'host']], 1)}${pole([['Strana', NOSIC[S.host][3], '', 'strana']], 1)}</div>`) +
    cast('Poloha na ploše', pole([['Od levé hrany', a.p ? Math.round((a.p.x - a.p.d.x) * MM) : '', 'mm', 'px'], ['Od horní hrany', a.p ? Math.round((a.p.y - a.p.d.y) * MM - ((a.poc - 1) * a.roz) / 2) : '', 'mm', 'py']], 2)) +
    cast('Otočení', `<div class="pole">${pole([['Úhel', a.rot, '°', 'rot']], 1)}<div class="f"><span>&nbsp;</span><button class="b ful" data-rot>+ 90°</button></div><div class="f"><span>&nbsp;</span><button class="b ful" data-zrc aria-pressed="${a.zrc}">Zrcadlit</button></div></div>`) +
    cast('Počet', `<div class="pole">${krok('Pod sebou', a.poc, 'poc')}${pole([['Rozteč', a.roz, 'mm', 'roz']], 1)}<div class="f"><span>${S.host === 'dvere' ? 'Druhé dveře' : 'Podle osy'}</span><button class="b ful" data-sym style="${a.sym ? 'background:var(--accent-soft);border-color:var(--accent)' : ''}">${a.sym ? 'Souměrně' : 'Ne'}</button></div></div>`) +
    mat('Materiál', 'jako čelo: lak bílý', BILA) + tl([['Vyměnit', '@aidily'], ['Upravit slovy', '@aiNova']]) + (d ? '' : '');
}
function nastavVyber() {
  const s = S.sel, d = M.desky.find((q) => q.id === s.id);
  if (s.k === 'dil') return nastavDil();
  if (s.k === 'panel') return nastavPanel();
  if (s.k === 'mezi') return nastavMezi();
  if (s.k === 'tyc') return cast('Profil', `<div class="dl">${[['oval', 'Ovál', '30 × 15'], ['kruh', 'Kruh', 'ø 25 plný'], ['trubka', 'Trubka', 'ø 25 × 1,5'], ['jekl', 'Jekl', '30 × 15 × 1,5'], ['vlastni', 'Vlastní', 'nakreslit']].map(([k, n, p]) => `<button class="t" data-w="tyc" data-i="${k}" aria-pressed="${S.v.tyc === k}">${pic(tycProfil(k))}<span>${n}</span><small>${p}</small></button>`).join('')}</div>`) +
    cast('Druh', dl('tyc tycV', { volba: 'druhTyce' })) + cast('Poloha', pole([['Od spodku', Math.round((460.4 - (M.tyce.find((q) => q.id === s.id)?.y || 111)) * MM)], ['Od podlahy', Math.round((480 - (M.tyce.find((q) => q.id === s.id)?.y || 111)) * MM)], ['Od zad', 290], ...(S.v.druhTyce === 'tycV' ? [['Délka výsuvu', ['400', '450', '500', '550'], '']] : [])])) + mat('Povrch', 'chrom lesklý', 'linear-gradient(#f2f4f6,#9aa2aa,#e6e9ec)');
  if (s.k === 'calouneni') return cast('Vzor', dl(G.calouneni[3][0][1], { volba: 'vzor' })) + cast('Rozměry', `<div class="pole">${krok('Počet polí', S.poli, 'poli')}${pole([['Pěna', 40]], 1)}${pole([['Rozteč vzoru', 110]], 1)}</div>` + pole([['Strana desky', ['Přední', 'Zadní']], ['Polí nad sebou', 1, '']], 2)) + cast('Odsazení od hran', pole([['Nahoře', 0], ['Dole', 0], ['Vlevo', 20], ['Vpravo', 20]].map(([a, b]) => [a, b, '']), 4)) + '' + cast('Materiály', mat('Potah', 'látka petrolejová', LAT) + mat('Knoflíky a lem', 'jako potah', LAT));
  if (s.k === 'spolecny') { const k = KUSY.slice(0, 5).map((q) => q[1]); return cast('Přes které kusy', pole([['Od kusu', k], ['Do kusu', [...k].reverse()]], 2)) + cast('Rozměry', pole([['Tloušťka', 18], ['Přesah L', 0], ['Přesah P', 0], ['Odsazení', 0], ['Výška', S.spol === 'sSokl' ? 100 : 40], ...(/sedak|operak/.test(S.spol) ? [['Pěna', 40]] : [])])) + (S.spol === 'sSokl' ? cast('Druh soklu', dl('soklZ soklP soklN', { volba: 'sokl' })) + pole([['Konec vlevo', ['Rovný', 'Vratka']], ['Konec vpravo', ['Rovný', 'Vratka']]], 2) : '') + mat('Materiál', 'dub přírodní', DUB); }
  if (s.k === 'podnozS') return skupina('podnoz');
  if (s.k === 'deskaS') return skupina('deskaSt');
  if (s.k === 'kus') return cast('Rozměry', pole([['Šířka', 600], ['Výška', 720], ['Hloubka', 560]])) + cast('', radek('Upravit vnitřek a čela', 'vnitrek', 'otevře skříňku, zpět vede drobeček', 'data-r="Otevře skříňku se stejným panelem jako samostatnou skříň."') + radek('Posunout v řadě', 'sloucitS', 'doleva, doprava', 'data-r="Skříňka si vymění místo se sousedem."')) + tl([['Vyjmout ze sestavy', 'Skříňka zůstane na místě jako samostatný kus.']]);
  if (s.k === 'celo') return cast('Druh', dl('dvL dvP dvPar vyklop sklop zasuvky')) + cast('Rozměry', pole([['Šířka', 572], ['Výška', 640], ['Spára', 3]])) + cast('Vzhled jen tohoto čela', `<div class="dl">${skup('vzhled')}${skup('uchytky')}</div>`);
  if (s.k === 'prihradka') return cast('Světlé rozměry', pole([['Šířka', 582], ['Výška', 1789], ['Hloubka', 560]])) + `<p class="pozn">Změna šířky posune příčku, ostatní přihrádky se dopočítají.</p>` + tl([['Srovnat s vedlejšími', 'Přihrádky mají stejnou šířku.'], ['Sloučit', 'Klikněte na přepážku, která má zmizet.']]);
  const p = s.k === 'pricka' || s.k === 'bok';
  return cast('Rozměry', pole([[p ? 'Výška' : 'Šířka', d ? Math.round((p ? d.h : d.w) * MM) : ''], ['Hloubka', 560], ['Tloušťka', 18]])) +
    cast('Poloha', pole(p ? [['Od levého boku', d ? Math.round((d.x - 123.6) * MM) : ''], ['Zepředu', 20]] : [['Nad podlahou', d ? Math.round((480 - d.y - d.h) * MM) : ''], ['Zepředu', 20]], 2)) + (d?.n === 'Zdvojení příčky' ? cast('Zdvojení', pole([['Mezera', 2]], 2)) : '') +
    cast('Vzhled', mat('Dekor', 'dub přírodní, léta svisle', DUB) + mat('Hrana vpředu', 'ABS 2 mm, dub', DUB)) + cast('', radek('Název, role, natočení', 'oznaceni', d?.n || '', 'data-n="role"')) + tl([['Zamknout', 'Dílec drží ruční úpravu, změna skříně ho nepřepíše.']]);
}
const STR = {
  vzor: ['Vzor', strVzor],
  rozpeti: ['Rozpětí polic', () => cast('Největší délka bez podpory', pole([['DTD 18', 800], ['DTD 25', 1000], ['MDF 19', 750], ['Masiv 20', 900], ['Sklo 8', 600]])) + `<p class="pozn">Delší polici program označí a nabídne příčku nebo konzoli.</p>`],
  role: ['Název, role, natočení', () => pole([['Název', vyberNazev(), '']], 1) + pole([['Role ve výpisu', ['Korpus', 'Police pevná', 'Police nastavitelná', 'Čelo', 'Záda', 'Lišta']], ['Natočení', ['Svisle', 'Vodorovně', 'Čelně']]], 2) + `<p class="pozn">Role určuje tloušťku, materiál a řádek ve výpisu dílců.</p>`],
  materialy: ['Materiály', () => cast('Společné', mat('Korpus', 'dub přírodní', DUB) + mat('Čela', 'lak bílý mat', BILA) + mat('Sokl a lišty', 'dub přírodní', DUB) + mat('Kování', 'černá', CERNA)) + cast('Tloušťky', pole([['Korpus', 18], ['Čela', 18], ['Záda', 3]])) + tl([['Obarvit klikáním', 'Vyberte dekor a klikejte na dílce.'], ['Hrany', 'Hrany po stranách dílců.']]) + radek('Rozpětí polic', 'rozpeti', 'kdy program upozorní na průhyb', 'data-n="rozpeti"')],
  poloha: ['Označení a poloha', () => pole([['Označení', S.scena === 'skrin' ? 'S01' : 'N02', ''], ['Název', NAZ[rod()][0], '']], 2) + pole([['Natočení', 0, '°'], ['Od podlahy', 0]], 2)],
  vykres: ['Kóty a výkres', () => `<div class="dl">${[['kota', 'Přidat kótu', 'Klikněte dva body a místo kóty.'], ['kotaZam', 'Zamknout míru', 'Zamčená míra drží, dopočítá se zbytek.'], ['kotaObn', 'Obnovit kóty', 'Automatické kóty se vrátí.'], ['kotaRet', 'Kóty po dílcích', 'Pohled ukáže řetěz dílců a čel, ne jen hlavní kóty.'], ['vykres', 'Výkres na list', 'Založí pohledy a řezy kusu na list, i u jediné skříně.'], ['vypis', 'Legenda dílců', 'Pozice a tabulka na list.'], ['ve3d', 'Otevřít ve 3D', 'Ukáže skříň s otevřenými čely.']].map(([p, n, r]) => `<button class="t" data-r="${r}">${picOf(p)}<span>${n}</span></button>`).join('')}</div>`],
  vypisy: ['Výpisy', () => `<div class="dl">${[['vypis', 'Dílce', 'Tabulka dílců s rozměry a hranami.'], ['hacky', 'Kování', 'Tabulka kování a počtů.'], ['trouba', 'Spotřebiče', 'Tabulka spotřebičů a výklenků.']].map(([p, n, r]) => `<button class="t" data-r="${r}">${picOf(p)}<span>${n}</span></button>`).join('')}</div>`],
  zamky: ['Zámky a smazané díly', () => cast('Zamčené', radek('Příčka 1', 'pricka', 'ruční poloha', 'data-r="Dílec se zase řídí skříní."')) + cast('Smazané', '<p class="pozn">Žádný dílec není smazaný.</p>') + `<div class="dl">${`<button class="t" data-r="Smazané dílce se vrátí.">${picOf('obnovit')}<span>Obnovit smazané</span></button>`}</div>`],
  ulozit: ['Uložit do knihovny', () => pole([['Název', NAZ[rod()][0], ''], ['Složka', ['Moje atypy', 'Šatny', 'Kuchyně']]], 1) + tl([['Uložit', 'Kus je v knihovně Moje atypy.', ' p']])],
};
function nastavVse() {
  const r = { stul: [['Délka', 1600], ['Hloubka', 800], ['Výška', 750]], sestava: [['Délka', 3000], ['Hloubka', 600], ['Prac. deska', 900]], mezera: [['Délka', 3350], ['Hloubka', 450], ['Výška', 1500]] }[S.scena] || [['Šířka', 1800], ['Výška', 2250], ['Hloubka', 600]];
  return cast('Rozměry', pole(r)) + `<div>${(NASTAV[rod()] || NASTAV.skrin).map(([n, p, s, g]) => radek(n, p, s, `data-n="${g}"`)).join('')}</div>` + tl([['Změnit slovy…', 'Napíšete, co změnit, a AI to provede najednou.'], ...(S.scena === 'sestava' ? [['Rozpustit sestavu', 'Kusy zůstanou na místě jako samostatné.']] : [])]);
}
/* ---- nový kus ---- */
function strNovy() {
  if (S.druh) return zpet('Druhy nábytku') + `<div class="velky">${picOf(S.druh.o, 'seda')}</div>` + cast(S.druh.n, pole([['Šířka', S.druh.r[0] * MM], ['Hloubka', S.druh.r[1] * MM], ['Výška', S.druh.v]])) + '<p class="pozn">Míry jde změnit hned i potom. Po umístění se otevře editor a panel nabídne, co jde přidat.</p>';
  const i = S.v.zal || 0;
  return `<div class="dl">${DRUHY[i][1].map(([p, n, s], j) => `<button class="t" data-druh="${i}:${j}">${picOf(p, 'seda')}<span>${n}</span>${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>` + (i === 3 ? '' : '');
}
/* ---- sestavení panelu ---- */
const vyberNazev = () => { const s = S.sel; if (!s) return ''; const d = M.desky.find((q) => q.id === s.id); return { prihradka: 'Přihrádka', tyc: 'Šatní tyč', calouneni: 'Čalounění', dil: S.dil && F[S.dil.id][0], panel: 'Čalouněný panel', mezi: S.mezi.find((q) => q.id === s.id)?.k === 'operakMezi' ? 'Opěrák mezi skříněmi' : 'Sedák mezi skříněmi', spolecny: S.spol && F[S.spol][0], celo: 'Čelo', podnozS: 'Podnož', deskaS: 'Deska stolu', kus: (KUSY.find((q) => q[0] === s.id) || [])[1] }[s.k] || d?.n || 'Deska'; };
const vyberObr = () => ({ prihradka: 'vnitrek', pricka: 'pricka', police: 'policeP', bok: 'sBok', tyc: 'tyc', calouneni: S.v.vzor, dil: PICOF[S.dil?.id] || S.dil?.id, panel: 'calPanel', mezi: S.mezi.find((q) => q.id === S.sel.id)?.k, spolecny: PICOF[S.spol] || S.spol, celo: 'dvL', podnozS: PICOF[S.v.podnoz] || S.v.podnoz, deskaS: S.v.top, kus: 'd_kuchS' })[S.sel.k];
const bez = (t) => t.normalize('NFD').replace(/[\u0300-\u036f\u00ad]/g, '').toLowerCase();
const SLOVA = { calPanel: 'čalounění čalouněný polštář čtverec modul', sedakMezi: 'sezení lavice polštář', operakMezi: 'opěradlo polštář', panelZed: 'čalouněný polštář stěna zeď', ca_: 'čalounění polstrování polštář potah', uch: 'úchytka madlo', tyc: 'věšák šaty', pod: 'stůl podnož noha', led: 'světlo osvětlení', deskaPl: 'deska k příčce police k dělicí desce' };
function hledej(q) {
  const w = bez(q), vid = new Set(), out = [];
  for (const g of new Set([...kat(), ...Object.keys(G)])) for (const [, ids] of G[g][3] || []) for (const id of ids.split(' ')) {
    const sl = Object.entries(SLOVA).filter(([k]) => id.startsWith(k)).map((e) => e[1]).join(' ');
    if (!vid.has(id) && bez(`${F[id][0]} ${F[id][1]} ${sl} ${G[g][0]}`).split(/\s+/).some((x) => x.startsWith(w))) { vid.add(id); out.push(dlazd(id, { pod: G[g][0] })); }
  }
  for (const d of DILY) if (bez(F[d[0]][0] + ' ' + d[1] + ' ai').includes(w)) out.push(dlazd(d[0], { pod: 'Díly z AI' }));
  return out.length ? `<div class="dl">${out.slice(0, 18).join('')}</div>` : `<p class="pozn">Nic takového tu není. Zkuste „police“, „polštář“ nebo „noha“.</p>`;
}
function stranka() {
  if (S.scena === 'novy') return strNovy();
  if (S.ai) return zpet('Díly z AI') + strAi();
  if (S.q) return hledej(S.q);
  if (S.page && STR[S.page]) return zpet(STR[S.page][0]) + STR[S.page][1]();
  if (S.page && G[S.page]) return zpet(G[S.page][0]) + skupina(S.page);
  if (S.tab === 'nastavit') return S.sel ? nastavVyber() : nastavVse();
  if (S.sel) {
    const [n, ids, sk = ''] = VYBER[S.sel.k];
    return (ids ? cast(n, dl(ids)) : `<p class="pozn">K tomuhle dílu se nic nepřipojuje.</p>`) + (sk ? cast('Další na stejné místo', `<div class="dl">${sk.split(' ').map(skup).join('')}</div>`) : '') +
      `<button class="b ful" data-zrus>Všechno, co jde přidat</button>`;
  }
  return `<div class="dl kat">${kat().map(skup).join('')}</div>`;
}
function panel() {
  const [n, p, o] = NAZ[rod()], s = S.sel, nov = S.scena === 'novy';
  const hd = `<div class="p-hd">${picOf(s ? vyberObr() : o, s ? '' : 'seda')}<div>${s ? `<button class="drob" data-zrus>${ik(I.zpet)}${n}</button>` : ''}<h2>${s ? vyberNazev() : n}</h2>${s ? '' : `<p>${p}</p>`}</div>${s ? `<div class="p-ak"><button class="x" data-r="${s.k === 'dil' || s.k === 'panel' ? '@smazDil' : s.k === 'mezi' ? '@smazMezi' : SMAZ.includes(s.k) ? '@smaz' : 'Zmizí jen tenhle díl. Zpět ho vrátí.'}" aria-label="Smazat" title="Smazat">${ik(I.kos)}</button><button class="x" data-zrus aria-label="Zrušit výběr" title="Zrušit výběr">${ik(I.x)}</button></div>` : ''}</div>`;
  const seg = nov ? (S.druh ? '' : `<div class="seg" style="grid-auto-columns:auto">${DRUHY.map(([d], i) => `<button data-w="zal" data-i="${i}" aria-pressed="${(S.v.zal || 0) == i}">${d}</button>`).join('')}</div>`)
    : `<div class="seg"><button data-tab="pridat" aria-pressed="${S.tab === 'pridat'}">Přidat</button><button data-tab="nastavit" aria-pressed="${S.tab === 'nastavit'}">Nastavit</button></div>`;
  const uk = S.arm ? `<div class="ukaz" role="status"><span><b>${S.arm === 'kus' ? S.druh.n : S.arm === 'ai' ? F[S.dil.id][0] : F[S.arm][0]}</b><br>${napov()}</span>${S.arm === 'vice' ? krok('Počet', S.v.vice || 2, 'vice') : ''}<button class="x" data-stop title="Ukončit" aria-label="Ukončit nástroj">${ik(I.x)}</button></div>` : '';
  const naj = !nov && S.tab === 'pridat' && !S.page && !S.ai && !s ? `<div class="najdi">${ik(I.lupa)}<input id="q" placeholder="Najít funkci" aria-label="Najít funkci" value="${S.q}"></div>` : '';
  const nav = wide && !nov ? `<div class="p-nav">${S.tab === 'pridat' ? (s ? `<button class="rad" data-zpet ${S.page ? '' : 'aria-current="true"'}>${picOf(vyberObr())}<span><b>${VYBER[s.k][0]}</b></span></button>` : '') + kat().map((g) => radek(G[g][0], G[g][1], '', `data-g="${g}"`, S.page === g)).join('') : `<button class="rad" data-zpet ${S.page ? '' : 'aria-current="true"'}>${picOf(s ? vyberObr() : 'rozmery')}<span><b>${s ? vyberNazev() : 'Rozměry'}</b></span></button>` + NASTAV[NASTAV[rod()] ? rod() : 'skrin'].map(([a, b, , g]) => radek(a, b, '', `data-n="${g}"`, S.page === g)).join('')}</div>` : '';
  $('#panel').innerHTML = hd + seg + naj + uk + `<div class="p-cols">${nav}<div class="p-in">${stranka()}</div></div>`;
}
function napov() {
  if (S.arm === 'kus') return 'Klikněte v půdorysu.';
  if (S.arm === 'ai') return S.dil.id === 'panel' ? 'Klikněte na plochu. Chytá se hran, osy a sousedů.' : 'Ukažte plochu a klikněte.';
  if (F[S.arm][2] === 'mezi') return 'Klikněte do mezery mezi dvěma kusy.';
  const g = F[S.arm][2];
  if (g === 'v3') return 'Klikněte do přihrádky.';
  return g.startsWith('deska') ? 'Klikněte ve výšce, kde má být.' : g.startsWith('tyc') || g.startsWith('celo') ? 'Klikněte do přihrádky.' : g === '.' ? 'Klikněte na místo.' : 'Klikněte, kde má stát.';
}
const PAL = { skrin: 'pricka policeP policeN tyc deskaPl dvPar zasuvky ca_svisle hacky kota', stul: 'pruchodka blokZas zasPod zlab led kota', sestava: 'pridatKus sKryci pracDeska varna drez kota' };
PAL.mezera = 'pridatKus sedakMezi operakMezi calPanel sKryci kota';
const PUD = [['Stěna', R(6, 22, 64, 16, 'gs')], ['Okno', R(6, 22, 16, 16, 'gs') + R(54, 22, 16, 16, 'gs') + R(22, 22, 32, 16, 'gf') + L(22, 30, 54, 30, 'th')], ['Dveře', R(6, 42, 14, 10, 'gs') + R(56, 42, 14, 10, 'gs') + D('M20 42V8A36 36 0 0 1 56 42', 'gl')], ['Nábytek', PIC.d_satni()], ['Schodiště', R(10, 12, 56, 36, 'gf') + D('M19 12V48M28 12V48M37 12V48M46 12V48M55 12V48', 'th')]];
function plocha() {
  const el = $('#plocha'), f = { skrin, stul: stolik, sestava: linkaKr, novy: pudorys, skrinDil, lava, mezera }[S.scena], [vb, o] = f();
  el.className = 'plocha' + (S.arm ? ' zbran' : '');
  el.innerHTML = `<svg class="kresba" id="svg" viewBox="${vb}">${o}</svg>` + (S.rada ? `<div class="rada" role="status">${S.rada}</div>` : '');
}
function vykresli() {
  const sc = $('.p-in')?.scrollTop, key = [S.scena, S.page, S.tab, S.sel?.id, !!S.ai].join();
  panel(); plocha();
  if (vykresli.key === key && sc) $('.p-in').scrollTop = sc;
  vykresli.key = key;
  $('.telo').classList.toggle('wide', wide);
  const pal = (PAL[rod()] || PAL.skrin).split(' ');
  $('#paleta').innerHTML = S.scena === 'novy' ? PUD.map(([n, k], i) => `<button data-r="${i === 3 ? 'Tady nábytek začíná: skříň, stůl, lavice, pult i sestava.' : 'Ostatní nástroje půdorysu se nemění.'}" title="${n}" aria-label="${n}" aria-pressed="${i === 3}">${pic(k, 76, 60, 'seda')}</button>`).join('') : pal.map((i) => `<button data-f="${i}" title="${i === 'kota' ? 'Kóta' : F[i][0]}" aria-label="${i === 'kota' ? 'Kóta' : F[i][0]}" aria-pressed="${S.arm === i}">${picOf(PICOF[i] || i)}</button>`).join('');
  const [n, , o] = NAZ[rod()];
  $('#karta2').classList.toggle('hide', S.scena === 'novy');
  $('#karta').textContent = S.scena === 'novy' ? '1.NP' : n;
  $('#nahled').innerHTML = S.scena === 'novy' ? '' : `<figure><figcaption>3D</figcaption>${S.scena === 'stul' ? pic(stul({ x: 'x' }[S.v.podnoz.slice(4)] || S.v.podnoz.slice(4), { bn: 'g', shape: S.v.top === 'top_round' ? 'round' : 'rect' })) : picOf(o, 'seda')}</figure><figure><figcaption>Půdorys</figcaption>${pic(R(8, 12, 60, S.scena === 'stul' ? 30 : 20, 'gf') + (S.scena === 'skrin' ? L(29.700, 12, 29.700, 32, 'gf') + L(49, 12, 49, 32, 'gf') : '') + D('M8 50H68M5 53l6 -6M65 53l6 -6', 'th'))}</figure>`;
  document.querySelectorAll('.stavy [data-stav]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.stav === STAV));
  $('#sirka').setAttribute('aria-pressed', wide);
}
