/* Stav makety, vykreslení okna a klikání. */
const ULOZ = 'bim-maketa-obsah-1', $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const ZAKL = () => ({ projekt: 'a', pohledy: 'a', tab: 'projekt', w: 390, motiv: '', open: 'N02-celo', zal: ['p-1np', 'N02-celo', 'r-b'], roz: {}, del: { a: 'slozky', b: 'slozky', c: 'vykres' }, str: { projekt: [], pohledy: [] }, patro: '1np', trid: ['l', 1] });
const S = { ...ZAKL(), org: false, vedle: false, q: '', sada: '', bez: false, sel: { projekt: new Set(), pohledy: new Set() }, rezim: { projekt: false, pohledy: false }, ren: null, cil: null };
try { Object.assign(S, JSON.parse(localStorage.getItem(ULOZ) || '{}')); } catch { /* bez úložiště začne maketa od výchozího stavu */ }
const uloz = () => { try { const o = {}; for (const k in ZAKL()) o[k] = S[k]; localStorage.setItem(ULOZ, JSON.stringify(o)); } catch { /* nevadí */ } };
S.zal = S.zal.filter(najdi); if (!najdi(S.open)) S.open = 'N02-celo'; if (!S.zal.includes(S.open)) S.zal.push(S.open);

/* --- změny s krokem Zpět --- */
let HIST = [], poradi = 0, casT;
const novyId = (p) => `${p}n${++poradi}`;
const snimek = () => JSON.stringify({ KUSY, P, V, LISTY, SLOZKY });
function hlaska(t, zpet) {
  const el = $('#hlaska'); clearTimeout(casT);
  el.innerHTML = `<span>${esc(t)}</span>${zpet ? '<button class="btn sm" data-a="vratit">Zpět</button>' : ''}`; el.classList.add('je'); casT = setTimeout(() => el.classList.remove('je'), 6000);
}
function zmena(t, fn) { HIST.push(snimek()); const r = fn(); uklid(); hlaska(typeof r === 'string' ? r : t, true); }
function uklid() { for (const t of ['projekt', 'pohledy']) for (const i of S.sel[t]) if (!najdi(i)) S.sel[t].delete(i); S.zal = S.zal.filter(najdi); if (!najdi(S.open)) S.open = S.zal[0] ?? 'p-1np'; if (S.cil && !najdi(S.cil)) S.cil = null; }
function zarad(ids, f) {
  let n = 0, bylo = 0;
  for (const id of ids) { const x = P.find((q) => q.id === id); if (!x || ['vykazy', 'skupiny'].includes(x.g)) continue; if (jeVPohledech(x)) { bylo++; continue; } V.push({ ...pohledZ(x), id: novyId('u'), ...(f === undefined ? {} : { f }) }); n++; }
  return n ? `Zařazeno do Pohledů: ${n}${bylo ? `, ${bylo} už tam ${bylo === 1 ? 'byl' : 'bylo'}` : ''}.` : bylo ? 'Vybrané už v Pohledech jsou.' : 'Výkazy a skupiny do Pohledů nepatří.';
}
/** Umístí pohledy (z Projektu je nejdřív zařadí) na výkres; bez výkresu založí nový. */
function umisti(ids, lid) {
  const vs = ids.map((id) => { const x = P.find((q) => q.id === id); if (!x) return V.find((v) => v.id === id); let v = x.g === 'podlazi' ? null : V.find((q) => q.ref === x.id); if (!v) { v = { ...pohledZ(x), id: novyId('u') }; V.push(v); } return v; }).filter(Boolean);
  if (!vs.length) return 'Není co umístit.';
  if (!lid) { const v = vs[0], f = v.kus || v.mist ? 'INT' : v.s === 'Elektro' ? 'D.1.4' : v.k === 'sit' ? 'C' : 'D.1.1'; lid = novyId('l'); LISTY.push({ id: lid, f, n: v.kus ? celeKus(kusZ(v.kus)) : v.n.split(' – ')[0] }); }
  vs.forEach((v) => { v.l = lid; }); S.cil = lid;
  return `${pohledu(vs.length)} na výkresu ${cislo(lid)}.`;
}
const smaz = (ids) => { P = P.filter((x) => !ids.includes(x.id)); V = V.filter((v) => !ids.includes(v.id) && !ids.includes(v.ref)); KUSY = KUSY.filter((k) => P.some((x) => x.kus === k.id)); };
function duplikuj(id) {
  const x = najdi(id), kde = V.includes(x) ? V : P, zakl = x.n.replace(/ \(\d+\)$/, ''); let i = 2;
  while (kde.some((q) => q.n === `${zakl} (${i})` && q.kus === x.kus)) i++;
  const n = { ...x, id: novyId(kde === V ? 'u' : 'p'), n: `${zakl} (${i})`, ...(kde === V ? { l: null } : {}) };
  kde.splice(kde.indexOf(x) + 1, 0, n); return n.id;
}

