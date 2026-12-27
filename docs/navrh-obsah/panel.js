/* Panel Obsah: společné díly (řádek, skupina, lišta, patička) a seznam Projekt. */
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const holy = (t) => [...String(t)].map((c) => c.normalize('NFD')[0].toLowerCase()).join('');
const mn = (n, a, b, c) => `${n} ${n === 1 ? a : n > 1 && n < 5 ? b : c}`;
const pohledu = (n) => mn(n, 'pohled', 'pohledy', 'pohledů');
const slova = () => holy(S.q).split(/\s+/).filter(Boolean);
const sedi = (t) => { const h = holy(t); return slova().every((w) => h.includes(w)); };
/** Text se zvýrazněným hledaným slovem. */
function zvyr(t) {
  const h = holy(t), m = new Array(t.length).fill(0);
  for (const w of slova()) for (let i = h.indexOf(w); i >= 0; i = h.indexOf(w, i + 1)) m.fill(1, i, i + w.length);
  let o = '', on = 0;
  [...t].forEach((c, i) => { if (m[i] !== on) { o += m[i] ? '<mark>' : '</mark>'; on = m[i]; } o += esc(c); });
  return o + (on ? '</mark>' : '');
}
const mist = (id) => MISTNOSTI.find((r) => r.id === id), kusZ = (id) => KUSY.find((k) => k.id === id);
const jeOtevreny = (o) => o.id === S.open || (o.ref && o.ref === S.open);
const najdi = (id) => P.find((x) => x.id === id) ?? V.find((x) => x.id === id) ?? LISTY.find((x) => x.id === id);
const textP = (x) => `${celeJmeno(x)} ${SKUPINY.find((g) => g.id === x.g).n} ${x.m ? mist(x.m).n : ''}`;
const textV = (v) => `${v.n} ${v.f} ${v.s} ${cislo(v.l)} ${v.kus ? celeKus(kusZ(v.kus)) : ''}`;
const celeKus = (k) => `${k.id} ${k.n}`;

/* Rozbalené skupiny: výchozí stav, pak to, co si uživatel nechal otevřené. */
const VYCHOZI = { projekt: ['podlazi', 'kusy', 'kus:N02', 'dum:rezy', 'dum:pohledy', 'dum:3d', 'm:102'], pohledy: ['Nábytek', 'Půdorysy pro stavbu', 'neni', 'kus:N01', 'kus:N02', 'd:kusy', 'dnes'] };
const otev = (c, k) => !!S.q || (S.roz[`${c.t}.${c.v}.${k}`] ?? VYCHOZI[c.t].includes(k));
const nastav = (c, k, on) => { S.roz[`${c.t}.${c.v}.${k}`] = on; };
const vyber = (c) => c.org || S.rezim[c.t];

/* --- díly --- */
const zas = (stav, a, id, n) => `<button class="zas" role="checkbox" aria-checked="${stav}" data-a="${a}" data-id="${esc(id)}" aria-label="Vybrat: ${esc(n)}">${stav === 'true' ? ik('vybrat') : `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/>${stav === 'mixed' ? '<path d="M8 12h8"/>' : ''}</svg>`}</button>`;
const tecky = (id, n, a = 'menu') => `<button class="tecky" data-a="${a}" data-id="${esc(id)}" aria-label="Nabídka: ${esc(n)}" title="Další volby" aria-haspopup="menu">${ik('tecky')}</button>`;
const naVykr = (v) => (v.l ? `<span class="vy na" title="Je na výkresu ${esc(cislo(v.l))}">${ik('na')}${esc(cislo(v.l))}</span>` : `<span class="vy neni" title="Ještě není na žádném výkresu">${ik('neni')}bez výkresu</span>`);
const merit = (v) => (v.m ? `1:${v.m}` : '3D');
const pole = (id, n) => `<input class="prejm" data-pole="${esc(id)}" value="${esc(n)}" aria-label="Nový název">`;

