/* Panel podhledu: Přidat | Nastavit. Stejné díly jako schválený levý panel nábytku. */
const $ = (s) => document.querySelector(s);
const ik = (d, w = 1.6) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { dal: 'M6 3l5 5-5 5', zpet: 'M10 3L5 8l5 5', x: 'M4 4l8 8M12 4l-8 8', kos: 'M3 4.5h10M6.5 4.500V3h3v1.500M4.500 4.500l.6 8.500h5.800l.6 -8.500M6.800 7v3.600M9.200 7v3.600', undo: 'M6 3L3 6l3 3M3 6h6.500a3.500 3.500 0 0 1 0 7H7', redo: 'M10 3l3 3-3 3M13 6H6.500a3.500 3.500 0 0 0 0 7H9' };
const S = {};
/* obrázky úrovní: pohled zdola do rohu, světlejší = výš */
const UOBR = {
  rovny: '<path class="t-u tn" d="M8 14L92 14L78 50H22Z"/>',
  pas: '<path class="t-c tn" d="M8 10H92L78 54H22Z"/><path class="t-u tn" d="M27 20H73L66 43H34Z"/>',
  pasled: '<path class="t-c tn" d="M8 10H92L78 54H22Z"/><path class="t-cs tn" d="M27 20H73L66 43H34Z"/><path class="t-u" d="M34 25H66L62 39H38Z"/>',
  snizeni: '<path class="t-u tn" d="M8 10H92L78 54H22Z"/><path class="t-c tn" d="M8 10H52L46 35H16Z"/><path class="t-ct" d="M16 35H46L52 10V15L47 39H17Z"/>',
  ostruvek: '<path class="t-u tn" d="M8 10H92L78 54H22Z"/><path class="t-ct" d="M34 41H66L70 23V28L67 46H33Z"/><path class="t-c tn" d="M30 23H70L66 41H34Z"/>',
  zvyseni: '<path class="t-c tn" d="M8 10H92L78 54H22Z"/><path class="t-ct tn" d="M28 19H72L66 43H34Z"/><path class="t-u tn" d="M32 25H68L64 43H36Z"/>',
  obrys: '<path class="t-u tn" d="M8 10H92L78 54H22Z"/><path class="t-c tn" d="M8 10H60Q66 24 44 28T17 38Z"/><circle class="teck" cx="60" cy="10" r="2"/><circle class="teck" cx="44" cy="28" r="2"/><circle class="teck" cx="17" cy="38" r="2"/>',
  ai: '<path class="t-u tn" d="M8 10H92L78 54H22Z"/><path class="r-latka" d="M14 24q18 -12 36 0t38 0M17 33q16 -10 33 0t33 0M20 42q15 -9 30 0t30 0"/>',
};
const uobr = (k) => `<svg class="pic" viewBox="0 0 100 62" aria-hidden="true">${UOBR[k]}</svg>`;
const zobr = (k) => `<svg class="pic v" viewBox="${k === 'vyu' || k === 'lin' ? '-800 -480 1600 960' : '-420 -260 840 520'}" aria-hidden="true">${k === 'rada' ? [-300, -100, 100, 300].map((x) => znak('bod', x, 0)).join('') : k === 'drazka' ? '<path class="led" style="stroke-width:3" d="M-380 0H380"/><path class="tn" d="M-380 -45H380M-380 45H380"/>' : znak(k, 0, 0)}</svg>`;
const F = {
  pas: ['Pás po obvodu', 'u stěn níž'], snizeni: ['Sníženina', 'část u stěny'], ostruvek: ['Ostrůvek', 'uvnitř plochy'], zvyseni: ['Zvýšený střed', 'střed výš'], obrys: ['Vlastní obrys', 'kreslí se'], aiu: ['Tvar z AI', 'vlna, lamely'],
  celo: ['Rovné čelo', ''], led: ['LED kaslík', 'svítí na strop'], plov: ['Plovoucí hrana', 'bez světla'], ledhr: ['LED v hraně', 'profil v rohu'], sikme: ['Šikmé čelo', ''], oblouk: ['Oblé čelo', ''], schod: ['Dva schody', ''], vlastni: ['Vlastní profil', 'Editor 2D, AI'],
  pevne: ['Ke stěně', 'zatmelené'], stin: ['Stínová spára', ''], garnyz: ['Záclonový kaslík', ''], garnyzled: ['Záclony a LED', ''], ledst: ['LED u stěny', 'svítí na stěnu'], lista: ['Štuková lišta', ''],
  bod: ['Bodovka', ''], rada: ['Řada bodovek', 'rozdělí sama'], lin: ['Liniové svítidlo', ''], zav: ['Závěsné svítidlo', ''], vyu: ['Výustka', 'štěrbinová'], rev: ['Revizní dvířka', '400 × 400'], hla: ['Hlásič kouře', ''],
};
const HRANY = ['celo', 'led', 'plov', 'ledhr', 'sikme', 'oblouk', 'schod', 'vlastni'], ZARIZ = ['bod', 'rada', 'lin', 'zav', 'vyu', 'rev', 'hla'];
const obr = (id) => (UOBR[id] ? uobr(id) : id === 'aiu' ? uobr('ai') : HRANY.includes(id) || USTENY.includes(id) ? obrRez(id) : zobr(id));
const dlazd = (id, on) => `<button class="t" data-f="${id}" aria-pressed="${!!on}">${obr(id)}<span>${F[id][0]}</span>${F[id][1] ? `<small>${F[id][1]}</small>` : ''}</button>`;
const dl = (ids, on = () => S.arm) => `<div class="dl">${ids.map((i) => dlazd(i, i === on())).join('')}</div>`;
const cast = (n, h) => `<section>${n ? `<h3>${n}</h3>` : ''}${h}</section>`;
const pole = (l, c = 3) => `<div class="pole${c !== 3 ? ' c' + c : ''}">${l.map(([n, v, j = 'mm', k, vy]) => { const ks = S.kos['p-' + (k || n)]; if (ks !== undefined) { if (Array.isArray(v)) vy = +ks; else v = ks; } return `<label class="f"><span>${n}</span><span class="bx">${Array.isArray(v) ? `<select data-k="${k || ''}" id="p-${k || n}">${v.map((q, i) => `<option value="${i}"${i === vy ? ' selected' : ''}>${q}</option>`).join('')}</select>` : `<input value="${v}" data-k="${k || ''}" id="p-${k || n}" inputmode="${j ? 'numeric' : 'text'}">${j ? `<i>${j}</i>` : ''}`}</span></label>`; }).join('')}</div>`;
const seg = (k, l, v) => `<div class="seg seg2" role="group">${l.map((n, i) => `<button data-seg="${k}" data-i="${i}" aria-pressed="${i === v}">${n}</button>`).join('')}</div>`;
const radek = (n, o, s, d) => `<button class="rad" ${d}>${o}<span><b>${n}</b><small>${s}</small></span>${ik(I.dal)}</button>`;
const tl = (l) => `<div class="tlac">${l.map(([n, a, p]) => `<button class="b${p || ''}" data-a="${a}">${n}</button>`).join('')}</div>`;
const zpetB = (n) => `<button class="zpet" data-a="zpetP">${ik(I.zpet)}${n}</button>`;
const mm = (v) => Math.round(v).toLocaleString('cs-CZ').replace(/\u00a0/g, ' ');