/* --- otevření a nalezení --- */
function otevri(id) { const x = najdi(id); if (!x) return; S.open = x.ref && najdi(x.ref) ? x.ref : id; if (!S.zal.includes(S.open)) S.zal = [...S.zal.slice(-3), S.open]; }
/** Otevřený pohled v seznamu ukáže: rozbalí skupinu nebo přejde na stránku a posune seznam. */
function ukaz() {
  S.q = '';
  if (LISTY.some((x) => x.id === S.open)) S.tab = 'vykresy';
  else { const ma = (t) => (t === 'projekt' ? P : V).some(jeOtevreny); if (!ma(S.tab)) S.tab = ma('projekt') ? 'projekt' : 'pohledy'; rozbalK(S.tab); }
  vykresli(); $$('.sez .on').forEach((e) => e.scrollIntoView({ block: 'center' }));
}
function rozbalK(t) {
  const x = (t === 'projekt' ? P : V).find(jeOtevreny); if (!x) return;
  if (t === 'projekt') {
    const a = { t, v: 'a' }, c = { t, v: 'c' };
    nastav(a, x.g, true); if (x.kus) nastav(a, 'kus:' + x.kus, true);
    S.str.projekt = x.kus ? ['kusy', x.kus] : [x.g];
    S.patro = x.g === 'podlazi' || x.m ? x.p : 'dum'; nastav(c, x.m ? 'm:' + x.m : 'dum:' + x.g, true);
  } else {
    if (!videt().includes(x)) { S.sada = ''; S.bez = false; }
    for (const v of ['a', 'c', 'b']) { const g = rozdel(S.del[v]).find((q) => q.items.includes(x)); if (g) { nastav({ t, v }, g.id, true); if (v === 'b') S.str.pohledy = [g.id]; } }
  }
}

