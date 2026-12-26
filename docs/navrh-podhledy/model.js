/* Model makety: jedna místnost, podhled s úrovněmi. Míry v mm, výšky nad čistou podlahou.
   Hrany a výměry se nikde neukládají, počítají se z úrovní – stejně to má dělat jádro programu. */
const MIST = { w: 7200, h: 5000, cislo: '1.02', nazev: 'Obývací pokoj s kuchyní' };
const STROP = 2800; // spodní líc stropní desky nad čistou podlahou
const STRANY = { t: 'severní', r: 'východní', b: 'jižní, okna', l: 'západní' };
/** Předvolby hran: mezi úrovněmi (e) a u stěny (w). Každá má vlastní míry. */
const MIRY0 = {
  celo: {}, led: { w: 100, l: 30, pas: 0 }, plov: { w: 80 }, ledhr: { p: 30 }, sikme: { u: 45 }, oblouk: { r: 120 }, schod: { w: 60 }, vlastni: { w: 90 },
  pevne: {}, stin: { s: 15 }, garnyz: { w: 200 }, garnyzled: { w: 220, l: 40 }, ledst: { w: 100, l: 40 }, lista: { w: 60 },
};
const klon = (o) => JSON.parse(JSON.stringify(o));
/** Prázdná místnost, jen strop. */
const mPrazdny = () => ({ je: false, typ: 'PO1', u: [], w: { t: 'pevne', r: 'pevne', b: 'pevne', l: 'pevne' }, e: {}, eu: {}, miry: klon(MIRY0), sv: [], n: 1 });
const mZaklad = (v = 2650) => ({ ...mPrazdny(), je: true, u: [{ id: 'u1', k: 'zaklad', n: 'Základní', v }], n: 2 });
/** Hotový obývák: obvodový pás, sníženina nad linkou, ostrůvek nad stolem, záclonový kaslík. */
function mHotovy() {
  const m = mZaklad();
  m.w.b = 'garnyz';
  m.u.push({ id: 'u2', k: 'pas', n: 'Pás po obvodu', w: 500, v: 2500 });
  m.u.push({ id: 'u3', k: 'snizeni', n: 'Nad linkou', x: 0, y: 0, w: 3600, h: 1500, v: 2400 });
  m.u.push({ id: 'u4', k: 'ostruvek', n: 'Nad stolem', x: 1000, y: 2250, w: 1800, h: 900, v: 2400 });
  m.e = { 'u1|u2': 'led', 'u1|u4': 'led' };
  m.n = 5;
  for (const x of [450, 1350, 2250, 3150]) m.sv.push({ k: 'bod', x, y: 1050 });
  for (const y of [1000, 2150, 3300]) m.sv.push({ k: 'bod', x: 6950, y });
  for (const x of [1450, 2350]) m.sv.push({ k: 'zav', x, y: 2700 });
  m.sv.push({ k: 'vyu', x: 1800, y: 750 }, { k: 'rev', x: 300, y: 400 }, { k: 'hla', x: 5000, y: 2400 });
  return m;
}
const OTEVR = { garnyz: 1, garnyzled: 1, ledst: 1 }; // hrany u stěny, kde podhled končí před stěnou
const uId = (m, id) => m.u.find((u) => u.id === id);
const vyska = (m, id) => (id[0] === 'w' ? STROP : uId(m, id).v);