/** Řádek pohledu. o = { nazev, meta, cesta, d (odsazení) } */
function radek(c, x, o = {}) {
  const n = o.nazev ?? x.n, on = jeOtevreny(x), sel = S.sel[c.t].has(x.id);
  if (S.ren === x.id) return `<div class="r" style="--d:${o.d ?? 0}">${pole(x.id, x.n)}</div>`;
  return `<div class="r${on ? ' on' : ''}${sel ? ' sel' : ''}" style="--d:${o.d ?? 0}" data-r="${x.id}"${c.org ? ' draggable="true"' : ''}>${vyber(c) ? zas(String(sel), 'zaskrt', x.id, n) : ''}`
    + `<button class="rb" data-a="${vyber(c) ? 'zaskrt' : 'otevri'}" data-id="${x.id}"${on ? ' aria-current="true"' : ''}>${ik(DRUH_IK[x.k])}${x.zn ? `<span class="zn">${x.zn}</span>` : ''}<span class="tx"><span class="n">${zvyr(n)}</span>${o.cesta ? `<span class="cesta">${esc(o.cesta)}</span>` : ''}</span>${o.meta ? `<span class="meta">${o.meta}</span>` : ''}</button>${tecky(x.id, n)}</div>`;
}
/** Hlavička skupiny: šipka, název, počet, tečka otevřeného pohledu uvnitř sbalené. */
function skupina(c, k, n, items, telo, o = {}) {
  const on = otev(c, k), skryty = !on && items.some(jeOtevreny), v = items.filter((x) => S.sel[c.t].has(x.id)).length;
  if (S.ren === k) return `<div class="g">${pole(k, n)}</div>`;
  return `<section class="sk ${o.c ?? ''}"><div class="g" style="--d:${o.d ?? 0}"${c.org && o.pust ? ` data-pust="${esc(o.pust)}"` : ''}>${vyber(c) && items.length ? zas(v === 0 ? 'false' : v === items.length ? 'true' : 'mixed', 'zaskrtvse', items.map((x) => x.id).join(' '), n) : ''}`
    + `<button class="gb" data-a="klap" data-k="${esc(k)}" aria-expanded="${on}">${ik('right', 'sip')}${o.i ? ik(o.i) : ''}<span class="tx"><span class="n">${zvyr(n)}</span>${o.pod ? `<span class="cesta">${o.pod}</span>` : ''}${skryty ? `<span class="tady">${esc(jmenoOtevreneho())}</span>` : ''}</span><span class="poc" title="${esc(o.pocet ?? pohledu(items.length))}">${o.kolik ?? items.length}</span></button>${o.akce ?? ''}</div>${on ? `<div class="obs-sk">${telo()}</div>` : ''}</section>`;
}
const akceSk = (g) => (g === 'podlazi' ? `<button class="tecky" data-a="mimo" data-id="Nastavení podlaží" aria-label="Nastavení podlaží" title="Nastavení podlaží">${ik('gear')}</button>` : '<span class="tecky"></span>');
const prazdno = () => `<p class="nic">Nic takového tu není. <button class="btn sm" data-a="smazq">Zrušit hledání</button></p>`;