/* --- okno --- */
const seg = (n, a, volby, on) => `<div class="mg"><b>${n}</b>${volby.map(([k, t, tip]) => `<button data-a="${a}" data-id="${k}" aria-pressed="${String(on) === String(k)}"${tip ? ` title="${tip}"` : ''}>${t}</button>`).join('')}</div>`;
const varianty = (t) => Object.entries(TEXTY[t]).map(([k, x]) => [k, x[0]]);
function veta(t, v) { const x = TEXTY[t][v]; return `<b>${t === 'projekt' ? 'Projekt' : 'Pohledy'}: ${v === 'dnes' ? '' : v.toUpperCase() + ' '}${esc(x[1])}</b>${v === 'a' ? `<em>Doporučená dvojice: Projekt A a Pohledy A</em>` : ''} ${esc(x[2])}`; }
const PALETA = ['select', 'wall', 'door', 'window', 'stair', 'cabinet', 'section', 'elevation', 'dimension', 'text', 'hatches'];
const ctx = (t) => ({ t, v: S[t] ?? 'a' });
function okno() {
  const o = najdi(S.open), list = !o.k;
  const nakl = list ? V.filter((v) => v.l === o.id) : null;
  return `<div class="hlava"><strong>BIM-light</strong><span class="btn sm">Soubor${ik('down')}</span><span class="tlum">Ukázka: dům s přístavbou</span></div>
<div class="zalozky">${S.zal.map((id) => { const x = najdi(id); return `<button data-a="otevri" data-id="${id}" aria-pressed="${id === S.open}" title="${esc(x.k ? (x.g ? celeJmeno(x) : x.n) : cislo(id) + ' ' + x.n)}">${ik(x.k ? DRUH_IK[x.k] : 'sheet')}<span>${esc(x.k ? (x.kus ? `${x.kus} ${x.n}` : x.n) : cislo(id))}</span></button>`; }).join('')}</div>
<div class="telo"><nav class="paleta" aria-hidden="true">${PALETA.map((n) => `<span>${ik(n)}</span>`).join('')}</nav>
<div class="plocha"><span class="stitek">${esc(jmenoOtevreneho())}</span>${list ? `<div class="papir">${nakl.map((v) => `<figure>${kresba(v)}<figcaption>${esc(v.n)}</figcaption></figure>`).join('') || '<p class="nic">Prázdný výkres.</p>'}<div class="razitko">${esc(cislo(o.id))}<br>${esc(o.n)}</div></div>` : kresba(o, 'velka')}</div>
<aside class="obsah" style="--w:${S.w}px"><div class="ob"><div class="obh"><h2>Obsah</h2><span class="tecky">${ik('close')}</span></div><div class="tabs" role="tablist">${[['projekt', 'Projekt'], ['pohledy', 'Pohledy'], ['vykresy', 'Výkresy'], ['export', 'Export']].map(([k, n]) => `<button role="tab" data-a="tab" data-id="${k}" aria-selected="${S.tab === k}">${n}</button>`).join('')}</div>${seznam(ctx(S.tab))}</div>
<nav class="rail" aria-hidden="true">${['contents', 'dum', 'layers', 'types', 'materials', 'tile-joints', 'hatches', 'library', 'book'].map((n, i) => `<span class="${i ? '' : 'on'}">${ik(n)}</span>`).join('')}</nav></aside></div>
<div class="pata"><span>Přichytávání</span><span>Sada Studie</span><span>${o.k === 'k3' || o.k === 'd3' ? '3D' : '1:' + ((!o.g && o.m) || (o.k === 'plan' || o.k === 'rez' ? 50 : o.k === 'pohled' ? 100 : 20))}</span></div>`;
}
function vedle() {
  const t = S.tab === 'pohledy' ? 'pohledy' : 'projekt';
  return `<div class="vedle">${Object.keys(TEXTY[t]).map((v) => `<section><p class="veta">${veta(t, v)}</p><div class="ob">${seznam({ t, v, vedle: true })}</div><button class="btn" data-a="var-${t}" data-id="${v}">${v === 'dnes' ? 'Dnešní stav v okně' : `Otevřít ${v.toUpperCase()} v okně`}</button></section>`).join('')}</div>`;
}
function organizator() {
  const n = S.sel.projekt.size + S.sel.pohledy.size, cil = S.cil && najdi(S.cil);
  const sl = (t, c, pozn) => `<section class="os"><h3>${t}<span>${pozn}</span></h3>${seznam({ ...c, org: true })}</section>`;
  return `<div class="zaclona" data-a="zavriorg"></div><div class="orgd" role="dialog" aria-label="Organizátor"><div class="oh"><h2>Organizátor</h2><span class="tlum">Vyberte řádky a umístěte je tlačítkem, nebo je přetáhněte doprava.</span><button class="tecky" data-a="zavriorg" aria-label="Zavřít">${ik('close')}</button></div>
<div class="osl">${sl('Projekt', ctx('projekt'), '')}${sl('Pohledy', ctx('pohledy'), '')}${sl('Výkresy', { t: 'vykresy', v: 'a' }, 'kreseb')}</div>
<div class="of"><button class="btn" data-a="novyvykres">Nový výkres</button><button class="btn" data-a="umistit"${n ? '' : ' disabled'}>${n ? `Umístit ${pohledu(n)} na ${cil ? esc(cislo(cil.id)) : 'nový výkres'}` : 'Umístit na výkres'}</button><span class="mez"></span><button class="btn hl" data-a="zavriorg">Hotovo</button></div></div>`;
}
function vykresli() {
  const pos = {}; $$('.sez').forEach((e) => { pos[e.dataset.klic] = $('.posuv', e).scrollTop; });
  const a = document.activeElement, sez = a?.closest?.('.sez')?.dataset.klic, zn = a && a !== document.body && (a.id ? '#' + a.id : a.dataset?.a ? `[data-a="${a.dataset.a}"]${a.dataset.id !== undefined ? `[data-id="${CSS.escape(a.dataset.id)}"]` : ''}${a.dataset.k ? `[data-k="${CSS.escape(a.dataset.k)}"]` : ''}` : ''), kurz = a?.selectionStart;
  if (S.motiv) document.documentElement.dataset.theme = S.motiv;
  $('#mk').innerHTML = seg('Projekt', 'var-projekt', varianty('projekt'), S.vedle ? '' : S.projekt) + seg('Pohledy', 'var-pohledy', varianty('pohledy'), S.vedle ? '' : S.pohledy) + seg('Šířka', 'sirka', [300, 390, 520].map((w) => [w, w, `${w} px i s lištou ikon vpravo, jako na vašem snímku`]), S.w)
    + `<div class="mg"><button data-a="vedle" aria-pressed="${S.vedle}">Vedle sebe</button><button data-a="organizator" aria-pressed="${S.org}">Organizátor</button><button data-a="motiv">${tmavy() ? 'Světlý' : 'Tmavý'}</button><button data-a="znovu" title="Vrátí maketu do výchozího stavu">Od začátku</button></div>`;
  const t = S.tab === 'pohledy' ? 'pohledy' : 'projekt';
  $('#veta').innerHTML = S.vedle ? `<b>${t === 'projekt' ? 'Projekt' : 'Pohledy'} vedle sebe.</b> Přepnout na <button class="odkaz" data-a="tab" data-id="${t === 'projekt' ? 'pohledy' : 'projekt'}">${t === 'projekt' ? 'Pohledy' : 'Projekt'}</button>. Všechny čtyři seznamy jdou proklikat.` : S.tab === t ? veta(t, S[t]) : 'Tuhle záložku návrh nemění.';
  const m = $('#main'); m.className = S.vedle ? 'jevedle' : 'okno'; m.innerHTML = S.vedle ? vedle() : okno();
  $('#dlg').innerHTML = S.org ? organizator() : '';
  $$('.sez').forEach((e) => { if (pos[e.dataset.klic]) $('.posuv', e).scrollTop = pos[e.dataset.klic]; });
  if (S.ren) { const p = $('[data-pole]'); p?.focus(); p?.select(); } else if (zn) { const e = $(`${sez ? `.sez[data-klic="${CSS.escape(sez)}"] ` : ''}${zn}`); e?.focus({ preventScroll: true }); if (e?.matches('input') && kurz != null) e.setSelectionRange(kurz, kurz); }
  uloz();
}
const tmavy = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';