/** Dvojice výška od podlahy a snížení pod strop: jedna hodnota, dvě pole. */
const vyskaP = (v) => pole([['Světlá výška', v, 'mm', 'v'], ['Pod stropem', STROP - v, 'mm', 'pod']], 2);
const skladby = (v) => `<div class="dl">${Object.entries(SKL).map(([k, s]) => `<button class="t" data-sk="${k}" aria-pressed="${v === k}">${obrSkl(k)}<span>${s.n}</span><small>${s.p}</small></button>`).join('')}</div>`;
/** Hlášky kontroly. */
function kontroly(m, k, v) {
  const h = [];
  if (!m.je) return h;
  if (v.min < 2200) h.push(['Nízko', `Nejnižší místo má ${mm(v.min)} mm. V obytné místnosti je mez 2 200 mm.`]);
  else if (v.podil > 0.5) h.push(['Nízko', `Pod 2 500 mm je ${Math.round(v.podil * 100)} % místnosti, dovolená je polovina.`]);
  const vysO = 2450; if (k.steny.some((s) => s.s === 'b' && s.o[0] !== 'w' && uId(m, s.o).v < vysO)) h.push(['Okno', `Podhled u okna je níž než nadpraží (${mm(vysO)} mm). Dejte sem záclonový kaslík nebo podhled zvedněte.`]);
  for (const x of k.hrany) if (x.typ === 'led' && x.dz - m.miry.led.l < 100) { h.push(['LED', `Mezera nad kaslíkem je ${x.dz - m.miry.led.l} mm. Pod 100 mm bude světlo jen úzký pruh.`]); break; }
  const nej = m.u.filter((u) => k.plochy[u.id] && STROP - u.v < 45); if (nej.length) h.push(['Rošt', `${nej[0].n}: pod stropem zbývá ${STROP - nej[0].v} mm, rošt s deskou potřebuje aspoň 45 mm.`]);
  for (const z of m.sv) { const b = k.bunky.find((e) => z.x > e.x && z.x < e.x + e.w && z.y > e.y && z.y < e.y + e.h); if (b && b.o[0] === 'w') { h.push(['Zařízení', `${NAZS[z.k]} leží v kaslíku, ne v podhledu.`]); break; } }
  return h;
}
const hlasky = (h) => h.map(([a, b]) => `<p class="vzkaz"><b>${a}.</b> ${b}</p>`).join('');