/** Jeden řádek lišty: hledání a tlačítka. */
function lista(c, extra = '', sbalit = true) {
  const vse = sbalit && klice(c).some((k) => otev(c, k));
  return `<div class="lista"><label class="hled">${ik('search')}<input data-hled id="hled-${c.t}-${c.v}${c.org ? '-org' : ''}" placeholder="Hledat…" aria-label="Hledat v celém seznamu" value="${esc(S.q)}">${S.q ? `<button data-a="smazq" aria-label="Zrušit hledání">${ik('close')}</button>` : ''}</label>${extra}`
    + (sbalit ? `<button class="nb" data-a="sbalvse" data-id="${vse ? '' : '1'}" title="${vse ? 'Sbalit vše' : 'Rozbalit vše'}" aria-label="${vse ? 'Sbalit vše' : 'Rozbalit vše'}"${S.q ? ' disabled' : ''}>${ik(vse ? 'sbalit' : 'rozbalit')}<span>${vse ? 'Sbalit' : 'Rozbalit'}</span></button>` : '')
    + (c.org ? '' : `<button class="nb" data-a="rezim" aria-pressed="${S.rezim[c.t]}" title="Vybrat víc řádků" aria-label="Vybrat víc řádků">${ik('vybrat')}<span>Vybrat</span></button>`) + '</div>';
}
const jmenoOtevreneho = () => { const x = najdi(S.open); return !x ? '' : x.g ? celeJmeno(x) : x.k ? x.n : `${cislo(x.id)} ${x.n}`; };
/** Patička: kde je otevřený pohled, nebo hromadné úpravy vybraných. */
function paticka(c) {
  const n = S.sel[c.t].size;
  if (!n && !S.rezim[c.t]) return c.org ? '' : `<button class="pata-o" data-a="ukaz" title="Ukázat otevřený pohled v seznamu">${ik('misto')}<span>Otevřeno: <b>${esc(jmenoOtevreneho())}</b></span></button>`;
  if (!n) return `<div class="hrom"><span class="kolik">Klikněte na řádky, které chcete vybrat.</span><button class="tecky" data-a="konecvyb" aria-label="Zrušit výběr" title="Zrušit výběr">${ik('close')}</button></div>`;
  const b = (a, t) => `<button class="btn sm" data-a="${a}" aria-haspopup="menu">${t}${ik('down')}</button>`;
  return `<div class="hrom"><span class="kolik">Vybráno ${n}</span><button class="tecky" data-a="konecvyb" aria-label="Zrušit výběr" title="Zrušit výběr">${ik('close')}</button><div class="hb">`
    + (c.t === 'projekt' ? `<button class="btn sm hl" data-a="hzarad">Zařadit do Pohledů</button>${b('hvykres', 'Na výkres')}${b('hdalsi', 'Další')}` : `${b('hvykres', 'Na výkres')}${b('hslozka', 'Do složky')}${b('hmer', 'Měřítko')}${b('hdalsi', 'Další')}`) + '</div></div>';
}

/* --- PROJEKT --- */
const vSk = (g) => P.filter((x) => x.g === g && (!S.q || sedi(textP(x))));
const vKusu = (k, kde = P) => kde.filter((x) => x.kus === k.id && (!S.q || sedi(textP(x))));
const vyskaM = (x) => (x.vyska ? `<span>${x.vyska}</span>` : '');
const klice = (c) => (c.t === 'pohledy' ? klicePohledu(c) : c.v === 'c' ? kliceMist() : [...SKUPINY.map((g) => g.id), ...KUSY.map((k) => 'kus:' + k.id)]);
const jinde = (c) => { if (!S.q) return ''; const n = c.t === 'projekt' ? V.filter((v) => sedi(textV(v))).length : P.filter((x) => sedi(textP(x))).length; return n && !c.org && !c.vedle ? `<button class="jinde" data-a="tab" data-id="${c.t === 'projekt' ? 'pohledy' : 'projekt'}">V záložce ${c.t === 'projekt' ? 'Pohledy' : 'Projekt'} ještě ${n}${ik('right')}</button>` : ''; };

function kusStrom(c, k, d) {
  const rows = vKusu(k);
  if (!rows.length) return '';
  return skupina(c, 'kus:' + k.id, celeKus(k), rows, () => rows.map((x) => radek(c, x, { d: d + 1 })).join(''), { d, i: 'cabinet', c: 'kus', akce: tecky(k.id, celeKus(k), 'menukus') });
}
function projektA(c) {
  const t = SKUPINY.map((g) => {
    const items = vSk(g.id);
    if (!items.length) return '';
    return skupina(c, g.id, g.n, items, () => (g.id === 'kusy' ? KUSY.map((k) => kusStrom(c, k, 1)).join('') : items.map((x) => radek(c, x, { d: 1, meta: vyskaM(x) })).join('')),
      { c: 'hlavni', akce: akceSk(g.id), kolik: g.id === 'kusy' ? KUSY.filter((k) => vKusu(k).length).length : undefined, pocet: g.id === 'kusy' ? `${KUSY.length} kusů, ${pohledu(items.length)}` : mn(items.length, 'řádek', 'řádky', 'řádků') });
  }).join('');
  return [lista(c), (t || prazdno()) + jinde(c)];
}