/* --- nabídky --- */
let zdrojM = null;
const zavriM = (vrat) => { $('#menu').innerHTML = ''; $('#menu').hidden = true; if (vrat) zdrojM?.focus(); zdrojM = null; };
let AKCEM = [];
function nabidka(b, polozky) {
  if (zdrojM === b) return zavriM();
  const m = $('#menu'), r = b.getBoundingClientRect(); AKCEM = polozky;
  m.innerHTML = polozky.map((p, i) => (!p ? '<hr>' : p.h ? `<h5>${esc(p.h)}</h5>` : `<button role="menuitem${p.on === undefined ? '' : 'radio'}" data-m="${i}"${p.on === undefined ? '' : ` aria-checked="${p.on}"`} class="${p.x ? 'smaz' : ''}"${p.dis ? ' disabled' : ''}><span>${esc(p.t)}</span>${p.kl ? `<kbd>${p.kl}</kbd>` : ''}</button>`)).join('');
  m.hidden = false; m.style.maxHeight = '';
  const h = m.offsetHeight, w = m.offsetWidth, dole = innerHeight - r.bottom - 8, nahore = r.top - 8;
  if (h > dole && nahore > dole) { m.style.maxHeight = nahore + 'px'; m.style.top = Math.max(8, r.top - Math.min(h, nahore) - 2) + 'px'; } else { m.style.maxHeight = dole + 'px'; m.style.top = r.bottom + 2 + 'px'; }
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  zdrojM = b; $('button:not(:disabled)', m)?.focus({ preventScroll: true });
}
const listyM = (ids) => [{ t: 'Na nový výkres', f: () => zmena('', () => umisti(ids)) }, ...slozVykr.flatMap(([f, n]) => [{ h: `${f} ${n}` }, ...LISTY.filter((x) => x.f === f).map((x) => ({ t: `${cislo(x.id)} ${x.n}`, f: () => zmena('', () => umisti(ids, x.id)) }))])];
const slozkyM = (ids) => [...SLOZKY.map((f) => ({ t: f, on: V.filter((v) => ids.includes(v.id)).every((v) => v.f === f), f: () => zmena(`Přesunuto do složky ${f}.`, () => { V.forEach((v) => { if (ids.includes(v.id)) v.f = f; }); }) })), null, { t: 'Nová složka', f: () => zmena('Nová složka je dole v seznamu, přejmenujte ji.', () => { const f = novaSlozka(); V.forEach((v) => { if (ids.includes(v.id)) v.f = f; }); }) }];
function novaSlozka() { let i = 1, f; do f = `Nová složka${i > 1 ? ' ' + i : ''}`; while (SLOZKY.includes(f) && ++i); SLOZKY.push(f); nastav({ t: 'pohledy', v: 'a' }, f, true); return f; }
function menuRadku(b, id) {
  const x = najdi(id), vP = P.includes(x), sm = () => zmena(`Smazáno: ${x.n}`, () => smaz([id]));
  const nejde = vP && ['vykazy', 'skupiny'].includes(x.g);
  nabidka(b, [
    { t: 'Otevřít', f: () => otevri(id) },
    ...(vP ? [{ t: jeVPohledech(x) ? 'Už je v Pohledech' : 'Zařadit do Pohledů', dis: nejde || jeVPohledech(x), f: () => zmena('', () => zarad([id])) }] : []),
    ...(!vP && x.l ? [{ t: `Ukázat výkres ${cislo(x.l)}`, f: () => otevri(x.l) }] : []),
    { t: 'Umístit na výkres…', dis: nejde, f: () => nabidka(b, listyM([id])) },
    ...(vP ? [] : [{ t: 'Přesunout do složky…', f: () => nabidka(b, slozkyM([id])) }]),
    null, { t: 'Duplikovat', f: () => zmena('Kopie je hned pod původním.', () => { const n = duplikuj(id); if (vP) otevri(n); }) }, { t: 'Přejmenovat', kl: 'F2', f: () => { S.ren = id; } },
    { t: 'Vybrat víc řádků', f: () => { const t = vP ? 'projekt' : 'pohledy'; S.rezim[t] = true; S.sel[t].add(id); } },
    null, { t: vP || !x.ref ? 'Smazat' : 'Odebrat z Pohledů', kl: 'Delete', x: 1, f: sm },
  ]);
}
const vsechnyKusu = (k) => P.filter((x) => x.kus === k).map((x) => x.id);

