/* Řezy hranou: jedna funkce pro obrázek dlaždice, detail na výkresu i svislý řez místností.
   Místní souřadnice: x vodorovně napříč hranou, y nahoru. Nižší podhled leží vlevo od 0 ve výšce 0, vyšší vpravo
   ve výšce dz. U stěny: podhled vlevo, líc stěny v x = 0, dz = vzdálenost ke stropní desce. */
const TL = 12.5; // tloušťka desky
const oblouk = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const delka = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
/** lo = kde končí nižší deska, hi = kde začíná vyšší, c = další desky, led = poloha pásku, al = hliníkový profil. */
function profil(typ, q, dz) {
  let p;
  if (typ === 'led') p = { lo: 0, hi: -q.w, c: [[[0, 0], [0, q.l]], [[-q.w, 0], [-q.w, dz]]], led: q.pas ? [-q.w + 14, 14] : [-13, q.l], lem: [0, q.l] };
  else if (typ === 'plov') p = { lo: 0, hi: -q.w, c: [[[-q.w, 0], [-q.w, dz]]] };
  else if (typ === 'ledhr') p = { lo: 0, hi: 0, c: [[[0, q.p], [0, dz]]], led: [2, q.p / 2], al: [-14, 0, 16, q.p], ven: 1 };
  else if (typ === 'sikme') { const x = dz / Math.tan((q.u * Math.PI) / 180); p = { lo: 0, hi: x, c: [[[0, 0], [x, dz]]] }; }
  else if (typ === 'oblouk') { const r = Math.min(q.r, dz); p = { lo: 0, hi: r, c: [[[0, 0], [0, dz - r], ...oblouk(r, dz - r, r, 180, 90)]] }; }
  else if (typ === 'schod') p = { lo: 0, hi: q.w, c: [[[0, 0], [0, dz / 2], [q.w, dz / 2], [q.w, dz]]] };
  else if (typ === 'vlastni') { const s = Math.min(1, dz / 150), w = q.w; p = { lo: 0, hi: w, c: [[[0, 0], [0, 25 * s], ...oblouk(w * 0.5, 25 * s, w * 0.5, 180, 90, 6), ...oblouk(w * 0.5, dz - 12, w * 0.5, 270, 360, 6).map(([x, y]) => [x, Math.max(y, 25 * s + w * 0.5)]), [w, dz]]] }; }
  else if (typ === 'garnyz' || typ === 'garnyzled') p = { lo: 0, hi: null, c: [[[0, 0], [0, dz]]], ...(typ === 'garnyzled' ? { led: [12, q.l], ven: 1, konz: [0, q.l - 10, 26, 5] } : {}) };
  else if (typ === 'ledst') p = { lo: 0, hi: null, c: [[[0, 0], [0, q.l]]], led: [-22, 14] };
  else p = { lo: 0, hi: 0, c: [[[0, 0], [0, dz]]] };
  p.rozvin = p.c.reduce((s, l) => s + delka(l), 0);
  return p;
}
const cesta = (l, f) => l.map((p, i) => (i ? 'L' : 'M') + f(p).map((v) => +v.toFixed(2)).join(' ')).join('');
/** Deska jako pás dané tloušťky: obrys a výplň. */
const deska = (l, f, t, kl = '') => `<path class="sdk0 ${kl}" d="${cesta(l, f)}" stroke-width="${t}"/><path class="sdk1 ${kl}" d="${cesta(l, f)}" stroke-width="${t * 0.62}"/>`;
/** Kužel světla od pásku přes okraj lemu na vyšší podhled. */
function zare(p, dz, dosah = 420) {
  if (!p.led) return null;
  const [x, y] = p.led;
  if (p.ven) return [[x, y], [x + dosah * 0.55, y - 60], [x + dosah * 0.55, y + 60]];
  const s = p.lem ? (p.lem[1] + 6 - y) / Math.max(4, p.lem[0] + 8 - x) : 0.4, xk = Math.min(dosah, x + (dz - y) / Math.max(0.12, s));
  return [[x, y], [p.hi ?? x, dz - 7], [xk, dz - 7]];
}
/** Obrázek řezu do dlaždice (100 × 62), typ u stěny pozná podle seznamu. */
const USTENY = ['pevne', 'stin', 'garnyz', 'garnyzled', 'ledst', 'lista'];
function obrRez(typ, m = MIRY0, dz) {
  const st = USTENY.includes(typ), q = m[typ], D = dz || (st ? 210 : 190), k = st ? 0.2 : 0.19, ox = st ? 78 : typ === 'sikme' ? 42 : 52, oy = 54, f = ([x, y]) => [ox + x * k, oy - y * k];
  let s = `<path class="r-strop" d="M4 ${f([0, D + (st ? 0 : 60)])[1]}H96"/>`, dal = '';
  const T = 3.4;
  if (!st) {
    const p = profil(typ, q, D), z = zare(p, D, 230);
    if (z) dal = `<path class="r-svit" d="${cesta(z, f)}Z"/>`;
    s += deska([[-250, 0], [p.lo, 0]], f, T) + deska([[p.hi, D], [250, D]], f, T) + p.c.map((l) => deska(l, f, T)).join('');
    if (p.al) s += `<rect class="r-al" x="${f([p.al[0], 0])[0]}" y="${f([0, p.al[3]])[1]}" width="${p.al[2] * k + 1}" height="${p.al[3] * k}"/>`;
    if (p.led) s += `<circle class="r-led" cx="${f(p.led)[0]}" cy="${f(p.led)[1]}" r="1.9"/>`;
    return `<svg class="pic" viewBox="0 0 100 62" aria-hidden="true">${dal}${s}</svg>`;
  }
  s += `<path class="r-zed" d="M${ox} 2h14v58h-14z"/><path class="r-lic" d="M${ox} 2v58"/>`;
  const w = q.w || 0, g = ([x, y]) => f([x - w, y]);
  if (OTEVR[typ]) {
    const p = profil(typ, q, D);
    s += deska([[-300, 0], [-w, 0]], f, T) + p.c.map((l) => deska(l, g, T)).join('');
    if (typ !== 'ledst') s += `<path class="r-kol" d="M${g([w * 0.35, D - 6])}H${g([w * 0.75, 0])[0]}"/><path class="r-latka" d="M${g([w * 0.55, D - 12])}c3 9 -3 14 0 22s-3 14 0 22"/>`;
    if (p.led) { const L = g(p.led); dal = typ === 'ledst' ? `<path class="r-svit" d="M${L}L${f([0, 90])}L${f([0, -30])}Z"/>` : `<path class="r-svit" d="M${L}L${g([w * 0.55, 150])}L${g([w * 0.55, -20])}Z"/>`; s += `<circle class="r-led" cx="${L[0]}" cy="${L[1]}" r="1.9"/>`; }
  } else if (typ === 'stin') s += deska([[-300, 0], [-34, 0]], f, T) + `<path class="r-al2" d="M${f([-34, -6])}V${f([0, 26])[1]}H${ox}"/>`;
  else {
    s += deska([[-300, 0], [0, 0]], f, T) + `<path class="r-al2" d="M${ox} ${oy - 4}h-7M${ox} ${oy - 4}v-6"/>`;
    if (typ === 'lista') s += `<path class="r-lista" d="M${ox} ${oy + 1.500}h-13q1 4 6 4.500t7 6z"/>`;
  }
  return `<svg class="pic" viewBox="0 0 100 62" aria-hidden="true">${dal}${s}</svg>`;
}
/** Velký řez s kótami do panelu a na výkres. V panelu jdou kóty přepsat v polích pod ním. */
function rezDetail(typ, m, dz, o = {}) {
  const st = USTENY.includes(typ), q = m.miry[typ], w = q.w || 0, L = -330, P = st ? 60 : 330, H = st ? dz : dz + 90, tx = o.tx || 15;
  const f = ([x, y]) => [x, -y], g = ([x, y]) => [x - (st ? w : 0), -y];
  const p = profil(typ, q, dz), kota = (a, b, t, vy, x) => {
    const [A, B] = [f(a), f(b)], sv = Math.abs(A[0] - B[0]) < 0.5, d = tx * 0.35;
    const tik = ([u, v]) => `<path class="k-c" d="M${u - d} ${v + d}L${u + d} ${v - d}"/>`;
    const pol = sv ? [A[0] - tx * 0.4, (A[1] + B[1]) / 2] : [(A[0] + B[0]) / 2 + (x || 0), A[1] - tx * 0.35];
    return `<path class="k-c" d="M${A}L${B}"/>${tik(A)}${tik(B)}<text class="k-t" ${sv ? `transform="translate(${pol}) rotate(-90)"` : `x="${pol[0]}" y="${pol[1]}"`} text-anchor="middle" font-size="${tx}">${t}</text>`;
  };
  const prof = (x, y, a = 60, b = 27) => `<rect class="d-cd" x="${x - a / 2}" y="${-y - b}" width="${a}" height="${b}"/><path class="d-zav" d="M${x} ${-y - b}V${-H}"/>`;
  let s = `<path class="d-strop" d="M${L} ${-H}H${P}V${-H - 60}H${L}Z"/><path class="d-lic" d="M${L} ${-H}H${P}"/>`, z = '';
  if (st) s += `<path class="d-zed" d="M0 ${-H}H${P}V120H0Z"/><path class="d-lic" d="M0 ${-H}V120"/>`;
  const kon = st ? -w : 0;
  s += prof(L + 60, TL / 2) + (kon - 45 > L + 130 ? prof(kon - (typ === 'led' || typ === 'plov' ? w + 45 : 45), TL / 2) : '');
  if (!st) s += prof(P - 70, dz + TL / 2) + (p.hi !== null && p.hi < 120 ? prof(p.hi + 45, dz + TL / 2) : '');
  const T = o.t || TL, zr = zare(p, dz, 330);
  if (zr && !st) z = `<path class="r-svit" d="${cesta(zr, f)}Z"/>`;
  s += deska([[L, 0], [kon - (typ === 'stin' ? q.s : 0), 0]], f, T);
  if (!st) s += deska([[p.hi, dz], [P, dz]], f, T);
  if (!st || OTEVR[typ]) s += p.c.map((l) => deska(l, g, T)).join('');
  if (p.al) s += `<rect class="r-al" x="${p.al[0]}" y="${-p.al[3]}" width="${p.al[2]}" height="${p.al[3]}"/>`;
  if (p.konz) s += `<rect class="r-al" x="${-w}" y="${-p.konz[1] - 5}" width="26" height="5"/>`;
  if (p.led) { const [x, y] = g(p.led); if (typ === 'ledst') z = `<path class="r-svit" d="M${x} ${y}L0 -110L0 100Z"/>`; if (typ === 'garnyzled') z = `<path class="r-svit" d="M${x} ${y}L${-w * 0.45} -140L${-w * 0.45} 60Z"/>`; s += `<rect class="r-led" x="${x - 8}" y="${y - 5}" width="16" height="7" rx="2"/>`; }
  if (typ === 'stin') s += `<path class="r-al2" d="M${-q.s} 8V-22H0"/>`;
  if (typ === 'pevne' || typ === 'lista') s += `<path class="r-al2" d="M0 ${-TL / 2}h-30M0 ${-TL / 2}v-28"/>`;
  if (typ === 'lista') s += `<path class="r-lista" d="M0 7H${-q.w}q4 ${q.w * 0.3} ${q.w * 0.45} ${q.w * 0.35}T0 ${7 + q.w}Z"/>`;
  if (typ[0] === 'g') s += `<rect class="r-al" x="${-w * 0.6}" y="${-dz}" width="${w * 0.35}" height="16"/><path class="r-latka" d="M${-w * 0.42} ${-dz + 20}c14 50 -14 80 0 ${(dz + 80) / 2}s-14 80 0 ${(dz + 80) / 2 - 20}"/>`;
  // kóty
  const yd = typ[0] === 'g' ? 98 : 46, k = [];
  if (!st) k.push(kota([P - 20, 0], [P - 20, dz], dz));
  else if (typ !== 'pevne' && typ !== 'stin' && typ !== 'lista') k.push(kota([L + 130, 0], [L + 130, dz], dz));
  if (typ === 'led' || typ === 'plov') k.push(kota([-q.w, -yd], [0, -yd], q.w));
  if (typ === 'led') k.push(kota([44, 0], [44, q.l], q.l), kota([84, q.l], [84, dz], dz - q.l));
  if (typ === 'schod' || typ === 'vlastni') k.push(kota([0, -yd], [q.w, -yd], q.w));
  if (typ === 'oblouk') k.push(kota([0, -yd], [Math.min(q.r, dz), -yd], `R ${Math.min(q.r, dz)}`));
  if (typ === 'sikme') k.push(`<text class="k-t" x="34" y="-12" font-size="${tx}">${q.u}°</text>`);
  if (OTEVR[typ]) k.push(kota([-w, -yd], [0, -yd], w));
  if (typ === 'stin') k.push(kota([-q.s, -yd], [0, -yd], q.s, 0, -26));
  return { s: z + s + k.join(''), box: [L - 10, -H - 62, P - L + 20, H + 62 + (st ? 122 : 74)] };
}