const nahledR = (c, x, n) => (S.ren === x.id ? `<div class="kn">${pole(x.id, x.n)}</div>` : `<div class="kn${jeOtevreny(x) ? ' on' : ''}${S.sel[c.t].has(x.id) ? ' sel' : ''}" data-r="${x.id}"${c.org ? ' draggable="true"' : ''}><button class="knb" data-a="${vyber(c) ? 'zaskrt' : 'otevri'}" data-id="${x.id}"${jeOtevreny(x) ? ' aria-current="true"' : ''}>${kresba(x)}<span class="n">${zvyr(n)}</span></button>${vyber(c) ? zas(String(S.sel[c.t].has(x.id)), 'zaskrt', x.id, n) : ''}${tecky(x.id, n)}</div>`);
const drobek = (zpet, n, akce = '', pod = '') => `<div class="drob"><button class="zpet" data-a="zpet">${ik('left')}${esc(zpet)}</button><span class="tx"><b>${esc(n)}</b>${pod ? `<span class="cesta">${pod}</span>` : ''}</span>${akce}</div>`;
const vstup = (c, k, i, n, pod, items, akce = '', pocet = items.length) => `<div class="vst${items.some(jeOtevreny) ? ' on' : ''}">${vyber(c) ? zas(items.every((x) => S.sel[c.t].has(x.id)) ? 'true' : items.some((x) => S.sel[c.t].has(x.id)) ? 'mixed' : 'false', 'zaskrtvse', items.map((x) => x.id).join(' '), n) : ''}<button class="vb" data-a="vstup" data-id="${esc(k)}">${i}<span class="tx"><span class="n">${esc(n)}</span><span class="cesta">${pod}</span>${items.some(jeOtevreny) ? `<span class="tady">${esc(jmenoOtevreneho())}</span>` : ''}</span><span class="poc">${pocet}</span>${ik('right', 'sip')}</button>${akce}</div>`;
function projektB(c) {
  const [g, kid] = S.str.projekt;
  if (S.q) {
    const h = P.filter((x) => sedi(textP(x)));
    return [lista(c, '', false), (h.length ? h.map((x) => radek(c, x, { nazev: celeJmeno(x), cesta: SKUPINY.find((q) => q.id === x.g).n + (x.m ? `, ${mist(x.m).n}` : '') })).join('') : prazdno()) + jinde(c)];
  }
  if (!g) return [lista(c, '', false), SKUPINY.map((q) => { const it = vSk(q.id); return vstup(c, q.id, ik(q.i, 'lg'), q.n, q.id === 'kusy' ? 'N01 až N14' : esc(it.slice(0, 4).map((x) => x.n.split(' – ')[0]).filter((x, i, a) => a.indexOf(x) === i).join(', ')) + (it.length > 4 ? '…' : ''), it, '', q.id === 'kusy' ? KUSY.length : it.length); }).join('')];
  const sk = SKUPINY.find((q) => q.id === g);
  if (g === 'kusy' && !kid) return [lista(c, '', false), drobek('Projekt', sk.n, '', mn(KUSY.length, 'kus', 'kusy', 'kusů')) + KUSY.map((k) => { const it = vKusu(k); return it.length ? vstup(c, k.id, kresba({ k: 'kc', kus: k.id }, 'mini'), celeKus(k), esc(mist(k.m).n), it, tecky(k.id, celeKus(k), 'menukus')) : ''; }).join('')];
  if (kid) { const k = kusZ(kid); if (k) return [lista(c, '', false), drobek(sk.n, celeKus(k), tecky(k.id, celeKus(k), 'menukus'), esc(mist(k.m).n)) + `<div class="mriz">${vKusu(k).map((x) => nahledR(c, x, x.n)).join('')}</div>`]; }
  const it = vSk(g), obr = ['pohledy', '3d', 'obklady', 'rezy'].includes(g);
  return [lista(c, '', false), drobek('Projekt', sk.n, g === 'podlazi' ? akceSk(g) : '', mn(it.length, 'řádek', 'řádky', 'řádků')) + (obr ? `<div class="mriz">${it.map((x) => nahledR(c, x, (x.zn ? x.zn + ' ' : '') + x.n)).join('')}</div>` : it.map((x) => radek(c, x, { meta: vyskaM(x) })).join(''))];
}