/* --- akce --- */
const kde = (b) => { const s = b.closest('.sez'); return s && { t: s.dataset.t, v: s.dataset.v, org: !!s.dataset.org, vedle: !!s.dataset.vedle, el: s }; };
let kotva = null, posunNa = false;
const AKCE = {
  'var-projekt': (b) => { S.projekt = b.dataset.id; S.tab = 'projekt'; S.vedle = false; adresa(); posunNa = true; }, 'var-pohledy': (b) => { S.pohledy = b.dataset.id; S.tab = 'pohledy'; S.vedle = false; adresa(); posunNa = true; },
  sirka: (b) => { S.w = +b.dataset.id; S.vedle = false; }, vedle: () => { S.vedle = !S.vedle; S.org = false; adresa(); }, organizator: () => { S.org = !S.org; S.vedle = false; if (!S.org) konec(); adresa(); }, zavriorg: () => { S.org = false; konec(); adresa(); },
  motiv: () => { S.motiv = tmavy() ? 'light' : 'dark'; }, znovu: () => { const m = S.motiv; novaData(); HIST = []; konec(); Object.assign(S, ZAKL(), { motiv: m, q: '', sada: '', bez: false, org: false, vedle: false, ren: null, cil: null }); adresa(); },
  tab: (b) => { S.tab = b.dataset.id; adresa(); }, otevri: (b) => otevri(b.dataset.id), ukazvykres: (b) => otevri(b.dataset.id), ukaz: () => ukaz(), smazq: () => { S.q = ''; },
  klap: (b) => { if (S.q) return; const c = kde(b); nastav(c, b.dataset.k, !otev(c, b.dataset.k)); },
  sbalvse: (b) => { const c = kde(b); klice(c).forEach((k) => nastav(c, k, !!b.dataset.id)); if (!b.dataset.id) c.el.querySelector('.posuv').scrollTop = 0; },
  rezim: (b) => { const { t } = kde(b); S.rezim[t] = !S.rezim[t]; if (!S.rezim[t]) S.sel[t].clear(); }, konecvyb: (b) => { const { t } = kde(b); S.sel[t].clear(); S.rezim[t] = false; },
  zaskrt: (b, e) => prepni(kde(b), b.dataset.id, e.shiftKey),
  zaskrtvse: (b) => { const { t } = kde(b), ids = b.dataset.id.split(' '), vse = ids.every((i) => S.sel[t].has(i)); ids.forEach((i) => (vse ? S.sel[t].delete(i) : S.sel[t].add(i))); },
  vstup: (b) => { const { t } = kde(b); S.str[t] = [...S.str[t], b.dataset.id]; }, zpet: (b) => { const { t } = kde(b); S.str[t] = S.str[t].slice(0, -1); }, patro: (b) => { S.patro = b.dataset.id; },
  trid: (b) => { S.trid = S.trid[0] === b.dataset.id ? [S.trid[0], -S.trid[1]] : [b.dataset.id, 1]; }, zrusbez: () => { S.bez = false; }, zrussada: () => { S.sada = ''; },
  vratit: () => { const h = HIST.pop(); if (h) ({ KUSY, P, V, LISTY, SLOZKY } = JSON.parse(h)); uklid(); $('#hlaska').classList.remove('je'); }, mimo: (b) => hlaska(`${b.dataset.id}: beze změny, maketa ho neotevírá.`),
  novypohled: () => zmena('', () => { const o = najdi(S.open), z = o.g ? pohledZ(o) : { ...o, l: null }; const id = novyId('u'); V.push({ ...z, id, n: `${z.n} – nový`, ref: undefined }); S.tab = 'pohledy'; otevri(id); rozbalK('pohledy'); S.ren = id; return 'Nový pohled vznikl z okna, napište mu jméno.'; }),
  odeber: (b) => zmena('Odebráno z Pohledů.', () => smaz([b.dataset.id])), menu: (b) => menuRadku(b, b.dataset.id),
  menukus: (b) => { const k = b.dataset.id, ids = vsechnyKusu(k); nabidka(b, [{ t: 'Otevřít čelo', f: () => otevri(ids.find((i) => /-celo$/.test(i)) ?? ids[0]) }, { t: 'Zařadit všechny do Pohledů', f: () => zmena('', () => zarad(ids)) }, { t: 'Všechny pohledy na výkres…', f: () => nabidka(b, listyM(ids)) }, null, { t: 'Přejmenovat', f: () => hlaska('Jméno kusu se mění u kusu v modelu, v maketě ne.') }, { t: 'Smazat výkres kusu', x: 1, f: () => zmena(`Smazán výkres kusu ${k}. Kus v modelu zůstal.`, () => smaz(ids)) }]); },
  menuslozka: (b) => { const f = b.dataset.id, i = SLOZKY.indexOf(f), posun = (d) => zmena('Pořadí složek změněno.', () => { SLOZKY.splice(i, 1); SLOZKY.splice(i + d, 0, f); }); nabidka(b, [{ t: 'Přejmenovat', f: () => { S.ren = f; } }, { t: 'Posunout výš', dis: i === 0, f: () => posun(-1) }, { t: 'Posunout níž', dis: i === SLOZKY.length - 1, f: () => posun(1) }, null, { t: 'Zrušit složku, pohledy nechat', x: 1, f: () => zmena(`Složka ${f} zrušena, pohledy jsou v Bez složky.`, () => { SLOZKY.splice(i, 1); V.forEach((v) => { if (v.f === f) v.f = ''; }); S.str.pohledy = []; }) }]); },
  menuumistit: (b) => nabidka(b, listyM([b.dataset.id])),
  volby: (b) => { const c = kde(b), { v } = c, vse = klice(c).some((k) => otev(c, k)); nabidka(b, [...(v === 'b' ? [] : [{ t: vse ? 'Sbalit vše' : 'Rozbalit vše', f: () => klice(c).forEach((k) => nastav(c, k, !vse)) }]), { t: 'Vybrat víc řádků', f: () => { S.rezim.pohledy = true; } }, { h: 'Dělit podle' }, ...Object.entries(DELENI).map(([k, t]) => ({ t, on: S.del[v] === k, f: () => { S.del[v] = k; S.str.pohledy = []; } })), { h: 'Ukázat' }, { t: 'Všechny pohledy', on: !S.bez, f: () => { S.bez = false; } }, { t: 'Jen bez výkresu', on: S.bez, f: () => { S.bez = true; } }, { h: 'Sada' }, ...['', 'Studie', 'Projekt', 'Elektro', 'Bourací práce'].map((s) => ({ t: s || 'Všechny sady', on: S.sada === s, f: () => { S.sada = s; } }))]); },
  novy: (b) => nabidka(b, [{ t: 'Nový pohled z okna', f: () => AKCE.novypohled() }, { t: 'Nový prázdný půdorys…', f: () => hlaska('Nový prázdný půdorys: beze změny, maketa ho neotevírá.') }, { t: 'Nová situace', f: () => hlaska('Nová situace: beze změny, maketa ji nezakládá.') }, null, { t: 'Nová složka', f: () => zmena('', () => { S.del.a = 'slozky'; S.ren = novaSlozka(); return 'Nová složka je dole v seznamu.'; }) }]),
  hzarad: () => { const ids = [...S.sel.projekt]; zmena('', () => zarad(ids)); konec(); }, hvykres: (b) => { const { t } = kde(b); nabidka(b, listyM([...S.sel[t]])); },
  hslozka: (b) => nabidka(b, slozkyM([...S.sel.pohledy])), hmer: (b) => nabidka(b, [10, 20, 25, 50, 100, 200, 500].map((m) => ({ t: `1:${m}`, f: () => hrom(`Měřítko 1:${m}`, (v) => { if (v.m) v.m = m; }) }))),
  hdalsi: (b) => { const { t } = kde(b), ids = [...S.sel[t]]; nabidka(b, t === 'projekt' ? [{ t: 'Zařadit do složky Pohledů…', f: () => nabidka(b, SLOZKY.map((f) => ({ t: f, f: () => { zmena('', () => zarad(ids, f)); konec(); } }))) }, null, { t: `Smazat ${ids.length}`, x: 1, f: () => { zmena(`Smazáno: ${ids.length}`, () => smaz(ids)); konec(); } }] : [{ h: 'Sada' }, ...['Studie', 'Projekt', 'Elektro', 'Bourací práce'].map((s) => ({ t: s, f: () => hrom(`Sada ${s}`, (v) => { v.s = s; }) })), null, { t: 'Vrátit ke stylu', f: () => hlaska('Vrátit ke stylu: stejné jako dnes, v maketě bez účinku.') }, { t: 'Zamknout podle stylu', f: () => hlaska('Zamknout: stejné jako dnes, v maketě bez účinku.') }, null, { t: `Odebrat ${ids.length} z Pohledů`, x: 1, f: () => { zmena(`Odebráno: ${ids.length}`, () => smaz(ids)); konec(); } }]); },
  cil: (b) => { S.cil = S.cil === b.dataset.id ? null : b.dataset.id; }, novyvykres: () => zmena('', () => { const l = najdi(S.cil), id = novyId('l'); LISTY.push({ id, f: l?.f ?? 'D.1.1', n: 'Nový výkres' }); S.cil = id; return `Nový výkres ${cislo(id)}.`; }),
  umistit: () => { const ids = [...S.sel.projekt, ...S.sel.pohledy]; zmena('', () => umisti(ids, S.cil)); konec(); },
};
const konec = () => { for (const t of ['projekt', 'pohledy']) { S.sel[t].clear(); S.rezim[t] = false; } };
const hrom = (t, f) => zmena(`${t}: ${pohledu(S.sel.pohledy.size)}`, () => V.forEach((v) => { if (S.sel.pohledy.has(v.id)) f(v); }));
function prepni(c, id, shift) {
  const m = S.sel[c.t], ids = [...new Set($$('[data-r]', c.el).map((e) => e.dataset.r))];
  if (shift && kotva && ids.includes(kotva)) { const [a, b] = [ids.indexOf(kotva), ids.indexOf(id)].sort((x, y) => x - y); ids.slice(a, b + 1).forEach((i) => m.add(i)); } else if (!m.delete(id)) m.add(id);
  kotva = id;
}
document.addEventListener('click', (e) => {
  const p = e.target.closest('[data-m]');
  if (p) { const b = zdrojM, f = AKCEM[p.dataset.m].f; zavriM(); f(); if (!zdrojM) vykresli(); return void b; }
  const b = e.target.closest('[data-a]');
  if (!b) { if (!e.target.closest('#menu')) zavriM(); return; }
  if (zdrojM && zdrojM !== b) zavriM();
  if (b.dataset.a === 'otevri' && (e.ctrlKey || e.metaKey || e.shiftKey) && kde(b)) { const c = kde(b); S.rezim[c.t] = true; prepni(c, b.dataset.id, e.shiftKey); return vykresli(); }
  AKCE[b.dataset.a](b, e); if (!zdrojM && b.dataset.a !== 'ukaz') vykresli();
  if (posunNa) { posunNa = false; $$('.sez .on').forEach((x) => x.scrollIntoView({ block: 'nearest' })); }
});
document.addEventListener('contextmenu', (e) => { const r = e.target.closest('[data-r]'), t = r?.querySelector('.tecky[data-a]'); if (t) { e.preventDefault(); menuRadku(t, r.dataset.r); } });
document.addEventListener('input', (e) => { if (e.target.matches('[data-hled]')) { S.q = e.target.value; vykresli(); $$('.posuv').forEach((p) => { p.scrollTop = 0; }); } });
document.addEventListener('change', (e) => { if (e.target.matches('[data-sada]')) { S.sada = e.target.value; vykresli(); } });
function potvrdJm(p, ano) {
  if (!S.ren) return; const id = S.ren, n = p.value.trim(); S.ren = null;
  const x = najdi(id);
  if (ano && n && x && n !== x.n) zmena('Přejmenováno.', () => { x.n = n; });
  else if (ano && n && !x && n !== id && !SLOZKY.includes(n)) zmena('Složka přejmenována.', () => { SLOZKY[SLOZKY.indexOf(id)] = n; V.forEach((v) => { if (v.f === id) v.f = n; }); nastav({ t: 'pohledy', v: 'a' }, n, true); if (S.str.pohledy[0] === id) S.str.pohledy = [n]; });
  vykresli(); $(`[data-r="${CSS.escape(id)}"] button:not(.zas)`)?.focus();
}
document.addEventListener('focusout', (e) => { if (e.target.matches('[data-pole]')) setTimeout(() => { if (S.ren && !document.activeElement?.matches('[data-pole]')) potvrdJm(e.target, true); }); });
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.matches?.('[data-pole]')) { if (e.key === 'Enter') potvrdJm(t, true); if (e.key === 'Escape') potvrdJm(t, false); return; }
  if (e.key === 'Escape') { if (zdrojM) return zavriM(true); if (S.q) S.q = ''; else if (S.org) AKCE.zavriorg(); else konec(); return vykresli(); }
  const v = t.closest?.('#menu') ? $$('#menu button:not(:disabled)') : t.closest?.('.posuv') ? $$('.rb,.gb,.vb,.knb,.kab,.tn,.cip', t.closest('.posuv')) : null;
  if (v && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); v[(v.indexOf(t) + (e.key === 'ArrowDown' ? 1 : -1) + v.length) % v.length]?.focus(); return; }
  const r = t.closest?.('[data-r]')?.dataset.r;
  if (r && e.key === 'F2') { e.preventDefault(); S.ren = r; vykresli(); }
  if (r && e.key === 'Delete') { const x = najdi(r); zmena(`Smazáno: ${x.n}`, () => smaz([r])); vykresli(); }
});
/* --- přetahování v Organizátoru --- */
let TAH = [];
const cilTahu = (e) => { const s = e.target.closest?.('.sez.org'); if (!s) return null; const l = e.target.closest('[data-list]'), f = e.target.closest('.sk')?.querySelector('[data-pust]'); return s.dataset.t === 'vykresy' ? { el: l ?? s, f: () => umisti(TAH, l?.dataset.list) } : s.dataset.t === 'pohledy' ? { el: f ?? s, f: () => { const zP = TAH.filter((i) => P.some((x) => x.id === i)), zV = TAH.filter((i) => !zP.includes(i)); if (f && zV.length) V.forEach((v) => { if (zV.includes(v.id)) v.f = f.dataset.pust; }); return zP.length ? zarad(zP, f?.dataset.pust) : f ? `Přesunuto do složky ${f.dataset.pust}.` : 'Pusťte pohled na složku nebo na výkres.'; } } : null; };
document.addEventListener('dragstart', (e) => { const r = e.target.closest?.('[data-r]'); if (!r) return; const t = kde(r).t, id = r.dataset.r; TAH = S.sel[t].has(id) ? [...S.sel[t]] : [id]; e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'copyMove'; });
document.addEventListener('dragover', (e) => { const c = TAH.length && cilTahu(e); $$('.pust').forEach((x) => x.classList.remove('pust')); if (c) { e.preventDefault(); c.el.classList.add('pust'); } });
document.addEventListener('drop', (e) => { const c = TAH.length && cilTahu(e); if (!c) return; e.preventDefault(); zmena('', c.f); konec(); TAH = []; vykresli(); });
document.addEventListener('dragend', () => { TAH = []; $$('.pust').forEach((x) => x.classList.remove('pust')); });
addEventListener('resize', () => zavriM());
/* --- přímý odkaz na variantu --- */
let mojeAdresa = '';
const adresa = () => { mojeAdresa = S.org ? 'organizator' : S.vedle ? `vedle-${S.tab === 'pohledy' ? 'pohledy' : 'projekt'}` : S[S.tab] ? `${S.tab}-${S[S.tab]}` : S.tab; try { location.hash = mojeAdresa; } catch { /* nevadí */ } };
function zAdresy() {
  const h = location.hash.slice(1); if (!h || h === mojeAdresa) return;
  const [a, b] = h.split('-'); S.org = a === 'organizator'; S.vedle = a === 'vedle';
  if (S.vedle) S.tab = b; else if (TEXTY[a]?.[b]) { S.tab = a; S[a] = b; }
  mojeAdresa = h;
}
addEventListener('hashchange', () => { zAdresy(); vykresli(); });
zAdresy(); vykresli(); $$('.sez .on').forEach((e) => e.scrollIntoView({ block: 'nearest' }));
