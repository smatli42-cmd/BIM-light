/* Klikání: stavy makety, dlaždice, plocha. */
let STAV = 'prehled';
const dilNovy = (id, p) => { const d = DILY.find((q) => q[0] === id); return { id, w: d[2], h: d[3], t: d[4], rot: 0, zrc: false, poc: 1, roz: 300, sym: false, p }; };
const osa = () => ({ d: DV[0], x: DV[0].x + DV[0].w / 2, y: DV[0].y + 60 });
const STAVY = {
  prehled: () => vychozi({}),
  prihradka: () => vychozi({ sel: { k: 'prihradka', id: 'c1' } }),
  pricka: () => vychozi({ sel: { k: 'pricka', id: 'p1' } }),
  tyc: () => vychozi({ sel: { k: 'tyc', id: 't1' }, tab: 'nastavit' }),
  calouneni: () => vychozi({ scena: 'lava', sel: { k: 'calouneni', id: 'o' }, tab: 'nastavit' }),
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
  for (const q of r) { if (G[q] || STR[q]) S.page = q; if (STR[q] || q === 'nastavit') S.tab = 'nastavit'; if (q === 'pridat') S.tab = 'pridat'; if (F[q] && !G[q]) S.arm = q; if (/^z\d$/.test(q)) S.v.zal = +q[1]; }
  if (wide && S.tab === 'pridat' && !S.sel && !S.page) S.page = kat()[0];
  vykresli();
}
const vybrat = (k, id) => { S.sel = { k, id }; S.page = null; S.ai = null; S.arm = null; S.q = ''; S.tab = VYBER[k] && ['tyc', 'calouneni', 'dil', 'podnozS', 'deskaS', 'celo', 'kus', 'spolecny'].includes(k) ? 'nastavit' : 'pridat'; };
const zrus = () => { S.sel = null; S.page = wide ? kat()[0] : null; S.tab = 'pridat'; S.arm = null; S.ai = null; };
let cas;
const rekni = (t) => { S.rada = t; clearTimeout(cas); cas = setTimeout(() => { S.rada = ''; $('.rada')?.remove(); }, 4200); };