/** Obdélníky úrovní v pořadí překrývání; poslední vyhrává. */
function obdelniky(m) {
  const { w: W, h: H } = MIST, r = [];
  const od = (s) => (OTEVR[m.w[s]] ? m.miry[m.w[s]].w : 0);
  const [L, P, T, B] = ['l', 'r', 't', 'b'].map(od);
  for (const u of m.u) {
    if (u.k === 'zaklad') r.push(u.w ? [u.id, u.x, u.y, u.x + u.w, u.y + u.h] : [u.id, 0, 0, W, H]);
    else if (u.k === 'pas') r.push([u.id, 0, 0, L + u.w, H], [u.id, W - P - u.w, 0, W, H], [u.id, 0, 0, W, T + u.w], [u.id, 0, H - B - u.w, W, H]);
    else r.push([u.id, u.x, u.y, u.x + u.w, u.y + u.h]);
  }
  if (L) r.push(['wl', 0, 0, L, H]);
  if (P) r.push(['wr', W - P, 0, W, H]);
  if (T) r.push(['wt', 0, 0, W, T]);
  if (B) r.push(['wb', 0, H - B, W, H]);
  return r;
}
/** Buňky (rozřezaná místnost) a z nich plochy, svislá čela a hrany u stěn. */
function spocti(m) {
  if (!m.je) return { bunky: [], hrany: [], steny: [], plochy: {} };
  const R = obdelniky(m), u = (a) => [...new Set(a)].sort((p, q) => p - q);
  const mez = (v, M) => Math.max(0, Math.min(M, v));
  const X = u([0, MIST.w, ...R.flatMap((r) => [mez(r[1], MIST.w), mez(r[3], MIST.w)])]), Y = u([0, MIST.h, ...R.flatMap((r) => [mez(r[2], MIST.h), mez(r[4], MIST.h)])]);
  const kdo = (i, j) => { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; let o = 'w0'; // w0 = mimo vlastní obrys, holý strop
    for (const r of R) if (x > r[1] && x < r[3] && y > r[2] && y < r[4]) o = r[0]; return o; };
  const nx = X.length - 1, ny = Y.length - 1, G = X.slice(0, -1).map((_, i) => Y.slice(0, -1).map((__, j) => kdo(i, j)));
  const bunky = [], plochy = {}, hrany = [], steny = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]);
    bunky.push({ o: G[i][j], x: X[i], y: Y[j], w: X[i + 1] - X[i], h: Y[j + 1] - Y[j] });
    plochy[G[i][j]] = (plochy[G[i][j]] || 0) + a;
  }
  // Hrana: lo = nižší úroveň, hi = vyšší, n = směr k vyšší.
  const pridej = (p, q, a, b, svis) => {
    if (p === q || vyska(m, p) === vyska(m, q)) return null;
    const pn = vyska(m, p) < vyska(m, q), lo = pn ? p : q, hi = pn ? q : p;
    return { lo, hi, a, b, n: svis ? [pn ? 1 : -1, 0] : [0, pn ? 1 : -1], dz: vyska(m, hi) - vyska(m, lo) };
  };
  const spoj = (l, h) => { const z = l.at(-1); if (h && z && z.lo === h.lo && z.hi === h.hi && z.n[0] === h.n[0] && z.n[1] === h.n[1] && z.b[0] === h.a[0] && z.b[1] === h.a[1]) z.b = h.b; else if (h) l.push(h); };
  for (let i = 1; i < nx; i++) for (let j = 0; j < ny; j++) spoj(hrany, pridej(G[i - 1][j], G[i][j], [X[i], Y[j]], [X[i], Y[j + 1]], true));
  for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) spoj(hrany, pridej(G[i][j - 1], G[i][j], [X[i], Y[j]], [X[i + 1], Y[j]], false));
  for (const h of hrany) {
    h.par = [h.lo, h.hi].sort().join('|');
    h.id = `${h.par}|${h.a}`;
    h.d = Math.abs(h.b[0] - h.a[0]) + Math.abs(h.b[1] - h.a[1]);
    h.typ = h.hi[0] === 'w' ? m.w[h.hi[1]] || m.e[h.par] || 'celo' : m.eu[h.id] || m.e[h.par] || 'celo';
  }
  const st = (o, s, a, b) => { const z = steny.at(-1); if (z && z.o === o && z.s === s) z.b = b; else steny.push({ o, s, a, b }); };
  for (let i = 0; i < nx; i++) st(G[i][0], 't', [X[i], 0], [X[i + 1], 0]);
  for (let j = 0; j < ny; j++) st(G[nx - 1][j], 'r', [MIST.w, Y[j]], [MIST.w, Y[j + 1]]);
  for (let i = 0; i < nx; i++) st(G[i][ny - 1], 'b', [X[i], MIST.h], [X[i + 1], MIST.h]);
  for (let j = 0; j < ny; j++) st(G[0][j], 'l', [0, Y[j]], [0, Y[j + 1]]);
  for (const s of steny) s.d = Math.abs(s.b[0] - s.a[0]) + Math.abs(s.b[1] - s.a[1]);
  return { bunky, hrany, steny, plochy };
}
/** Výměry pro výpis: m² ploch, m² čel a kaslíků, běžné metry, kusy. */
function vymery(m, k = spocti(m)) {
  const v = { ur: [], plocha: 0, cela: 0, kasl: {}, led: 0, stena: 0, svetla: 0, kus: {} };
  for (const u of m.u) { const a = (k.plochy[u.id] || 0) / 1e6; v.ur.push([u, a]); v.plocha += a; }
  for (const h of k.hrany) {
    const p = profil(h.typ, m.miry[h.typ], h.dz), a = (p.rozvin * h.d) / 1e6, r = (v.kasl[h.typ] ||= { d: 0, a: 0, usek: 0, dz: new Set() });
    r.d += h.d / 1000; r.a += a; r.usek++; r.dz.add(h.dz); v.cela += a;
    if (p.led) v.led += h.d / 1000;
  }
  for (const s of k.steny) if (s.o[0] !== 'w') v.stena += s.d / 1000;
  for (const s of m.sv) v.kus[s.k] = (v.kus[s.k] || 0) + 1;
  // Světlá výška: nejmenší, převažující a podíl plochy pod 2,50 m (vyhláška 146/2024 Sb., § 38).
  const celk = (MIST.w * MIST.h) / 1e6;
  v.min = m.je ? Math.min(...m.u.filter((u) => k.plochy[u.id]).map((u) => u.v)) : STROP;
  v.podil = m.u.filter((u) => u.v < 2500).reduce((s, u) => s + (k.plochy[u.id] || 0) / 1e6, 0) / celk;
  v.objem = m.je ? k.bunky.reduce((s, b) => s + b.w * b.h * vyska(m, b.o), 0) / 1e9 : celk * STROP / 1000;
  return v;
}
