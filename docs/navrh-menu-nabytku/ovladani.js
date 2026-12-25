/* Klikání: stavy makety, dlaždice, plocha. */
let STAV = 'prehled';
const dilNovy = (id, p) => { if (id === 'panel') return { id, w: 400, h: 400, t: 60, rot: 0, zrc: false, sl: 1, poc: 1, mez: 0, roz: 0, sym: false, vz: S.v.vzor, p }; const d = DILY.find((q) => q[0] === id); return { id, w: d[2], h: d[3], t: d[4], rot: 0, zrc: false, poc: 1, roz: 300, sym: false, p }; };
const osa = () => ({ d: DV[0], x: DV[0].x + DV[0].w / 2, y: DV[0].y + 60 });
const STAVY = {
  prehled: () => vychozi({}),
  prihradka: () => vychozi({ sel: { k: 'prihradka', id: 'c1' } }),
  pricka: () => vychozi({ sel: { k: 'pricka', id: 'p1' } }),
  tyc: () => vychozi({ sel: { k: 'tyc', id: 't1' }, tab: 'nastavit' }),
  calouneni: () => vychozi({ scena: 'lava', sel: { k: 'calouneni', id: 'o' }, tab: 'nastavit' }),
  calpanel: () => { vychozi({ scena: 'skrinDil', odkud: 'skrin', host: 'bokP', sel: { k: 'panel', id: 'd' }, tab: 'nastavit' }); S.v.calKam = 'calPanel'; S.dil = { ...dilNovy('panel', { d: plochy()[0], x: 300, y: 230 }), poc: 2 }; },
  mezi: () => { vychozi({ scena: 'mezera', tab: 'nastavit' }); S.mezi = [meziNovy('sedakMezi', 0)]; S.sel = { k: 'mezi', id: S.mezi[0].id }; },
  novy: () => vychozi({ scena: 'novy' }),
  stul: () => vychozi({ scena: 'stul' }),
  dily: () => vychozi({ scena: 'skrinDil', page: 'aidily', dil: dilNovy('rozeta', null) }),
  pricdil: () => vychozi({ scena: 'skrinDil', odkud: 'skrin', host: 'p1', strana: 1, sel: { k: 'dil', id: 'd' }, tab: 'nastavit', dil: { ...dilNovy('rozeta', { d: { x: 244, y: 41.6, w: 112, h: 426.8 }, x: 300, y: 130 }), poc: 2 } }),
  umisteni: () => vychozi({ scena: 'skrinDil', sel: { k: 'dil', id: 'd' }, tab: 'nastavit', dil: { ...dilNovy('rozeta', osa()), sym: true } }),
  ai: () => vychozi({ scena: 'skrinDil', page: 'aidily', ai: {}, dil: dilNovy('rozeta', null) }),
  sestava: () => vychozi({ scena: 'sestava' }),
  spolecny: () => vychozi({ scena: 'sestava', sel: { k: 'spolecny', id: 'sSokl' }, spol: 'sSokl', tab: 'nastavit' }),
};
function stav(h) {
  const [n, ...r] = h.split('-');
  if (!STAVY[n]) return stav('prehled');
  M = novaSkrin(); STAV = n; POS = null; STAVY[n]();
  wide = r.includes('siroky');
  for (const q of r) { if (q === 'calPanel') { S.v.calKam = q; dejPanel(); continue; } if (G[q] || STR[q]) S.page = q; if (STR[q] || q === 'nastavit') S.tab = 'nastavit'; if (q === 'pridat') S.tab = 'pridat'; if (F[q] && !G[q]) S.arm = q; if (/^z\d$/.test(q)) S.v.zal = +q[1]; }
  if (wide && S.tab === 'pridat' && !S.sel && !S.page) S.page = kat()[0];
  vykresli();
}
const vybrat = (k, id) => { S.sel = { k, id }; S.page = null; S.ai = null; S.arm = null; S.q = ''; S.tab = VYBER[k] && ['tyc', 'calouneni', 'dil', 'panel', 'mezi', 'podnozS', 'deskaS', 'celo', 'kus', 'spolecny'].includes(k) ? 'nastavit' : 'pridat'; };
const zrus = () => { S.sel = null; S.page = wide ? kat()[0] : null; S.tab = 'pridat'; S.arm = null; S.ai = null; };
let cas;
const rekni = (t) => { S.rada = t; clearTimeout(cas); cas = setTimeout(() => { S.rada = ''; $('.rada')?.remove(); }, 4200); };

