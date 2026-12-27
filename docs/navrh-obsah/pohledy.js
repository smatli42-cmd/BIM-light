/* Seznam Pohledy: tři varianty, dnešní stav obou seznamů a seznam výkresů. */
const DELENI = { slozky: 'Složky', druh: 'Druh', kus: 'Kus nebo místnost', vykres: 'Výkres' };
const DRUHY = [['pudorysy', 'Půdorysy', 'plan', ['plan']], ['rezy', 'Řezy', 'section', ['rez']], ['pohl', 'Pohledy', 'elevation', ['pohled']], ['kusy', 'Výkresy kusů', 'cabinet', ['kt', 'kc', 'kb', 'kr', 'k3']], ['obkl', 'Výkresy obkladu', 'tile-joints', ['obk']], ['3d', '3D', 'cube', ['d3']], ['sit', 'Situace', 'site', ['sit']]];
const videt = () => V.filter((v) => (!S.sada || v.s === S.sada) && (!S.bez || !v.l) && (!S.q || sedi(textV(v))));
/** Uvnitř kusu se jméno kusu neopakuje: „N01 Kuchyňská linka – čelo“ → „čelo“. */
const kratce = (v, o = '') => (o && v.n.startsWith(o + ' – ') ? v.n.slice(o.length + 3) : v.n);
function rozdel(by, vs = videt()) {
  let g;
  if (by === 'druh') g = DRUHY.map(([id, n, i, k]) => ({ id: 'd:' + id, n, i, items: vs.filter((v) => k.includes(v.k)) }));
  else if (by === 'kus') g = [...KUSY.map((k) => ({ id: 'kus:' + k.id, n: celeKus(k), i: 'cabinet', items: vs.filter((v) => v.kus === k.id) })), ...MISTNOSTI.map((m) => ({ id: 'm:' + m.id, n: m.n, i: 'room', items: vs.filter((v) => v.mist === m.id) })), { id: 'dum', n: 'Celý dům', i: 'dum', items: vs.filter((v) => !v.kus && !v.mist) }];
  else if (by === 'vykres') g = [{ id: 'neni', n: 'Ještě není na výkresu', i: 'neni', items: vs.filter((v) => !v.l) }, ...slozVykr.map(([f, n]) => ({ id: 'v:' + f, n: `${f} ${n}`, i: 'sheet', items: vs.filter((v) => v.l && LISTY.find((x) => x.id === v.l)?.f === f).sort((a, b) => cislo(a.l).localeCompare(cislo(b.l))) }))];
  else g = [...SLOZKY, ''].map((f) => ({ id: f || 'bez', n: f || 'Bez složky', i: 'folder', items: vs.filter((v) => v.f === f), pust: f }));
  return g.filter((x) => x.items.length || (by === 'slozky' && x.pust && !S.q && !S.bez && !S.sada));
}
const klicePohledu = (c) => rozdel(S.del[c.v], V).map((g) => g.id);
const hotovo = (it) => { const n = it.filter((v) => v.l).length; return n === it.length ? 'vše na výkresech' : n ? `na výkresu ${n} z ${it.length}` : 'nic na výkresu'; };
const btnVolby = (c) => `<button class="nb iko" data-a="volby" aria-haspopup="menu" title="Dělit a filtrovat" aria-label="Dělit a filtrovat">${ik('volby')}${S.sada || S.bez ? '<i class="tecka"></i>' : ''}</button>`;
const btnNovy = () => `<button class="nb iko" data-a="novy" aria-haspopup="menu" title="Nový pohled" aria-label="Nový pohled">${ik('plus')}</button>`;
const filtry = () => (S.sada || S.bez ? `<div class="cipy">${S.bez ? `<button class="cip" aria-pressed="true" data-a="zrusbez" title="Zrušit filtr">Jen bez výkresu${ik('close')}</button>` : ''}${S.sada ? `<button class="cip" aria-pressed="true" data-a="zrussada" title="Zrušit filtr">Sada ${esc(S.sada)}${ik('close')}</button>` : ''}</div>` : '');
const nicP = () => (S.q ? prazdno() : '<p class="nic">Tomuto filtru nic neodpovídá.</p>');