const DUM = ['rezy', 'pohledy', '3d', 'vykazy', 'skupiny'];
const kliceMist = () => [...DUM.map((g) => 'dum:' + g), ...MISTNOSTI.map((m) => 'm:' + m.id)];
/** Kus na jeden řádek a jeho pohledy jako tlačítka pod ním. */
function kusTlac(c, k) {
  const rows = vKusu(k);
  if (!rows.length) return '';
  const ids = rows.map((x) => x.id), v = ids.filter((i) => S.sel[c.t].has(i)).length;
  return `<div class="kt"><div class="kth">${vyber(c) ? zas(v === 0 ? 'false' : v === ids.length ? 'true' : 'mixed', 'zaskrtvse', ids.join(' '), celeKus(k)) : ''}${ik('cabinet')}<span class="n">${zvyr(celeKus(k))}</span>${tecky(k.id, celeKus(k), 'menukus')}</div><div class="ktb">${rows.map((x) => (S.ren === x.id ? pole(x.id, x.n) : `<button class="cip${jeOtevreny(x) ? ' on' : ''}" data-r="${x.id}" data-a="${vyber(c) ? 'zaskrt' : 'otevri'}" data-id="${x.id}"${vyber(c) ? ` aria-pressed="${S.sel[c.t].has(x.id)}"` : ''}${jeOtevreny(x) ? ' aria-current="true"' : ''}${c.org ? ' draggable="true"' : ''}>${zvyr(x.n)}</button>`)).join('')}</div></div>`;
}
function mistnost(c, m) {
  const it = P.filter((x) => x.m === m.id && (!S.q || sedi(textP(x))));
  if (!it.length) return '';
  const kusu = KUSY.filter((k) => k.m === m.id).length, obk = it.some((x) => x.g === 'obklady');
  return skupina(c, 'm:' + m.id, m.n, it, () => it.filter((x) => x.g === 'obklady').map((x) => radek(c, x, { nazev: 'Výkres obkladu', d: 1 })).join('') + KUSY.filter((k) => k.m === m.id).map((k) => kusTlac(c, k)).join(''),
    { c: 'mist', i: 'room', pod: [obk ? 'obklad' : '', kusu ? mn(kusu, 'kus nábytku', 'kusy nábytku', 'kusů nábytku') : ''].filter(Boolean).join(', '), akce: '<span class="tecky"></span>' });
}
function projektC(c) {
  const dum = () => DUM.map((g) => { const it = vSk(g), q = SKUPINY.find((z) => z.id === g); return it.length ? skupina(c, 'dum:' + g, q.n, it, () => it.map((x) => radek(c, x, { d: 1 })).join(''), { i: q.i, akce: akceSk('') }) : ''; }).join('');
  const patro = (p) => { const pd = P.filter((x) => x.g === 'podlazi' && x.p === p && (!S.q || sedi(textP(x)))); return pd.map((x) => radek(c, x, { nazev: `Půdorys ${x.n}`, meta: vyskaM(x) })).join('') + MISTNOSTI.filter((m) => m.p === p).map((m) => mistnost(c, m)).join(''); };
  if (S.q) { const h = [dum(), ...PODLAZI.map(([p, n]) => { const t = patro(p); return t && `<h4 class="pn">${n}</h4>${t}`; })].join(''); return [lista(c), (h || prazdno()) + jinde(c)]; }
  const kde = najdi(S.open), kdeP = kde?.g ? kde.p ?? 'dum' : null;
  const cipy = [['dum', 'Celý dům'], ...PODLAZI].map(([id, n]) => `<button class="cip" data-a="patro" data-id="${id}" aria-pressed="${S.patro === id}">${n}${kdeP === id && S.patro !== id ? '<i class="tecka" title="Tady je otevřený pohled"></i>' : ''}</button>`).join('');
  const bez = MISTNOSTI.filter((m) => m.p === S.patro && !P.some((x) => x.m === m.id)).map((m) => m.n);
  return [`${lista(c)}<div class="cipy" role="group" aria-label="Podlaží">${cipy}</div>`, S.patro === 'dum' ? dum() : patro(S.patro) + (bez.length ? `<p class="nic">Bez výkresu: ${bez.join(', ')}</p>` : '')];
}