/** Deska, na kterou se panel nebo díl z AI chystá, podle toho, co je vybrané. */
const hostZ = (v, zdroj) => (zdroj === 'stul' ? 'stul' : zdroj === 'lava' ? 'operak' : zdroj === 'sestava' || v?.k === 'celo' ? 'dvere' : v?.k === 'pricka' ? 'p1' : v?.k === 'police' ? 'dno' : v?.id === 'bokL' ? 'bokL' : 'bokP');
const odloz = () => { if (S.dil?.id === 'panel' && S.dil.p) S.hot.push({ ...S.dil, host: S.host, strana: S.strana }); };
/** Vezme panel do ruky. Další panel má míry toho předchozího. */
function dejPanel(host) {
  const v = S.sel, st = S.dil?.id === 'panel' ? S.dil : null;
  if (st?.p) odloz();
  if (S.scena !== 'skrinDil') { S.odkud = S.scena === 'mezera' ? 'sestava' : S.scena; S.scena = 'skrinDil'; S.strana = 0; S.host = v?.k === 'police' ? (NOSIC[v.id] ? v.id : 'police') : v?.k === 'calouneni' && NOSIC[v.id] ? v.id : S.odkud === 'sestava' ? 'bokP' : hostZ(v, S.odkud); }
  if (host) { S.host = host; S.strana = 0; }
  S.dil = dilNovy('panel', null);
  if (st) Object.assign(S.dil, { w: st.w, h: st.h, t: st.t });
  Object.assign(S, { sel: null, page: 'calouneni', tab: 'pridat', ai: null, q: '', arm: 'ai' }); S.v.calKam = 'calPanel'; POS = null;
}
/** Panel zpátky na místo, když se přesun zruší. */
const vratPanel = () => { const s = S.dil?.stare; if (S.arm === 'ai' && s) { S.dil.p = s.p; S.host = s.host; S.strana = s.strana; S.dil.sl = s.sl; S.dil.poc = s.poc; S.dil.stare = null; } };
function funkce(id, v) {
  if (id === 'calPanel') { if (S.arm === 'ai' && S.dil.id === 'panel') return; return dejPanel(); }
  if (id === 'panelZed') return dejPanel('zed');
  if (id === 'calDeska') { S.v.calKam = id; if (S.dil?.id === 'panel') S.arm = null; return; }
  if (F[id]?.[2] === 'mezi') { if (S.scena !== 'mezera') { odloz(); S.scena = 'mezera'; S.odkud = null; rekni('Pohled na stěnu: ukažte mezeru mezi dvěma kusy.'); } S.sel = null; S.tab = 'pridat'; if (!G[S.page]) S.page = 'calouneni'; S.arm = id; POS = null; return; }
  if (v === 'vzor' && (S.sel?.k === 'panel' || S.sel?.k === 'mezi')) { S.v.vzor = id; (S.sel.k === 'panel' ? S.dil : S.mezi.find((q) => q.id === S.sel.id)).vz = id; return; }
  if (v === 'vzor' && S.v.calKam === 'calPanel' && S.page === 'calouneni') { S.v.vzor = id; if (S.arm === 'ai' && S.dil.id === 'panel') S.dil.vz = id; else if (F[S.arm]?.[2] !== 'mezi') dejPanel(); return; }
  if (id === 'kota') return rekni('Klikněte dva body a místo kóty.');
  if (v) { S.v[v] = id; if (v === 'vzor' && S.sel && S.scena !== 'lava' && S.sel.k !== 'calouneni') { const n = vyberNazev(); vybrat('calouneni', S.sel.id); rekni(`Čalounění je na dílci ${n}.`); } else if (v === 'vzor' && S.scena !== 'lava' && !S.sel) { S.arm = null; rekni('Vzor vybrán: klikněte na desku, dvířka nebo sedák.'); } else if (v === 'top' && id === 'top_vlastni') rekni('Obrys desky se kreslí v Editoru 2D.'); return; }
  const g = F[id][2] || '.';
  if (g === 'ai') {
    if (S.scena === 'stul' && /^pod/.test(id)) { S.v.podnoz = { podX: 'pod_x', podL: 'pod_lich', podT: 'pod_tubka' }[id]; vybrat('podnozS', 'p'); return rekni('Podnož je pod deskou, přizpůsobila se jejím rozměrům.'); }
    if (/^pod/.test(id)) { M = novaSkrin(); S.scena = 'stul'; S.v.podnoz = { podX: 'pod_x', podL: 'pod_lich', podT: 'pod_tubka' }[id]; STAV = 'stul'; return vybrat('podnozS', 'p'); }
    if (S.scena !== 'skrinDil') {
      const v = S.sel;
      S.odkud = S.scena === 'mezera' ? 'sestava' : S.scena; S.scena = 'skrinDil'; S.strana = 0;
      S.host = hostZ(v, S.odkud);
      S.sel = null;
    }
    odloz(); S.dil = dilNovy(id, null); S.arm = 'ai'; return;
  }
  if (g[0] === '!') return rekni(g.slice(1));
  if (g[0] === '>') { S.page = id === 'posuvne' ? 'posuvne' : 'pracdeska'; return; }
  if (g === '=') { if (id.startsWith('ca_')) S.v.vzor = id; if (id.startsWith('st_')) S.v.styl = id; return rekni(`${F[id][0]}: nastaveno.`); }
  S.arm = S.arm === id ? null : id; POS = null;
}
const ZNAC = { m: -1, p: 1 };
document.addEventListener('click', (e) => {
  const b = e.target.closest('button, [data-s]');
  if (!b || (b.closest('#svg') && S.arm)) return;
  const d = b.dataset;
  if (d.stav) { const h = '#' + d.stav + (wide ? '-siroky' : ''); if (location.hash === h) stav(h.slice(1)); else location.hash = h; return; }
  if (b.id === 'sirka') { wide = !wide; if (wide && S.tab === 'pridat' && !S.sel && !S.page) S.page = kat()[0]; }
  else if (d.f) funkce(d.f, d.v);
  else if (d.s) {
    const [k, id] = d.s.split(':');
    if (k === 'panel' && id !== 'd') { const h = S.hot.splice(+id, 1)[0]; odloz(); S.dil = h; }
    vybrat(k, k === 'panel' ? 'd' : id);
    if (k === 'panel') S.v.vzor = S.dil.vz; else if (k === 'mezi') S.v.vzor = S.mezi.find((q) => q.id === id).vz;
  }
  else if (d.g) { S.page = d.g; S.tab = 'pridat'; S.q = ''; S.arm = null; }
  else if (d.n) S.page = d.n;
  else if (d.tab) { S.tab = d.tab; S.page = wide && d.tab === 'pridat' && !S.sel ? kat()[0] : null; S.ai = null; S.arm = null; }
  else if ('zpet' in d) { if (S.ai) S.ai = null; else if (S.druh) { S.druh = null; S.arm = null; } else S.page = null; }
  else if ('zrus' in d) zrus();
  else if ('stop' in d) { const zp = S.dil?.stare; vratPanel(); S.arm = null; if (zp) vybrat('panel', 'd'); }
  else if ('drzi' in d) { const m = S.mezi.find((q) => q.id === S.sel.id); m.w = m.w ? 0 : sirkaMez(m); }
  else if (d.w) S.v[d.w] = d.i;
  else if (d.fil) S.filtr = d.fil;
  else if (d.ai) S.ai = {};
  else if ('vymod' in d) S.ai = { ...S.ai, hotovo: true };
  else if ('uloz' in d && S.ai.panel) { S.v.vzor = 'ca_lem'; dejPanel(); rekni('Panel je v knihovně. Ukažte, kam patří.'); }
  else if ('uloz' in d) { S.ai = null; S.page = null; S.dil = dilNovy('rozeta', null); S.arm = 'ai'; rekni('Díl je v knihovně. Ukažte, kam patří.'); }
  else if (d.druh) { const [i, j] = d.druh.split(':').map(Number), q = DRUHY[i][1][j]; const r = { d_satni: [360, 120], d_dvirka: [200, 120], d_vestavna: [400, 130], d_komoda: [200, 90], d_stul: [320, 160], d_stulJ: [360, 180], d_stulK: [220, 220], d_stolek: [220, 120], d_lavice: [320, 100], d_pult: [360, 140], d_deska: [320, 120], d_policeK: [200, 50], d_policeP: [200, 50], d_satniD: [180, 20], d_sestava: [460, 120], d_zidle: [90, 90] }[q[0]] || [180, 120]; if (q[0] === 'd_atyp' || q[0] === 'd_predmety') { rekni(q[1] + ': otevře se obrázková knihovna přímo v panelu.'); return vykresli(); } S.arm = 'kus'; POS = null; S.druh = { o: q[0], n: q[1], r, v: /stul|lavice|deska/.test(q[0]) ? 750 : q[0] === 'd_stolek' ? 450 : 2100 }; }
  else if (d.m || d.p) { const k = d.m || d.p, s = d.m ? -1 : 1;
    if (k === 'mn') { const m = S.mezi.find((q) => q.id === S.sel.id); m.n = Math.min(4, Math.max(1, m.n + s)); }
    else if (S.dil?.id === 'panel' && (k === 'sl' || k === 'poc')) { const a = S.dil, max = vejdeSe(a, a.p.d)[k === 'sl' ? 0 : 1]; if (a[k] + s > max) rekni('Víc se jich na tuhle desku nevejde.'); zmenPan(a, () => { a[k] = Math.max(1, Math.min(max, a[k] + s)); }); }
    else if (k === 'poc') S.dil.poc = Math.min(4, Math.max(1, S.dil.poc + s)); else if (k === 'poli') S.poli = Math.min(5, Math.max(1, S.poli + s)); else S.v[k] = Math.min(k === 'pocet' ? 2 : 6, Math.max(1, (S.v[k] || { vice: 2, kridla: 3, noh: 4 }[k] || 1) + s)); }
  else if ('rot' in d) { S.dil.rot = (S.dil.rot + 90) % 360; if (S.dil.id === 'panel') S.dil.p = vejdi(S.dil, S.dil.p.d, S.dil.p.x, S.dil.p.y); }
  else if ('zrc' in d) S.dil.zrc = !S.dil.zrc;
  else if ('sym' in d) { const a = S.dil; a.sym = !a.sym; if (a.sym && a.id === 'panel') { const l = plochy(), o = (l[0].x + l[l.length - 1].x + l[l.length - 1].w) / 2; if (Math.abs(2 * (o - a.p.x)) < celek(a)[0] - 0.5) rekni('Panel leží na ose. Druhý se ukáže, až ho posunete ke straně.'); } }
  else if (d.r) {
    if (d.r === '@aidily') { S.page = 'aidily'; S.tab = 'pridat'; S.sel = null; }
    else if (d.r === '@aiNova') { S.page = 'aidily'; S.tab = 'pridat'; S.sel = null; S.ai = {}; }
    else if (d.r === '@aiPanel') { S.arm = null; S.page = 'aidily'; S.sel = null; S.ai = { panel: true }; }
    else if (d.r === '@presun') { S.dil.stare = { p: S.dil.p, host: S.host, strana: S.strana, sl: S.dil.sl, poc: S.dil.poc }; S.dil.p = null; Object.assign(S, { sel: null, page: 'calouneni', tab: 'pridat', arm: 'ai' }); S.v.calKam = 'calPanel'; POS = null; rekni('Vyberte kus a desku, nebo rovnou klikněte.'); }
    else if (d.r === '@vypln') { const a = S.dil, st = sousedi(a.p.d); S.hot = S.hot.filter((q) => !st.includes(q)); [a.sl, a.poc] = vejdeSe(a, a.p.d); a.sym = false; a.p = vejdi(a, a.p.d, a.p.d.x + a.p.d.w / 2, a.p.d.y + a.p.d.h / 2); rekni(`Deska vyplněná: ${a.sl} × ${a.poc}.${st.length ? ' Dřívější panely na ní nahradila mřížka.' : ''}`); }
    else if (d.r === '@smazMezi') { S.mezi = S.mezi.filter((q) => q.id !== S.sel.id); zrus(); }
    else if (d.r === '@smazDil') { S.dil.p = null; zrus(); }
    else if (d.r === '@smaz') { const id = S.sel.id; for (const k of ['desky', 'tyce', 'cela']) M[k] = M[k].filter((q) => q.id !== id); zrus(); }
    else rekni(d.r);
  } else return;
  vykresli();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { S.q = e.target.value; const p = e.target.selectionStart; vykresli(); $('#q').focus(); $('#q').setSelectionRange(p, p); }
});
document.addEventListener('change', (e) => {
  const kk = e.target.dataset?.k, pn = S.dil?.id === 'panel' && (S.scena === 'skrinDil');
  const stred = () => { const d = plochy()[0]; if (S.dil.stare) Object.assign(S.dil, { sl: S.dil.stare.sl, poc: S.dil.stare.poc }); zmensi(S.dil); if (S.dil.p) S.dil.p = vejdi(S.dil, d, d.x + d.w / 2, d.y + d.h / 2); };
  if (pn && kk === 'kus') { S.host = PKUSY[kusyP()[e.target.selectedIndex]][1][0]; S.strana = 0; stred(); return vykresli(); }
  if (pn && kk === 'host') { S.host = PKUSY[kusP()][1][e.target.selectedIndex]; S.strana = 0; stred(); return vykresli(); }
  if (kk === 'mdd') { S.mezi.find((q) => q.id === S.sel.id).dd = e.target.selectedIndex; return vykresli(); }
  if (e.target.dataset?.k === 'host') { S.host = Object.keys(NOSIC).find((q) => NOSIC[q][0] === e.target.value); S.strana = 0; const d = plochy()[0]; S.dil.p = { d, x: d.x + d.w / 2, y: d.y + d.h / 2 }; return vykresli(); }
  if (e.target.dataset?.k === 'strana') { S.strana = e.target.selectedIndex; return vykresli(); }
  const k = e.target.dataset?.k, v = +String(e.target.value).replace(/\s/g, '');
  if (k && /^m(w|v|vy|hl|t)$/.test(k) && v > 0) { const m = S.mezi.find((q) => q.id === S.sel.id); m[k.slice(1)] = k === 'mw' ? Math.min(v, MEZERY[m.g][1] * 10) : v; return vykresli(); }
  if (!k || !S.dil || Number.isNaN(v)) return;
  if (S.dil.id === 'panel') {
    const a = S.dil, p = a.p;
    if (!/^(zl|zp|sh|zs)$/.test(k)) { if (v < (/^[wht]$/.test(k) ? 10 : 0)) return vykresli(); zmenPan(a, () => { a[k] = v; }); }
    else if (p) { const [W, H] = celek(a), d = p.d; a.p = vejdi(a, d, k === 'zl' ? d.x + v / MM + W / 2 : k === 'zp' ? d.x + d.w - v / MM - W / 2 : p.x, k === 'sh' ? d.y + v / MM + H / 2 : k === 'zs' ? d.y + d.h - v / MM - H / 2 : p.y); }
    return vykresli();
  }
  if (k === 'px') S.dil.p.x = S.dil.p.d.x + v / MM; else if (k === 'py') S.dil.p.y = S.dil.p.d.y + (v + ((S.dil.poc - 1) * S.dil.roz) / 2) / MM; else S.dil[k] = v;
  plocha();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (S.arm) { const zp = S.dil?.stare; vratPanel(); S.arm = null; if (zp) vybrat('panel', 'd'); } else if (S.page) S.page = null; else if (S.sel) zrus(); else return; vykresli(); } });