function pohledyA(c) {
  const g = rozdel(S.del.a);
  const t = g.map((q) => skupina(c, q.id, q.n, q.items, () => q.items.map((v) => radek(c, v, { d: 1, nazev: kratce(v, S.del.a === 'kus' ? q.n : ''), meta: `<span>${merit(v)}</span>${naVykr(v)}` })).join('') || '<p class="nic">Prázdná složka.</p>',
    { c: 'hlavni', i: q.i, pust: q.pust, pocet: `${pohledu(q.items.length)}, ${hotovo(q.items)}`, akce: q.pust ? tecky(q.pust, q.n, 'menuslozka') : '<span class="tecky"></span>' })).join('');
  return [lista(c, btnVolby(c) ) .replace(/<\/div>$/, btnNovy() + '</div>') + filtry(), (t || nicP()) + jinde(c)];
}
function pohledyB(c) {
  const g = rozdel(S.del.b), otv = S.str.pohledy[0], q = g.find((x) => x.id === otv);
  const hl = lista(c, btnVolby(c), false).replace(/<\/div>$/, btnNovy() + '</div>') + filtry();
  const karta = (v, o) => (S.ren === v.id ? `<div class="ka">${pole(v.id, v.n)}</div>` : `<div class="ka${jeOtevreny(v) ? ' on' : ''}${S.sel.pohledy.has(v.id) ? ' sel' : ''}" data-r="${v.id}"${c.org ? ' draggable="true"' : ''}>${vyber(c) ? zas(String(S.sel.pohledy.has(v.id)), 'zaskrt', v.id, v.n) : ''}<button class="kab" data-a="${vyber(c) ? 'zaskrt' : 'otevri'}" data-id="${v.id}"${jeOtevreny(v) ? ' aria-current="true"' : ''}>${kresba(v)}<span class="tx"><span class="n">${zvyr(kratce(v, o))}</span><span class="meta"><span>${merit(v)}</span>${naVykr(v)}</span></span></button>${tecky(v.id, v.n)}</div>`);
  if (S.q) { const h = videt(); return [hl, (h.length ? h.map((v) => karta(v)).join('') : nicP()) + jinde(c)]; }
  if (q) return [hl, drobek('Pohledy', q.n, q.pust ? tecky(q.pust, q.n, 'menuslozka') : '', `${pohledu(q.items.length)}, ${hotovo(q.items)}`) + (q.items.map((v) => karta(v, S.del.b === 'kus' ? q.n : '')).join('') || '<p class="nic">Prázdná složka.</p>')];
  return [hl, g.map((x) => { const n = x.items.filter((v) => v.l).length; return vstup(c, x.id, ik(x.i, 'lg'), x.n, `<span class="pruh" aria-hidden="true"><i style="width:${x.items.length ? (n / x.items.length) * 100 : 0}%"></i></span>${x.items.length ? hotovo(x.items) : 'prázdná'}`, x.items); }).join('') || nicP()];
}
function pohledyC(c) {
  const [sl, sm] = S.trid, klic = { n: (v) => v.n, l: (v) => cislo(v.l) || '~', m: (v) => v.m }[sl];
  const srov = (a, b) => (klic(a) < klic(b) ? -1 : klic(a) > klic(b) ? 1 : 0) * sm;
  const h = (k, n) => `<button data-a="trid" data-id="${k}" aria-label="Seřadit podle: ${n}" class="${sl === k ? 'on' : ''}">${n}${sl === k ? ik('down', sm < 0 ? 'nah' : '') : ''}</button>`;
  const rad = (v, o) => {
    if (S.ren === v.id) return `<div class="r">${pole(v.id, v.n)}</div>`;
    const on = jeOtevreny(v), sel = S.sel.pohledy.has(v.id);
    return `<div class="tr${on ? ' on' : ''}${sel ? ' sel' : ''}" data-r="${v.id}"${c.org ? ' draggable="true"' : ''}>${vyber(c) ? zas(String(sel), 'zaskrt', v.id, v.n) : ''}<button class="tn" data-a="${vyber(c) ? 'zaskrt' : 'otevri'}" data-id="${v.id}"${on ? ' aria-current="true"' : ''}>${ik(DRUH_IK[v.k])}<span class="n">${zvyr(kratce(v, o))} <span class="mu">${merit(v)}</span></span></button><span class="tm">${merit(v)}</span>${v.l ? `<button class="tv" data-a="ukazvykres" data-id="${v.l}" title="Otevřít výkres ${esc(cislo(v.l))}">${esc(cislo(v.l))}</button>` : `<button class="tv um" data-a="menuumistit" data-id="${v.id}" aria-haspopup="menu" aria-label="Umístit na výkres: ${esc(v.n)}">Umístit${ik('down')}</button>`}${tecky(v.id, v.n)}</div>`;
  };
  const g = rozdel(S.del.c);
  const t = g.map((q) => skupina(c, q.id, q.n, q.items, () => [...q.items].sort(srov).map((v) => rad(v, S.del.c === 'kus' ? q.n : '')).join(''), { c: 'hlavni' + (q.id === 'neni' ? ' chybi' : ''), i: q.i, akce: '<span class="tecky"></span>' })).join('');
  return [lista(c, btnVolby(c)).replace(/<\/div>$/, btnNovy() + '</div>') + filtry() + `<div class="th">${vyber(c) ? '<span class="zas"></span>' : ''}${h('n', 'Název')}${h('m', 'Měř.')}${h('l', 'Výkres')}<span class="tecky"></span></div>`, (t || nicP()) + jinde(c)];
}