/* ---- stránky ---- */
const PREDL = [['rovny', 'Rovný', 'jedna výška'], ['pasled', 'Pás s LED', 'po obvodu'], ['zvyseni', 'Zvýšený střed', 'LED kaslík'], ['snizeni', 'Nad linkou', 'sníženina'], ['ostruvek', 'Ostrůvek', 'nad stolem'], ['ai', 'Popsat slovy', 'navrhne AI']];
function sNovy() {
  return cast('Jak má vypadat', `<div class="dl">${PREDL.map(([k, n, p]) => `<button class="t" data-pr="${k}" aria-pressed="${S.pr === k}">${uobr(k)}<span>${n}</span><small>${p}</small></button>`).join('')}</div>`) +
    cast('Výška', vyskaP(S.v)) + cast('Kam', seg('kam', ['Celá místnost', 'Vlastní obrys'], S.kam)) + cast('Skladba', skladby(S.sk));
}
function sPridat() {
  const v = S.sel;
  if (v?.k === 'hrana') return sHrana();
  if (v?.k === 'stena') return sStena();
  if (v?.k === 'uroven') return cast('Do této úrovně', dl(ZARIZ)) + (K.hrany.some((h) => h.lo === v.id || h.hi === v.id) ? cast('Hrana dokola', dl(HRANY, () => hranaU(v.id))) : '') + cast('Další úroveň', dl(['pas', 'snizeni', 'ostruvek', 'zvyseni', 'obrys', 'aiu']));
  return cast('Úrovně', dl(['pas', 'snizeni', 'ostruvek', 'zvyseni', 'obrys', 'aiu'])) + cast('Hrana mezi výškami', dl(HRANY)) + cast('U stěny', dl(USTENY)) + cast('Do podhledu', dl(ZARIZ));
}
/** Společný typ hrany kolem úrovně, nebo nic, když se liší. */
const hranaU = (id) => { const t = [...new Set(K.hrany.filter((h) => (h.lo === id || h.hi === id) && h.hi[0] !== 'w').map((h) => h.typ))]; return t.length === 1 ? t[0] : null; };
const vybrHr = () => K.hrany.filter((h) => h.id === S.sel.id || h.par === S.sel.id);
const MIRYP = { led: [['Šířka kaslíku', 'w'], ['Výška lemu', 'l']], plov: [['Zapuštění', 'w']], ledhr: [['Výška profilu', 'p']], sikme: [['Sklon', 'u', '°']], oblouk: [['Poloměr', 'r']], schod: [['Šířka schodu', 'w']], vlastni: [['Šířka profilu', 'w']], stin: [['Šířka spáry', 's']], garnyz: [['Šířka', 'w']], garnyzled: [['Šířka', 'w'], ['Výška LED', 'l']], ledst: [['Mezera u stěny', 'w'], ['Výška lemu', 'l']], lista: [['Velikost', 'w']] };
const LEDP = () => cast('LED pásek', pole([['Barva světla', ['2 700 K', '3 000 K', '4 000 K', 'Měnitelná'], '', 'x1', 1], ['Příkon', 9.6, 'W/m', 'x2'], ['Napájení', ['V kaslíku', 'V revizi', 'Ve skříni'], '', 'x3', 0]]));
const okRez = (typ, dz) => { const r = rezDetail(typ, S.m, dz, { tx: 21 }); return `<div class="rezok"><svg class="v" viewBox="${r.box.join(' ')}">${r.s}</svg></div>`; };
function sHrana() {
  const l = vybrHr(), h = l[0]; if (!h) return '';
  const typ = h.typ, q = S.m.miry[typ], cel = l.reduce((s, x) => s + x.d, 0) / 1000;
  return cast('Tvar hrany', dl(HRANY, () => typ)) + okRez(typ, h.dz) + (MIRYP[typ] ? cast('Míry', pole([...MIRYP[typ].map(([n, k, j]) => [n, q[k], j || 'mm', 'mir:' + typ + ':' + k]), ...(typ === 'led' ? [['Pásek', ['Na lemu', 'U čela'], '', 'mir:led:pas', q.pas]] : [])])) : '') +
    cast('Platí pro', seg('rozsah', ['Celou hranici', 'Jen tento úsek'], S.sel.id === h.par ? 0 : 1)) + (profil(typ, q, h.dz).led ? LEDP() : '') + (typ === 'vlastni' ? tl([['Nakreslit v Editoru 2D', 'ed2'], ['Popsat AI', 'aiprof']]) : '') + `<p class="pozn">Délka ${cz(cel)} m, rozdíl výšek ${h.dz} mm. Čelo vznikne samo mezi dvěma výškami, měníte jen jeho tvar.</p>`;
}
function sStena() {
  const s = S.sel.id, typ = S.m.w[s], q = S.m.miry[typ], u = K.steny.find((x) => x.s === s && x.o[0] !== 'w') || K.hrany.find((h) => h.hi === 'w' + s), v = u ? vyska(S.m, u.o || u.lo) : S.m.u[0].v, L = (s === 't' || s === 'b' ? MIST.w : MIST.h) / 1000;
  return cast('Ukončení u stěny', dl(USTENY, () => typ)) + okRez(typ, STROP - v) + (MIRYP[typ] ? cast('Míry', pole([...MIRYP[typ].map(([n, k, j]) => [n, q[k], j || 'mm', 'mir:' + typ + ':' + k]), ...(typ[0] === 'g' ? [['Kolejnice', ['Jedna', 'Dvě'], '', 'x4', 1]] : [])])) : '') +
    cast('Platí pro', seg('steny', ['Tuto stěnu', 'Všechny stěny'], new Set(Object.values(S.m.w)).size === 1 ? 1 : 0)) + (profil(typ, q, 200).led && typ !== 'pevne' ? LEDP() : '') + `<p class="pozn">Stěna ${STRANY[s]}, délka ${cz(L)} m. Když stěnu posunete, ${typ[0] === 'g' ? 'kaslík' : 'podhled'} jde s ní.</p>`;
}
function sNastavit() {
  const v = S.sel, m = S.m;
  if (v?.k === 'hrana') return sHrana();
  if (v?.k === 'stena') return sStena();
  if (v?.k === 'zn') {
    const z = m.sv[v.id]; return cast('Poloha od stěn', pole([['Zleva', z.x, 'mm', 'zx'], ['Shora', z.y, 'mm', 'zy']], 2)) + tl([['Na osu úrovně', 'zosa'], ['Smazat', 'smaz']]) + `<p class="pozn">${NAZS[z.k]} se drží podhledu: výšku bere z úrovně, ve které leží. Když úroveň smažete, zůstane v místnosti.</p>`;
  }
  if (v?.k === 'uroven') {
    const u = uId(m, v.id), a = (K.plochy[u.id] || 0) / 1e6;
    return cast('Výška', vyskaP(u.v)) + (u.k === 'pas' ? cast('Rozměry', pole([['Šířka pásu', u.w, 'mm', 'uw']], 2)) : u.k === 'zaklad' ? '' : cast('Rozměry', pole([['Šířka', u.w, 'mm', 'uw'], ['Hloubka', u.h, 'mm', 'uh']], 2)) + cast('Od stěn', pole([['Zleva', u.x, '', 'ux'], ['Zprava', MIST.w - u.x - u.w, '', 'ur'], ['Shora', u.y, '', 'uy'], ['Zdola', MIST.h - u.y - u.h, '', 'ub']], 4)) + tl([['Na osu místnosti', 'uosa'], ['Podle stolu', 'ustul']])) +
      (K.hrany.some((h) => h.lo === u.id || h.hi === u.id) ? cast('Hrana dokola', dl(HRANY, () => hranaU(u.id))) : '') + cast('Skladba', skladby(sklU(m, u))) + (SKL[sklU(m, u)].r ? cast('Rastr kazet', seg('roh', ['Od středu', 'Od rohu'], u.roh ? 1 : 0)) : '') + `<p class="pozn">Plocha ${cz(a)} m².</p>`;
  }
  const y = vymery(m, K);
  return hlasky(kontroly(m, K, y)) + cast('Úrovně', m.u.map((u) => radek(u.n, uobr({ zaklad: 'rovny', pas: 'pas' }[u.k] || u.k), `${vm(u.v)}, ${SKL[sklU(m, u)].n}, ${cz((K.plochy[u.id] || 0) / 1e6)} m²`, `data-u="${u.id}"`)).join('')) +
    cast('Hrany', [...new Map(K.hrany.map((h) => [h.par + h.typ, h])).values()].map((h) => radek(NAZH[h.typ], obrRez(h.typ), `${h.hi === 'w0' ? 'volný okraj' : h.hi[0] === 'w' ? 'stěna ' + STRANY[h.hi[1]] : uId(m, h.lo).n + ' / ' + uId(m, h.hi).n}, ${cz(K.hrany.filter((q) => q.par === h.par && q.typ === h.typ).reduce((s, q) => s + q.d, 0) / 1000)} m`, h.hi[0] === 'w' ? `data-s="${h.hi[1]}"` : `data-p="${h.par}"`)).join('') || '<p class="pozn">Podhled má jednu výšku, žádné čelo tu není.</p>') +
    cast('Skladba celého podhledu', skladby(m.typ)) + cast('Rošt', pole([['Druh', ['CD v jedné rovině', 'CD ve dvou rovinách', 'Dřevěné latě', 'Rozpětí bez závěsů'], '', 'x5', 0], ['Závěs', ['Přímý', 'Noniový', 'Drátový'], '', 'x6', 0]], 2) + '<div style="height:.6rem"></div>' + pole([['Profily po', 500], ['Závěsy po', 900], ['Tmelení', ['Q2', 'Q3', 'Q4'], '', 'x7', 1]])) +
    cast('Místnost', `<table class="vym"><tr><td>Drží se obrysu<small>${MIST.cislo} ${MIST.nazev}</small></td><td><button class="b" data-a="vazba">${S.volny ? 'Ne' : 'Ano'}</button></td></tr><tr><td>Světlá výška<small>nejmenší, zapíše se do místnosti</small></td><td>${mm(y.min)} mm</td></tr><tr><td>Pod 2 500 mm<small>dovolena nejvýš polovina</small></td><td>${Math.round(y.podil * 100)} %</td></tr><tr><td>Objem místnosti</td><td>${cz(y.objem, 1)} m³</td></tr></table>`) +
    cast('Výměry', `<table class="vym"><tr><td>Podhled</td><td>${cz(y.plocha)} m²</td></tr><tr><td>Čela a kaslíky</td><td>${cz(y.cela)} m²</td></tr><tr><td>LED pásek</td><td>${cz(y.led)} m</td></tr></table>`) + tl([['Otevřít výpis', 'vypis'], ['Uložit jako předlohu', 'predl']]);
}
function sAi() {
  return zpetB('Popsat slovy') + `<label class="f"><span>Co má podhled umět</span><textarea id="aitext">Obývák s kuchyní. Po obvodu pás 50 cm s LED světlem na strop, nad linkou níž, aby se vešla digestoř, nad stolem ostrůvek, u oken kaslík na záclony.</textarea></label>` + (S.ai === 2 ? cast('Návrh', `<table class="vym">${[['Základní výška', '2 650 mm'], ['Pás po obvodu 500 mm, LED kaslík', '2 500 mm'], ['Sníženina nad linkou 3 600 × 1 500', '2 400 mm'], ['Ostrůvek nad stolem 1 800 × 900', '2 400 mm'], ['Záclonový kaslík u oken', '200 mm']].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`) + tl([['Vrátit', 'aizpet'], ['Nechat', 'aiok', ' p']]) + '<p class="pozn">Návrh je jeden krok Zpět. Každou část pak upravíte jako kreslenou rukou.</p>' : tl([['Navrhnout', 'ainavrh', ' p']]) + '<p class="pozn">AI použije stejné úrovně a hrany jako vy, nic zvláštního po ní nezůstane.</p>');
}
function sPodkrovi() {
  const p = S.pk, r = podkrovi(p);
  return cast('Kudy podhled vede', `<div class="dl">${[['Pod krokvemi', 'M10 56V44L50 12L90 44V56'], ['S kleštinami', 'M10 56V44L38 22H62L90 44V56'], ['S předstěnou', 'M24 56V34L38 22H62L76 34V56']].map(([n, d], i) => `<button class="t" data-pk="${i}" aria-pressed="${p.k === i}"><svg class="pic" viewBox="0 0 100 62"><path class="tn" d="M4 40L50 3L96 40"/><path class="sdk0" d="${d}" stroke-width="4"/><path class="sdk1" d="${d}" stroke-width="2.400"/></svg><span>${n}</span></button>`).join('')}</div>`) +
    cast('Míry', pole([['Vodorovná část', p.v, 'mm', 'pkv'], ['Kolínko', p.kol, 'mm', 'pkk'], ['Sklon střechy', p.sklon, '°', 'pks']])) + cast('Zlomy', pole([['Šikmina a strop', ['Pružný roh', 'Oblý', 'Stínová spára'], '', 'x8', 0], ['Šikmina a kolínko', ['Pružný roh', 'Oblý', 'Stínová spára'], '', 'x9', 0]], 2)) +
    cast('Skladba', skladby(p.sk)) + cast('Na metr délky pokoje', `<table class="vym"><tr><td>Šikminy</td><td>${cz(r.sik)} m²</td></tr><tr><td>Vodorovná část</td><td>${cz(r.vod)} m²</td></tr><tr><td>Kolínka</td><td>${cz(r.kol)} m²</td></tr><tr><td>Zlomy</td><td>4,00 m</td></tr></table>`) + '<p class="pozn">Sklon a kolínko se berou ze střechy a stěn. Tady je zadáváte jen v maketě.</p>';
}