const bod = (e) => { const s = $('#svg'), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
$('#plocha').addEventListener('pointermove', (e) => { if (S.arm) { POS = bod(e); plocha(); } });
$('#plocha').addEventListener('pointerleave', () => { if (S.arm) { POS = null; plocha(); } });
$('#plocha').addEventListener('pointerup', (e) => {
  if (!S.arm) return;
  POS = bod(e);
  if (S.arm === 'kus') { const [w, d] = S.druh.r, y = POS.y < 200 ? 64 : Math.min(426 - d, POS.y - d / 2); S.druh.p = { x: Math.min(536 - w, Math.max(64, POS.x - w / 2)), y }; S.arm = null; const o = S.druh.o, n = S.druh.n; const kam = /stul|stolek/.test(o) ? 'stul' : o === 'd_lavice' ? 'calouneni' : o === 'd_sestava' ? 'sestava' : 'prehled'; stav(kam); rekni(`${n} stojí v půdorysu a je otevřený v editoru.`); return vykresli(); }
  if (S.arm === 'ai') { const { d, x, y } = prichyt(POS); S.dil.p = { d, x, y }; S.dil.stare = null; vybrat(S.dil.id === 'panel' ? 'panel' : 'dil', 'd'); return vykresli(); }
  if (F[S.arm][2] === 'mezi') {
    const g = kteraMez(POS);
    if (g < 0) { rekni('Tady mezera není. Ukažte mezi dva kusy.'); return vykresli(); }
    const m = meziNovy(S.arm, g); S.mezi = S.mezi.filter((q) => q.g !== g || q.k !== S.arm).concat(m); POS = null; vybrat('mezi', m.id); rekni(`Šířka ${mm(sirkaMez(m) / MM)} mm je převzatá z mezery.`); return vykresli();
  }
  const id = S.arm, g = F[id][2] || '.', q = g[0] === '.' ? null : duch(g, POS);
  if (q) { const [k, n] = q.hotovo(); vybrat(k, n); rekni(`${F[id][0]}: hotovo.`); }
  else if (g[0] === '.') { M.body.push({ ...POS, n: F[id][0], st: S.scena === 'stul', ku: /sestava|mezera/.test(S.scena) }); S.arm = null; if (G.spolecne[3][0][1].split(' ').includes(id)) { S.spol = id; vybrat('spolecny', id); } rekni(`${F[id][0]}: hotovo.`); }
  POS = null; vykresli();
});
addEventListener('hashchange', () => stav(location.hash.slice(1) || 'prehled'));
stav(location.hash.slice(1) || 'prehled');