/* --- Dnešní stav k porovnání (bez oprav) --- */
function projektDnes(c) {
  const r = (x, n) => radek({ ...c, v: 'dnes' }, x, { nazev: n, meta: vyskaM(x) });
  return ['', SKUPINY.map((g) => {
    const it = P.filter((x) => x.g === g.id);
    const telo = g.id === 'kusy' ? KUSY.map((k) => `<div class="dk"><span>${esc(celeKus(k))}</span>${tecky(k.id, celeKus(k), 'menukus')}</div><div class="dn">${P.filter((x) => x.kus === k.id).map((x) => r(x, /\(2\)$/.test(x.n) && x.k !== 'kr' ? celeJmeno(x) : x.n)).join('')}</div>`).join('') : it.map((x) => r(x)).join('') + (g.id === '3d' ? P.filter((x) => x.k === 'k3').map((x) => r(x, celeJmeno(x))).join('') : '');
    return `<div class="dg">${g.n}</div>${telo}`;
  }).join('')];
}
function pohledyDnes(c) {
  const vs = V.filter((v) => (!S.sada || v.s === S.sada) && (!S.q || sedi(v.n)));
  const vlastni = vs.filter((v) => !v.ref), z = vs.filter((v) => v.ref);
  const r1 = (v) => `<div class="r${jeOtevreny(v) ? ' on' : ''}">${zas(String(S.sel.pohledy.has(v.id)), 'zaskrt', v.id, v.n)}<button class="rb" data-a="otevri" data-id="${v.id}">${ik(DRUH_IK[v.k])}<span class="tx"><span class="n">${esc(v.n)}</span><span class="cesta">${merit(v)} · ${v.s}</span></span></button>${tecky(v.id, v.n)}</div>`;
  const r2 = (v) => `<div class="r pul${jeOtevreny(v) ? ' on' : ''}"><button class="rb" data-a="otevri" data-id="${v.id}">${ik(DRUH_IK[v.k] === 'cube' ? 'cube' : 'elevation')}<span class="tx"><span class="n">${esc(v.n)}</span><span class="cesta">${merit(v)}</span></span></button><button class="krizek" data-a="odeber" data-id="${v.id}" aria-label="Odebrat z Pohledů: ${esc(v.n)}">${ik('close')}</button></div>`;
  return [`<div class="dl"><select data-sada aria-label="Sada"><option value="">Všechny sady</option>${['Studie', 'Projekt', 'Elektro', 'Bourací práce'].map((s) => `<option${S.sada === s ? ' selected' : ''}>${s}</option>`).join('')}</select><input data-hled id="hled-dnes" placeholder="Hledat pohled…" aria-label="Hledat pohled" value="${esc(S.q)}"></div><div class="dl"><button class="btn" data-a="novypohled">+ Nový pohled z okna</button><button class="btn" data-a="mimo" data-id="Nový prázdný půdorys">Nový prázdný půdorys…</button><button class="btn" data-a="mimo" data-id="Nová situace">+ Nová situace</button></div>`, vlastni.map(r1).join('') + z.map(r2).join('')];
}

/* --- Výkresy (záložka a sloupec Organizátoru) --- */
function vykresy(c) {
  return [c.org ? '' : `<div class="lista"><button class="btn" data-a="organizator">${ik('organizer')}Organizátor</button></div>`, slozVykr.map(([f, n]) => {
    const it = LISTY.filter((x) => x.f === f);
    return `<div class="dg">${esc(f)} ${esc(n)}</div>${it.map((x) => { const k = V.filter((v) => v.l === x.id).length; return `<div class="r${x.id === S.open ? ' on' : ''}${c.org && S.cil === x.id ? ' cil' : ''}" data-list="${x.id}"><button class="rb" data-a="${c.org ? 'cil' : 'otevri'}" data-id="${x.id}"${c.org ? ` aria-pressed="${S.cil === x.id}"` : ''}>${ik('sheet')}<span class="tx"><span class="n">${esc(cislo(x.id))} ${esc(x.n)}</span></span><span class="meta"><span title="Kreseb na výkresu">${k || 'prázdný'}</span></span></button></div>`; }).join('')}`;
  }).join('')];
}

const KRESLI = { projekt: { dnes: projektDnes, a: projektA, b: projektB, c: projektC }, pohledy: { dnes: pohledyDnes, a: pohledyA, b: pohledyB, c: pohledyC }, vykresy: { a: vykresy }, export: { a: () => ['', '<p class="nic">Export výkresů do PDF zůstává, jak je. Maketa ho nemění.</p>'] } };
/** Tělo seznamu: pevná hlavička, posuvný seznam, patička. */
function seznam(c) {
  const [hl, telo] = KRESLI[c.t][c.v](c);
  return `<div class="sez v-${c.v} t-${c.t}${c.org ? ' org' : ''}" data-t="${c.t}" data-v="${c.v}" data-klic="${c.t}.${c.v}.${c.org ? 'o' : c.vedle ? 'v' : 'p'}${c.v === 'b' ? S.str[c.t].join('/') : ''}"${c.vedle ? ' data-vedle="1"' : ''}${c.org ? ' data-org="1"' : ''}><div class="hl">${hl}</div><div class="posuv" tabindex="-1">${telo}</div>${S.sel[c.t] && (c.v !== 'dnes' || S.sel[c.t].size) ? paticka(c) : ''}</div>`;
}