function funkce(id, v) {
  if (id === 'kota') return rekni('Klikněte dva body a místo kóty.');
  if (v) { S.v[v] = id; if (v === 'vzor' && S.sel && S.scena !== 'lava' && S.sel.k !== 'calouneni') { const n = vyberNazev(); vybrat('calouneni', S.sel.id); rekni(`Čalounění je na dílci ${n}.`); } else if (v === 'vzor' && S.scena !== 'lava' && !S.sel) { S.arm = null; rekni('Vzor vybrán: klikněte na desku, dvířka nebo sedák.'); } else if (v === 'top' && id === 'top_vlastni') rekni('Obrys desky se kreslí v Editoru 2D.'); return; }
  const g = F[id][2] || '.';
  if (g === 'ai') {
    if (S.scena === 'stul' && /^pod/.test(id)) { S.v.podnoz = { podX: 'pod_x', podL: 'pod_lich', podT: 'pod_tubka' }[id]; vybrat('podnozS', 'p'); return rekni('Podnož je pod deskou, přizpůsobila se jejím rozměrům.'); }
    if (/^pod/.test(id)) { M = novaSkrin(); S.scena = 'stul'; S.v.podnoz = { podX: 'pod_x', podL: 'pod_lich', podT: 'pod_tubka' }[id]; STAV = 'stul'; return vybrat('podnozS', 'p'); }
    if (S.scena !== 'skrinDil') {
      const v = S.sel;
      S.odkud = S.scena; S.scena = 'skrinDil'; S.strana = 0;
      S.host = S.odkud === 'stul' ? 'stul' : S.odkud === 'lava' ? 'operak' : S.odkud === 'sestava' || v?.k === 'celo' ? 'dvere' : v?.k === 'pricka' ? 'p1' : v?.k === 'police' ? 'dno' : v?.id === 'bokL' ? 'bokL' : 'bokP';
      S.sel = null;
    }
    S.dil = dilNovy(id, null); S.arm = 'ai'; return;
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
  else if (d.s) { const [k, id] = d.s.split(':'); vybrat(k, id); }
  else if (d.g) { S.page = d.g; S.tab = 'pridat'; S.q = ''; S.arm = null; }
  else if (d.n) S.page = d.n;
  else if (d.tab) { S.tab = d.tab; S.page = wide && d.tab === 'pridat' && !S.sel ? kat()[0] : null; S.ai = null; S.arm = null; }
  else if ('zpet' in d) { if (S.ai) S.ai = null; else if (S.druh) { S.druh = null; S.arm = null; } else S.page = null; }
  else if ('zrus' in d) zrus();
  else if ('stop' in d) S.arm = null;
  else if (d.w) S.v[d.w] = d.i;
  else if (d.fil) S.filtr = d.fil;
  else if (d.ai) S.ai = {};
  else if ('vymod' in d) S.ai = { hotovo: true };
  else if ('uloz' in d) { S.ai = null; S.page = null; S.dil = dilNovy('rozeta', null); S.arm = 'ai'; rekni('Díl je v knihovně. Ukažte, kam patří.'); }
  else if (d.druh) { const [i, j] = d.druh.split(':').map(Number), q = DRUHY[i][1][j]; const r = { d_satni: [360, 120], d_dvirka: [200, 120], d_vestavna: [400, 130], d_komoda: [200, 90], d_stul: [320, 160], d_stulJ: [360, 180], d_stulK: [220, 220], d_stolek: [220, 120], d_lavice: [320, 100], d_pult: [360, 140], d_deska: [320, 120], d_policeK: [200, 50], d_policeP: [200, 50], d_satniD: [180, 20], d_sestava: [460, 120], d_zidle: [90, 90] }[q[0]] || [180, 120]; if (q[0] === 'd_atyp' || q[0] === 'd_predmety') { rekni(q[1] + ': otevře se obrázková knihovna přímo v panelu.'); return vykresli(); } S.arm = 'kus'; POS = null; S.druh = { o: q[0], n: q[1], r, v: /stul|lavice|deska/.test(q[0]) ? 750 : q[0] === 'd_stolek' ? 450 : 2100 }; }
  else if (d.m || d.p) { const k = d.m || d.p, s = d.m ? -1 : 1; if (k === 'poc') S.dil.poc = Math.min(4, Math.max(1, S.dil.poc + s)); else if (k === 'poli') S.poli = Math.min(5, Math.max(1, S.poli + s)); else S.v[k] = Math.min(k === 'pocet' ? 2 : 6, Math.max(1, (S.v[k] || { vice: 2, kridla: 3, noh: 4 }[k] || 1) + s)); }
  else if ('rot' in d) S.dil.rot = (S.dil.rot + 90) % 360;
  else if ('zrc' in d) S.dil.zrc = !S.dil.zrc;
  else if ('sym' in d) S.dil.sym = !S.dil.sym;
  else if (d.r) {
    if (d.r === '@aidily') { S.page = 'aidily'; S.tab = 'pridat'; S.sel = null; }
    else if (d.r === '@aiNova') { S.page = 'aidily'; S.tab = 'pridat'; S.sel = null; S.ai = {}; }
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
  if (e.target.dataset?.k === 'host') { S.host = Object.keys(NOSIC).find((q) => NOSIC[q][0] === e.target.value); S.strana = 0; const d = plochy()[0]; S.dil.p = { d, x: d.x + d.w / 2, y: d.y + d.h / 2 }; return vykresli(); }
  if (e.target.dataset?.k === 'strana') { S.strana = e.target.selectedIndex; return vykresli(); }
  const k = e.target.dataset?.k, v = +String(e.target.value).replace(/\s/g, '');
  if (!k || !S.dil || Number.isNaN(v)) return;
  if (k === 'px') S.dil.p.x = S.dil.p.d.x + v / MM; else if (k === 'py') S.dil.p.y = S.dil.p.d.y + (v + ((S.dil.poc - 1) * S.dil.roz) / 2) / MM; else S.dil[k] = v;
  plocha();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (S.arm) S.arm = null; else if (S.page) S.page = null; else if (S.sel) zrus(); else return; vykresli(); } });
const bod = (e) => { const s = $('#svg'), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
$('#plocha').addEventListener('pointermove', (e) => { if (S.arm) { POS = bod(e); plocha(); } });
$('#plocha').addEventListener('pointerleave', () => { if (S.arm) { POS = null; plocha(); } });
$('#plocha').addEventListener('pointerup', (e) => {
  if (!S.arm) return;
  POS = bod(e);
  if (S.arm === 'kus') { const [w, d] = S.druh.r, y = POS.y < 200 ? 64 : Math.min(426 - d, POS.y - d / 2); S.druh.p = { x: Math.min(536 - w, Math.max(64, POS.x - w / 2)), y }; S.arm = null; const o = S.druh.o, n = S.druh.n; const kam = /stul|stolek/.test(o) ? 'stul' : o === 'd_lavice' ? 'calouneni' : o === 'd_sestava' ? 'sestava' : 'prehled'; stav(kam); rekni(`${n} stojí v půdorysu a je otevřený v editoru.`); return vykresli(); }
  if (S.arm === 'ai') { S.dil.p = prichyt(POS); vybrat('dil', 'd'); return vykresli(); }
  const id = S.arm, g = F[id][2] || '.', q = g[0] === '.' ? null : duch(g, POS);
  if (q) { const [k, n] = q.hotovo(); vybrat(k, n); rekni(`${F[id][0]}: hotovo.`); }
  else if (g[0] === '.') { M.body.push({ ...POS, n: F[id][0], st: S.scena === 'stul', ku: S.scena === 'sestava' }); S.arm = null; if (G.spolecne[3][0][1].split(' ').includes(id)) { S.spol = id; vybrat('spolecny', id); } rekni(`${F[id][0]}: hotovo.`); }
  POS = null; vykresli();
});
addEventListener('hashchange', () => stav(location.hash.slice(1) || 'prehled'));
stav(location.hash.slice(1) || 'prehled');
