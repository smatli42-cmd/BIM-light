/* Kresby: půdorys, výkres podhledů, svislý řez, pohled zdola. Vše z modelu a hran, nic není obrázek natvrdo. */
const TON = ['u-a', 'u-b', 'u-c', 'u-d', 'u-e'];
const vm = (v, z = 1) => (z ? '+' : '') + (v / 1000).toFixed(3).replace('.', ',');
const cz = (v, d = 2) => v.toFixed(d).replace('.', ',');
/** Barevný stupeň podle pořadí výšek: nejnižší nejtmavší. */
const stupen = (m, id) => { const l = [...new Set(m.u.map((u) => u.v))].sort((a, b) => b - a); return TON[Math.min(4, l.indexOf(uId(m, id).v))]; };
const OKNA = [[900, 2400], [4300, 2000]], DVERE = [3500, 800]; // od líce stěny; dveře ve východní stěně
function stavba(o) {
  const { w: W, h: H } = MIST, Z = 300, P = 150;
  let s = `<path class="zd" fill-rule="evenodd" d="M${-Z} ${-P}H${W + P}V${H + Z}H${-Z}ZM0 0V${H}H${W}V0Z"/>`;
  for (const [x, w] of OKNA) s += `<rect class="okn" x="${x}" y="${H}" width="${w}" height="${Z}"/><path class="tn" d="M${x} ${H + 110}h${w}M${x} ${H + 170}h${w}"/>`;
  const [y, d] = DVERE;
  s += o.podh ? `<path class="okn" d="M${W} ${y}h${P}v${d}h${-P}z"/><path class="skr" d="M${W} ${y}v${d}M${W + P} ${y}v${d}"/>` : `<rect class="okn" x="${W}" y="${y}" width="${P}" height="${d}"/><path class="tn" d="M${W} ${y}h${-d}A${d} ${d} 0 0 0 ${W} ${y + d}"/>`;
  return s;
}
const nabytek = () => `<g class="nab"><path d="M0 0h3600v600H0zM600 0v600M1200 0v600M1800 0v600M2400 0v600M3000 0v600"/><rect x="1000" y="2250" width="1800" height="900" rx="30"/>${[1150, 1700, 2250].map((x) => `<rect x="${x}" y="1880" width="420" height="330" rx="60"/><rect x="${x}" y="3190" width="420" height="330" rx="60"/>`).join('')}<path d="M4300 3950h2100v-850h-2100zM4300 3750h2100M4500 3100v650M6200 3100v650"/><rect x="4900" y="1900" width="1000" height="600" rx="40"/><rect x="4300" y="0" width="2200" height="400"/></g>`;
/** Značky v podhledu. */
function znak(k, x, y, kl = '') {
  const g = { bod: '<circle r="75"/><path d="M-53 -53L53 53M-53 53L53 -53"/>', zav: '<circle r="150"/><circle r="28" class="pln"/>', vyu: '<rect x="-600" y="-50" width="1200" height="100"/><path d="M-600 -17H600M-600 17H600"/>', rev: '<rect x="-200" y="-200" width="400" height="400"/><path d="M-200 -200L200 200M-200 200L200 -200"/>', hla: '<circle r="100"/>', lin: '<rect x="-750" y="-30" width="1500" height="60"/>' }[k];
  return `<g class="zn zn-${k} ${kl}" transform="translate(${x} ${y})">${g}${k === 'hla' ? '<text text-anchor="middle" y="38" font-size="105">H</text>' : ''}</g>`;
}
/** Výšková značka úrovně: rámeček se skladbou a světlou výškou. */
function vyskZn(x, y, v, t, kl = '', pod = '') {
  const s = vm(v), w0 = s.length * t * 0.58 + t * 0.8, wp = pod ? pod.length * t * 0.62 + t * 0.7 : 0, w = w0 + wp, h = t * 1.5, x1 = x - w / 2 + wp;
  return `<g class="vz ${kl}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/><text x="${x1 + w0 / 2}" y="${y + t * 0.35}" font-size="${t}" text-anchor="middle">${s}</text>${pod ? `<path class="k-c" d="M${x1} ${y - h / 2}v${h}"/><text class="vz2" x="${x1 - wp / 2}" y="${y + t * 0.35}" font-size="${t}" text-anchor="middle">${pod}</text>` : ''}</g>`;
}
/** Místo pro značku: střed největší buňky úrovně, kterou nezakrývá ostrůvek. */
function misto(m, k, id) {
  const u = uId(m, id), b = k.bunky.filter((q) => q.o === id);
  if (!b.length) return null;
  if (u.k === 'pas') { const q = b.filter((c) => c.x > MIST.w / 2 && c.w > c.h).sort((c, d) => d.w * d.h - c.w * c.h)[0] || b.sort((c, d) => d.w * d.h - c.w * c.h)[0]; return [q.x + q.w / 2, q.y + q.h / 2]; }
  if (u.k !== 'zaklad') return [u.x + u.w / 2, u.y + u.h * (u.k === 'ostruvek' ? 0.22 : 0.88)];
  const q = b.sort((c, d) => d.w * d.h - c.w * c.h)[0];
  return [q.x + q.w * 0.5, q.y + q.h * 0.28];
}
const TYPK = { celo: 'hr', led: 'hr hr-led', plov: 'hr', ledhr: 'hr hr-led', sikme: 'hr', oblouk: 'hr', schod: 'hr', vlastni: 'hr', garnyz: 'hr', garnyzled: 'hr hr-led', ledst: 'hr hr-led' };
/** Druhá čára hrany: rub kaslíku, konec šikmého čela, střed schodu. Kreslí se odsunutá od viditelné hrany. */
function druha(h, m) {
  const q = m.miry[h.typ], n = h.n, L = { led: -q.w, plov: -q.w, sikme: h.typ === 'sikme' ? h.dz / Math.tan((q.u * Math.PI) / 180) : 0, oblouk: h.typ === 'oblouk' ? Math.min(q.r, h.dz) : 0, schod: q.w, vlastni: q.w }[h.typ];
  if (!L) return '';
  return `<path class="hr2 ${L < 0 ? 'skr' : ''}" d="M${h.a[0] + n[0] * L} ${h.a[1] + n[1] * L}L${h.b[0] + n[0] * L} ${h.b[1] + n[1] * L}"/>`;
}
const ledCara = (h, m) => { const p = profil(h.typ, m.miry[h.typ], h.dz); if (!p.led) return ''; const o = Math.max(45, Math.abs(p.led[0])) * (p.ven ? 1 : -1), n = h.n; return `<path class="led" d="M${h.a[0] + n[0] * o} ${h.a[1] + n[1] * o}L${h.b[0] + n[0] * o} ${h.b[1] + n[1] * o}"/>`; };
/** Půdorys (podh = false) nebo výkres podhledů (podh = true). t = výška písma v mm modelu. */
function pudorys(m, k, o = {}) {
  const t = o.t || 150, vb = o.vyb || {}; let s = '';
  if (o.podh && m.je) {
    s += k.bunky.map((b) => `<rect class="ur ${b.o[0] === 'w' ? 'u-w' : stupen(m, b.o)}${vb.k === 'uroven' && vb.id === b.o ? ' on' : ''}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" data-u="${b.o}"/>`).join('');
    if (o.klik) s += k.bunky.filter((b) => vb.k === 'uroven' && vb.id === b.o).length ? obrysU(k, vb.id) : '';
    s += (o.list ? srafy(m, k) : '') + rastry(m, k) + zaclony(m);
  } else s += `<rect class="ur u-0${o.najet ? ' najet' : ''}" x="0" y="0" width="${MIST.w}" height="${MIST.h}" data-mist="1"/>`;
  if (!o.podh || o.nab) s += nabytek();
  if (m.je) {
    if (o.podh) s += k.hrany.map((h) => druha(h, m) + `<path class="${TYPK[h.typ]}" d="M${h.a}L${h.b}"/>`).join('') + k.hrany.map((h) => ledCara(h, m)).join('');
    else s += `<g class="prum">${k.hrany.map((h) => `<path class="skr" d="M${h.a}L${h.b}"/>`).join('')}</g>`;
    if (o.podh && !o.bezZn) s += m.sv.map((z, i) => znak(z.k, z.x, z.y, vb.k === 'zn' && vb.id === i ? 'on' : '')).join('');
    if (o.klik) {
      s += k.hrany.map((h) => { const on = (vb.k === 'hrana' && (vb.id === h.par || vb.id === h.id)) || (vb.k === 'stena' && h.hi === 'w' + vb.id); return `<path class="hit${on ? ' on' : ''}" d="M${h.a}L${h.b}" data-h="${h.id}"/>`; }).join('');
      s += k.steny.map((q) => { const n = { t: [0, 40], b: [0, -40], l: [40, 0], r: [-40, 0] }[q.s]; return `<path class="hit st${vb.k === 'stena' && vb.id === q.s && q.o[0] !== 'w' ? ' on' : ''}" d="M${q.a[0] + n[0]} ${q.a[1] + n[1]}L${q.b[0] + n[0]} ${q.b[1] + n[1]}" data-s="${q.s}"/>`; }).join('');
      s += m.sv.map((z, i) => `<rect class="hitz" x="${z.x - (z.k === 'vyu' ? 600 : 170)}" y="${z.y - 170}" width="${z.k === 'vyu' ? 1200 : 340}" height="340" data-z="${i}"/>`).join('');
    }
  }
  s += stavba(o);
  if (m.je) for (const u of m.u) { const p = misto(m, k, u.id); if (p) s += o.podh ? vyskZn(p[0], p[1], u.v, t, vb.k === 'uroven' && vb.id === u.id ? 'on' : '', o.sklad ? sklU(m, u) : '') : ''; }
  if (!o.podh) { const t2 = t; s += `<g class="raz"><text x="5400" y="1180" font-size="${t2 * 1.1}" text-anchor="middle">${MIST.cislo} ${MIST.nazev}</text><text x="5400" y="${1180 + t2 * 1.5}" font-size="${t2}" text-anchor="middle">36,00 m²  sv. v. ${o.sv || '2 800'}</text></g>`; }
  return s;
}
/** Obrys vybrané úrovně: jen vnější hrany buněk. */
function obrysU(k, id) {
  const c = k.bunky.filter((b) => b.o === id), jeTu = (x, y) => c.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h); let d = '';
  for (const b of c) { const mx = b.x + b.w / 2, my = b.y + b.h / 2; if (!jeTu(mx, b.y - 1)) d += `M${b.x} ${b.y}h${b.w}`; if (!jeTu(mx, b.y + b.h + 1)) d += `M${b.x} ${b.y + b.h}h${b.w}`; if (!jeTu(b.x - 1, my)) d += `M${b.x} ${b.y}v${b.h}`; if (!jeTu(b.x + b.w + 1, my)) d += `M${b.x + b.w} ${b.y}v${b.h}`; }
  return `<path class="obr" d="${d}"/>`;
}
/** Průběh podhledu podél čáry řezu: osa 'x' (y = kde) nebo 'y' (x = kde). */
function prubeh(m, k, osa, kde) {
  const l = k.bunky.filter((b) => (osa === 'x' ? kde > b.y && kde < b.y + b.h : kde > b.x && kde < b.x + b.w)).map((b) => (osa === 'x' ? { o: b.o, a: b.x, b: b.x + b.w } : { o: b.o, a: b.y, b: b.y + b.h })).sort((p, q) => p.a - q.a), r = [];
  for (const q of l) { const z = r.at(-1); if (z && z.o === q.o) z.b = q.b; else r.push(q); }
  return r;
}
const hranaV = (k, p, q) => k.hrany.find((h) => h.par === [p, q].sort().join('|'));
/** Svislý řez místností; v = výška, y dolů. */
function rezMist(m, k, osa, kde, o = {}) {
  const L = osa === 'x' ? MIST.w : MIST.h, t = o.t || 150, f = ([x, y]) => [x, -y], TT = 26, Pr = osa === 'x' ? 150 : 300, Lv = osa === 'x' ? 300 : 150;
  let s = `<rect class="ur u-0" x="0" y="${-STROP}" width="${L}" height="${STROP}"/>`, dal = '', zav = '', kt = '';
  // za řezem
  if (osa === 'y') s += `<g class="nab"><path d="M0 0h600v-880H0zM0 -1450h350v-900H0zM2250 0v-740h900V0M2250 -740h900"/></g>`; else s += `<g class="nab"><path d="M1000 0v-740h1800V0M4300 0v-820h2100V0M4300 -420h2100"/></g>`;
  if (m.je) {
    const r = prubeh(m, k, osa, kde), ho = r.map((q) => [q.a, q.b]), kus = [];
    for (let i = 1; i < r.length; i++) {
      const [p, q] = [r[i - 1], r[i]], z = [vyska(m, p.o), vyska(m, q.o)];
      if (z[0] === z[1]) continue;
      const h = hranaV(k, p.o, q.o), zr = z[0] < z[1] ? 1 : -1, zl = Math.min(...z), dz = Math.abs(z[0] - z[1]), pr = profil(h.typ, m.miry[h.typ], dz), x0 = q.a, g = ([x, y]) => [x0 + zr * x, -(zl + y)];
      kus.push(pr.c.map((l) => deska(l, g, TT)).join('') + (pr.led ? `<circle class="r-led" cx="${g(pr.led)[0]}" cy="${g(pr.led)[1]}" r="24"/>` : ''));
      const zz = zare(pr, dz, 480); if (zz && !pr.ven) dal += `<path class="r-svit" d="${cesta(zz, g)}Z"/>`;
      if (pr.hi !== null) { if (zr > 0) ho[i][0] = x0 + pr.hi; else ho[i - 1][1] = x0 - pr.hi; }
    }
    r.forEach((q, i) => {
      if (q.o[0] === 'w') { if (q.o !== 'w0' && m.w[q.o[1]] !== 'ledst') { const x = (q.a + q.b) / 2; s += `<path class="r-latka" d="M${x} ${-STROP + 40}c30 300 -30 500 0 900s-30 700 0 1000 0 700 0 ${STROP - 2040 - 60 - 600}"/><rect class="r-al" x="${x - 40}" y="${-STROP}" width="80" height="34"/>`; } return; }
      const z = vyska(m, q.o), [a, b] = ho[i];
      kus.push(deska([[a, z], [b, z]], f, TT));
      const n = Math.max(1, Math.round((b - a) / 900));
      for (let j = 0; j < n; j++) { const x = a + ((j + 0.5) * (b - a)) / n; zav += `<path class="d-zav" d="M${x} ${-z - 40}V${-STROP}"/><rect class="d-cd" x="${x - 40}" y="${-z - 60}" width="80" height="40"/>`; }
      if (b - a > 380) kt += vyskZn((a + b) / 2, -z + t * 1.35, z, t);
    });
    s += dal + zav + kus.join('');
  } else kt = vyskZn(L / 2, -STROP + t * 1.4, STROP, t);
  s += `<path class="zd" d="M${-Lv} ${-STROP - 250}H${L + Pr}V${-STROP}H${-Lv}Z"/><path class="zd" d="M${-Lv} ${-STROP}H0V0H${-Lv}ZM${-Lv} 0H${L + Pr}V150H${-Lv}Z"/>`;
  if (osa === 'y') s += `<path class="zd" d="M${L} ${-STROP}h${Pr}v350h${-Pr}z"/><path class="okn" d="M${L} -2450h${Pr}V0h${-Pr}z"/><path class="tn" d="M${L + 110} -2450V0M${L + 170} -2450V0"/>`; else s += `<path class="zd" d="M${L} ${-STROP}h${Pr}V0h${-Pr}z"/>`;
  return s + kt;
}
/** Pohled zdola do místnosti (rovnoběžné promítání). */
function pohled3d(m, k) {
  const fi = -0.62, p = 0.62, F = [Math.sin(fi) * -1, Math.cos(fi)], R = [F[1], -F[0]], sp = Math.sin(p), cp = Math.cos(p), S = 0.1;
  const Q = (x, y, z) => { const e = x - MIST.w / 2, n = -(y - MIST.h / 2), d = e * F[0] + n * F[1]; return [(e * R[0] + n * R[1]) * S, (d * sp - (z - 2600) * cp) * S]; };
  const poly = (l, kl) => `<path class="${kl}" d="M${l.map((q) => Q(...q).map((v) => v.toFixed(1)).join(' ')).join('L')}Z"/>`;
  const { w: W, h: H } = MIST, DOL = 900; let s = '';
  // stěny, které jsou z pohledu za místností
  const st = [[[0, 0], [W, 0], [0, -1]], [[W, 0], [W, H], [1, 0]], [[W, H], [0, H], [0, 1]], [[0, H], [0, 0], [-1, 0]]].filter(([, , n]) => n[0] * F[0] - n[1] * F[1] > 0);
  for (const [a, b, n] of st) {
    s += poly([[...a, DOL], [...b, DOL], [...b, STROP], [...a, STROP]], n[1] ? 't-z1' : 't-z2');
    if (n[1] === 1) for (const [x, w] of OKNA) s += poly([[x, H, DOL], [x + w, H, DOL], [x + w, H, 2350], [x, H, 2350]], 't-ok');
    if (n[0] === 1) s += poly([[W, DVERE[0], DOL], [W, DVERE[0] + DVERE[1], DOL], [W, DVERE[0] + DVERE[1], 2020], [W, DVERE[0], 2020]], 't-dv');
    if (n[1] === -1) s += poly([[0, 0, DOL], [3600, 0, DOL], [3600, 0, 2350], [0, 0, 2350]], 't-dv');
  }
  if (!m.je) return s + poly([[0, 0, STROP], [W, 0, STROP], [W, H, STROP], [0, H, STROP]], 't-u u-w');
  const hl = [...new Set(k.bunky.map((b) => vyska(m, b.o)))].sort((a, b) => b - a);
  for (const z of hl) {
    for (const h of k.hrany.filter((q) => vyska(m, q.lo) === z)) {
      const pr = profil(h.typ, m.miry[h.typ], h.dz), n = h.n, vid = n[0] * F[0] - n[1] * F[1] < 0, zh = z + h.dz, od = (q, e) => [q[0] + n[0] * e, q[1] + n[1] * e];
      if (pr.led && h.hi[0] !== 'w') for (const e of [420, 300, 190, 90]) s += poly([[...od(h.a, 0), zh], [...od(h.b, 0), zh], [...od(h.b, e), zh], [...od(h.a, e), zh]], 't-sv');
      if (!vid) continue;
      if (h.typ === 'led' || h.typ === 'plov') { const q = m.miry[h.typ]; s += poly([[...od(h.a, -q.w), z], [...od(h.b, -q.w), z], [...od(h.b, -q.w), zh], [...od(h.a, -q.w), zh]], h.typ === 'led' ? 't-cs' : 't-ct') + poly([[...h.a, z], [...h.b, z], [...h.b, z + (q.l || 26)], [...h.a, z + (q.l || 26)]], 't-c'); }
      else if (h.typ === 'sikme' || h.typ === 'oblouk' || h.typ === 'schod' || h.typ === 'vlastni') s += pr.c[0].slice(1).map((b, i) => { const a = pr.c[0][i]; return poly([[...od(h.a, a[0]), z + a[1]], [...od(h.b, a[0]), z + a[1]], [...od(h.b, b[0]), z + b[1]], [...od(h.a, b[0]), z + b[1]]], 't-c'); }).join('');
      else s += poly([[...h.a, z], [...h.b, z], [...h.b, zh], [...h.a, zh]], n[0] ? 't-c' : 't-c2');
    }
    for (const b of k.bunky.filter((q) => vyska(m, q.o) === z)) s += poly([[b.x, b.y, z], [b.x + b.w, b.y, z], [b.x + b.w, b.y + b.h, z], [b.x, b.y + b.h, z]], `t-u ${b.o[0] === 'w' ? 'u-w' : ''}`);
    for (const h of k.hrany.filter((q) => vyska(m, q.lo) === z)) s += `<path class="t-h" d="M${Q(...h.a, z)}L${Q(...h.b, z)}"/>`;
    for (const q of m.sv.filter((c) => { const b = k.bunky.find((e) => c.x >= e.x && c.x <= e.x + e.w && c.y >= e.y && c.y <= e.y + e.h); return b && vyska(m, b.o) === z; })) {
      const kr = (r, zz) => Array.from({ length: 16 }, (_, i) => [q.x + r * Math.cos((i * Math.PI) / 8), q.y + r * Math.sin((i * Math.PI) / 8), zz]);
      if (q.k === 'bod') s += poly(kr(75, z), 't-bod'); else if (q.k === 'hla') s += poly(kr(90, z), 't-zar');
      else if (q.k === 'zav') s += `<path class="t-h" d="M${Q(q.x, q.y, z)}L${Q(q.x, q.y, 1750)}"/>` + poly(kr(150, 1600), 't-bod');
      else { const [a, c] = q.k === 'vyu' ? [600, 45] : q.k === 'lin' ? [750, 30] : [200, 200]; s += poly([[q.x - a, q.y - c, z], [q.x + a, q.y - c, z], [q.x + a, q.y + c, z], [q.x - a, q.y + c, z]], q.k === 'lin' ? 't-bod' : 't-zar'); }
    }
  }
  return s;
}
/** Skladby (typy podhledu). min = nejmenší výška roštu s deskou, r = rastr kazet, sr = šrafa na výkrese. */
const SKL = {
  PO1: { n: 'SDK hladký', p: '12,5 mm', d: 'SDK deska 12,5 mm, CD profily po 500 mm, přímé závěsy', sr: 'tecky', kg: 14 },
  PO2: { n: 'SDK do vlhka', p: 'H2 12,5 mm', d: 'SDK deska H2 12,5 mm, CD profily po 500 mm, přímé závěsy', sr: 'carky', kg: 14 },
  PO3: { n: 'SDK dvojitý', p: '2 × 12,5 mm', d: 'SDK desky 2 × 12,5 mm, CD profily po 500 mm, noniové závěsy', sr: 'tecky2', kg: 24 },
  PO4: { n: 'SDK požární', p: 'DF 15 mm', d: 'SDK deska DF 15 mm, CD profily, odolnost podle listu výrobce', sr: 'kriz', kg: 16 },
  PO5: { n: 'Kazety', p: '600 × 600', d: 'Minerální kazety 600 × 600 mm, viditelný rošt T24', sr: '', r: 600, kg: 5 },
  PO6: { n: 'Akustický děrovaný', p: 'SDK 12,5 mm', d: 'Děrovaná SDK deska 12,5 mm, CD profily po 320 mm, akustická textilie', sr: 'dirky', kg: 14 },
  PO7: { n: 'Dřevěné lamely', p: '90 + 20 mm', d: 'Lamely dub 90 mm, mezera 20 mm, černá textilie, CD rošt', sr: 'lamely', kg: 9 },
};
const sklU = (m, u) => u.sk || m.typ;
function obrSkl(id) {
  const x = [], T = id === 'PO3' ? 2 : 1;
  x.push('<path class="d-zav" d="M24 3V24M74 3V24"/><path class="r-strop" d="M4 4H96"/>');
  if (id === 'PO5') x.push('<path class="r-al2" d="M24 24v13M18 37h12M74 24v13M68 37h12"/>'); else x.push('<rect class="d-cd" x="15" y="24" width="18" height="8"/><rect class="d-cd" x="65" y="24" width="18" height="8"/>');
  for (let i = 0; i < T; i++) x.push(id === 'PO7' ? [6, 24, 42, 60, 78].map((q) => `<rect class="r-lista" x="${q}" y="34" width="14" height="5"/>`).join('') : id === 'PO5' ? '<rect class="r-lista" x="4" y="33" width="19" height="4"/><rect class="r-lista" x="25" y="33" width="48" height="4"/><rect class="r-lista" x="75" y="33" width="21" height="4"/>' : `<path class="sdk0" d="M4 ${35 + i * 4.500}H96" stroke-width="4"/><path class="sdk1" d="M4 ${35 + i * 4.500}H96" stroke-width="2.4"/>`);
  const y = id === 'PO3' ? 43 : 40;
  x.push(`<path class="u-a" d="M4 ${y}H96L84 60H16Z"/><path class="tn" d="M4 ${y}L16 60H84L96 ${y}"/>`);
  if (id === 'PO5') x.push('<path class="tn" d="M33 40L38 60M67 40L62 60M9 49H91"/>');
  if (id === 'PO7') x.push('<path class="tn" d="M22 40L29 60M40 40L43 60M58 40L57 60M76 40L71 60"/>');
  if (id === 'PO6') x.push([45, 50, 55].map((q, j) => [0, 1, 2, 3, 4, 5].map((i) => `<circle class="teck" cx="${24 + i * 10.500 + (j % 2) * 4}" cy="${q}" r="1.1"/>`).join('')).join(''));
  if (id === 'PO2') x.push('<path class="r-latka" d="M50 44c-4 5-5 7-5 9a5 5 0 0 0 10 0c0-2-1-4-5-9z"/>');
  if (id === 'PO4') x.push('<path class="led" style="stroke-dasharray:none" d="M50 44c6 5 6 8 6 10a6 6 0 0 1-12 0c0-2 2-3 3-5 1 2 2 2 3-5z"/>');
  return `<svg class="pic" viewBox="0 0 100 62" aria-hidden="true">${x.join('')}</svg>`;
}
/** Rastr kazet a lamel v buňkách úrovně, od středu nebo od rohu. */
function rastry(m, k) {
  let d = '';
  for (const u of m.u) {
    const s = SKL[sklU(m, u)], kr = s.r || (s.sr === 'lamely' ? 110 : 0);
    if (!kr) continue;
    const c = k.bunky.filter((b) => b.o === u.id); if (!c.length) continue;
    const x0 = Math.min(...c.map((b) => b.x)), x1 = Math.max(...c.map((b) => b.x + b.w)), y0 = Math.min(...c.map((b) => b.y)), y1 = Math.max(...c.map((b) => b.y + b.h));
    const poc = (a, b) => (u.roh ? a : (a + b) / 2 + (((b - a) / 2) % kr > 1 && ((b - a) / 2) % kr < kr / 2 ? kr / 2 : 0));
    const [px, py] = [poc(x0, x1), poc(y0, y1)];
    for (const b of c) {
      if (s.r) for (let x = px + Math.ceil((b.x - px) / kr) * kr; x < b.x + b.w; x += kr) if (x > b.x) d += `M${x} ${b.y}v${b.h}`;
      for (let y = py + Math.ceil((b.y - py) / kr) * kr; y < b.y + b.h; y += kr) if (y > b.y) d += `M${b.x} ${y}h${b.w}`;
    }
  }
  return d ? `<path class="rastr" d="${d}"/>` : '';
}
/** Kolejnice a závěs v záclonovém kaslíku. */
function zaclony(m) {
  let s = '';
  for (const q of 'trbl') {
    if (m.w[q][0] !== 'g') continue;
    const w = m.miry[m.w[q]].w, L = q === 't' || q === 'b' ? MIST.w : MIST.h, sv = q === 'l' || q === 'r';
    let v = `M150 ${w * 0.5}`; for (let i = 0; i < 9; i++) v += `q40 ${i % 2 ? 70 : -70} 80 0`;
    let z = `M${L - 150} ${w * 0.5}`; for (let i = 0; i < 9; i++) z += `q-40 ${i % 2 ? 70 : -70} -80 0`;
    const T = { t: '', b: `translate(0 ${MIST.h - w})`, l: 'matrix(0 1 1 0 0 0)', r: `matrix(0 1 1 0 ${MIST.w - w} 0)` }[q];
    s += `<g transform="${T}" data-sv="${sv}"><path class="kolej" d="M100 ${w * 0.5}H${L - 100}"/><path class="zacl" d="${v}${z}"/></g>`;
  }
  return s;
}
const VZORY = (z = 1) => `<defs>${[['tecky', 220, '<circle class="teck" cx="60" cy="60" r="9"/><circle class="teck" cx="170" cy="170" r="9"/>'], ['tecky2', 130, '<circle class="teck" cx="35" cy="35" r="9"/><circle class="teck" cx="100" cy="100" r="9"/>'], ['carky', 260, '<path class="tn" d="M30 60h80M160 190h80"/>'], ['kriz', 260, '<path class="tn" d="M40 60h60M70 30v60M170 190h60M200 160v60"/>'], ['dirky', 160, '<circle class="tn" cx="80" cy="80" r="22"/>']].map(([n, p, o]) => `<pattern id="v-${n}" width="${p * z}" height="${p * z}" patternUnits="userSpaceOnUse"><g transform="scale(${z})">${o}</g></pattern>`).join('')}</defs>`;
const srafy = (m, k) => k.bunky.filter((b) => b.o[0] !== 'w' && SKL[sklU(m, uId(m, b.o))].sr && SKL[sklU(m, uId(m, b.o))].sr !== 'lamely').map((b) => `<rect class="srafa" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="url(#v-${SKL[sklU(m, uId(m, b.o))].sr})"/>`).join('');
/** Řetězec kót: osa x nebo y, body v mm, posun čáry. */
function retez(osa, body, kde, t) {
  const f = (v) => (osa === 'x' ? [v, kde] : [kde, v]), d = t * 0.32; let s = `<path class="k-c" d="M${f(body[0])}L${f(body.at(-1))}"/>`;
  for (const v of body) { const [x, y] = f(v); s += `<path class="k-c" d="M${x - d} ${y + d}L${x + d} ${y - d}M${osa === 'x' ? `${x} ${y - t * 0.7}V${y + t * 0.7}` : `${x - t * 0.7} ${y}H${x + t * 0.7}`}"/>`; }
  for (let i = 1; i < body.length; i++) { const s0 = (body[i] + body[i - 1]) / 2, r = body[i] - body[i - 1]; if (r < 60) continue; const [x, y] = f(s0), uz = r < t * 1.7; s += osa === 'x' ? `<text x="${x}" y="${y - t * 0.4 - (uz ? t * 0.95 : 0)}" font-size="${t}" text-anchor="middle">${Math.round(r)}</text>` : `<text transform="translate(${x - t * 0.4 - (uz ? t * 0.95 : 0)} ${y}) rotate(-90)" font-size="${t}" text-anchor="middle">${Math.round(r)}</text>`; }
  return s;
}
const NAZH = { celo: 'Rovné čelo', led: 'LED kaslík', plov: 'Plovoucí hrana', ledhr: 'LED v hraně', sikme: 'Šikmé čelo', oblouk: 'Oblé čelo', schod: 'Dva schody', vlastni: 'Vlastní profil', pevne: 'Napojení na stěnu', stin: 'Stínová spára', garnyz: 'Záclonový kaslík', garnyzled: 'Záclony a LED', ledst: 'LED u stěny', lista: 'Štuková lišta' };
const NAZS = { bod: 'Bodovka', zav: 'Závěsné svítidlo', lin: 'Liniové svítidlo', vyu: 'Štěrbinová výustka', rev: 'Revizní dvířka 400 × 400', hla: 'Hlásič kouře' };
const radekVykazu = (m, v) => [
  ...v.ur.filter(([, a]) => a > 0).map(([u, a]) => [`${sklU(m, u)}`, `${SKL[sklU(m, u)].n}, ${u.n.toLowerCase()}`, vm(u.v), `${cz(a)} m²`]),
  ...Object.entries(v.kasl).map(([t, r]) => [t[0] === 'g' ? 'KZ' : t.startsWith('led') ? 'KL' : 'Č', `${NAZH[t]}, výška ${[...r.dz].sort((a, b) => a - b).join(' / ')}`, `${cz(r.a)} m²`, `${cz(r.d)} m`]),
];
/** Výkresový list A3, vše v mm papíru. */
function list(m, k) {
  const v = vymery(m, k), A = 1 / 50, B = 1 / 10, tx = (x, y, t, s = 2.5, kl = '', o = '') => `<text class="${kl}" x="${x}" y="${y}" font-size="${s}" ${o}>${t}</text>`;
  const osaX = k.hrany.length ? prubeh(m, k, 'x', 2700) : [{ a: 0, b: MIST.w }], osaY = k.hrany.length ? prubeh(m, k, 'y', 1900) : [{ a: 0, b: MIST.h }];
  const bodyX = [...new Set([0, ...osaX.flatMap((q) => [q.a, q.b]), MIST.w])].sort((a, b) => a - b), bodyY = [...new Set([0, ...osaY.flatMap((q) => [q.a, q.b]), MIST.h])].sort((a, b) => a - b);
  let s = VZORY() + '<rect class="list" x="0" y="0" width="420" height="297"/><rect class="ram" x="10" y="10" width="400" height="277"/>';
  const nad = (x, y, c, n, me) => `<circle class="ram" cx="${x}" cy="${y - 1.500}" r="4.5"/>${tx(x, y, c, 3.5, 'tlus', 'text-anchor="middle"')}${tx(x + 8, y - 0.8, n, 4.5, 'tlus')}${tx(x + 8, y + 3.4, me, 2.6, 'slab')}`;
  s += nad(24, 26, '1', 'Půdorys podhledů 1.NP', '1 : 50, zrcadlený pohled na strop, orientace jako půdorys');
  const znRez = (x, y) => `<path class="znr" d="M${x} ${y}v-260M${x} ${y - 260}h180"/><path class="teck" d="M${x + 300} ${y - 260}l-130 -55v110z"/>`;
  s += `<g transform="translate(42 54) scale(${A})">${pudorys(m, k, { podh: 1, t: 125, sklad: 1, list: 1 })}${retez('x', bodyX, -420, 118)}${retez('x', [0, MIST.w], -720, 118)}${retez('y', bodyY, -560, 118)}${retez('y', [0, MIST.h], -860, 118)}
    <path class="znr" d="M1900 -130v260M1900 4850v640"/><path class="znr" d="M1900 -130h-150M1900 5490h-150"/><text class="tlus" x="1660" y="-200" font-size="190">A</text><text class="tlus" x="1660" y="5470" font-size="190">A</text>
    ${m.w.b[0] === 'g' ? `<circle class="znr" cx="6100" cy="4850" r="260"/><path class="znr" d="M6284 5034L6700 5480h330"/><text class="tlus" x="6740" y="5440" font-size="180">D2</text>` : ''}${m.e['u1|u2'] ? `<circle class="znr" cx="6700" cy="1500" r="230"/><path class="znr" d="M6863 1337L7560 640h330"/><text class="tlus" x="7600" y="600" font-size="180">D1</text>` : ''}</g>`;
  s += nad(24, 183, '2', 'Řez A–A', '1 : 50') + `<g transform="translate(62 266) scale(${A})">${rezMist(m, k, 'y', 1900, { t: 120 })}${retez('y', [-STROP, -Math.max(...m.u.map((u) => u.v), 0) || -1, 0], -560, 118)}</g>`;
  const det = (x, y, c, typ, n, dz) => { const r = rezDetail(typ, m, dz, { tx: 24 }); return nad(x, y, c, n, '1 : 10') + `<g transform="translate(${x - 4 - r.box[0] * B} ${y + 9 - r.box[1] * B}) scale(${B})">${r.s}</g>`; };
  const hl = k.hrany.find((h) => h.par === 'u1|u2'), hz = k.hrany.find((h) => h.hi === 'wb');
  if (hl) s += det(226, 26, 'D1', hl.typ, `${NAZH[hl.typ]}`, hl.dz);
  if (hz) s += det(316, 26, 'D2', hz.typ, `${NAZH[hz.typ]}`, hz.dz);
  // legenda
  let y = 98; const X = 224; s += tx(X, y, 'Legenda', 4, 'tlus'); y += 7;
  for (const t of [...new Set(m.u.map((u) => sklU(m, u)))]) { s += `<rect class="ram" x="${X}" y="${y - 4}" width="11" height="6" ${SKL[t].sr && SKL[t].sr !== 'lamely' ? '' : ''}/><g transform="translate(${X} ${y - 4}) scale(${A})"><rect class="srafa" width="550" height="300" fill="url(#v-${SKL[t].sr || 'tecky'})"/></g>${tx(X + 14, y, t, 2.8, 'tlus')}${tx(X + 24, y, SKL[t].d, 2.6)}`; y += 7.5; }
  const pol = [['<rect class="vzr" x="-5.5" y="-2" width="11" height="4" fill="none" stroke="currentColor" stroke-width="0.8"/>' + tx(0, 0.8, '+2,650', 2.2, '', 'text-anchor="middle"'), 'skladba a spodní líc od čisté podlahy'], ['<path class="hr" d="M-5.500 0h11"/>', 'změna výšky, viditelná hrana'], ['<path class="led" d="M-5.500 0h11"/><path class="hr2 skr" d="M-5.500 1.500h11"/>', 'LED pásek v kaslíku a zadní čelo kaslíku'], ['<path class="kolej" d="M-5.500 0h11"/><path class="zacl" d="M-5 0q1 -2 2 0q1 2 2 0q1 -2 2 0"/>', 'záclonová kolejnice'], ...[...new Set(m.sv.map((q) => q.k))].map((q) => [`<g transform="scale(${q === 'vyu' || q === 'lin' ? 0.009 : A * 0.8})">${znak(q, 0, 0)}</g>`, NAZS[q]])];
  pol.forEach(([o, n], i) => { const sl = i % 2, yy = y + Math.floor(i / 2) * 7.8; s += `<g transform="translate(${X + 5.500 + sl * 92} ${yy - 1})">${o}</g>${tx(X + 14 + sl * 92, yy, n, 2.6)}`; });
  y += Math.ceil(pol.length / 2) * 7.8 + 6;
  s += tx(X, y, 'Výpis podhledů', 4, 'tlus'); y += 6;
  const sl = [X, X + 14, X + 128, X + 178]; s += ['Ozn.', 'Popis', 'Výška / plocha', 'Množství'].map((n, i) => tx(sl[i], y, n, 2.4, 'slab', i > 1 ? 'text-anchor="end"' : '')).join('') + `<path class="k-c" d="M${X} ${y + 1.600}H${X + 178}"/>`; y += 5.8;
  const rr = radekVykazu(m, v); if (v.led) rr.push(['LED', 'LED pásek v profilu', '', `${cz(v.led)} m`]);
  for (const [q, n] of Object.entries(v.kus).filter(([q]) => q === 'rev')) rr.push(['RD', NAZS[q], '', `${n} ks`]);
  for (const r of rr) { s += r.map((n, i) => tx(sl[i], y, n, 2.7, i === 0 ? 'tlus' : '', i > 1 ? 'text-anchor="end"' : '')).join(''); y += 5.2; }
  s += `<path class="k-c" d="M${X} ${y - 3.200}H${X + 178}"/>` + tx(sl[1], y + 1, 'Podhled celkem', 2.7, 'tlus') + tx(sl[3], y + 1, `${cz(v.plocha)} m²`, 2.7, 'tlus', 'text-anchor="end"');
  // razítko
  s += '<path class="ram" d="M290 247H410M290 247V287M290 261H410M290 274H410M350 261V287"/>' + tx(293, 252, 'Vymyšlený projekt pro maketu', 2.6, 'slab') + tx(293, 258, 'Obývací pokoj s kuchyní', 3.6, 'tlus') + tx(293, 266, 'Název výkresu', 2.2, 'slab') + tx(293, 271.500, 'Podhledy 1.NP', 3.4, 'tlus') + tx(353, 266, 'Číslo výkresu', 2.2, 'slab') + tx(353, 271.500, 'D.1.1-12', 3.4, 'tlus') + tx(293, 279, 'Měřítko', 2.2, 'slab') + tx(293, 284.200, '1 : 50, 1 : 10', 3, 'tlus') + tx(353, 279, 'Stupeň', 2.2, 'slab') + tx(353, 284.200, 'DPS', 3, 'tlus');
  s += tx(18, 283, 'Výšky podhledů jsou od čisté podlahy místnosti. Polohu svítidel a výustek ověřit s výkresy profesí.', 2.4, 'slab');
  return s;
}
/** Podkroví: řez pokojem pod krokvemi. p = sklon, kolínko, výška vodorovné části. */
function podkrovi(p) {
  const L = 5200, px = p.k === 2 ? 600 : 0, a = (p.sklon * Math.PI) / 180, x1 = Math.min(L / 2, (p.v - p.kol) / Math.tan(a)), f = ([x, y]) => [x, -y], T = 26, y0 = p.kol, vr = y0 + (L / 2) * Math.tan(a);
  const od = 230 / Math.cos(a), od2 = od + 180 / Math.cos(a), K = (y) => [[-600, y0 - 600 * Math.tan(a) + y], [L / 2, vr + y], [L + 600, y0 - 600 * Math.tan(a) + y]];
  const obal = (q, r) => `M${K(q).map(f).join('L')}L${K(r).reverse().map(f).join('L')}Z`;
  let s = `<path class="zd" d="M-300 0H0V${-y0 - 90}H-300ZM${L} 0H${L + 300}V${-y0 - 90}H${L}ZM-300 0H${L + 300}V250H-300Z"/><path class="u-b tn" d="${obal(70, od)}"/><path class="nab2 tn" d="${obal(od, od2)}"/><path class="ram" d="M${K(od2).map(f).join('L')}"/>`;
  if (x1 < L / 2 - 60) s += `<rect class="d-cd" x="${x1 - 420}" y="${-p.v - 300}" width="${L - 2 * x1 + 840}" height="180"/><path class="d-zav" d="${[0.1, 0.37, 0.63, 0.9].map((q) => `M${x1 + (L - 2 * x1) * q} ${-p.v - 120}v90`).join('')}"/>`;
  s += deska([[px, 0], [px, y0 + px * Math.tan(a)], [x1, p.v], [L - x1, p.v], [L - px, y0 + px * Math.tan(a)], [L - px, 0]], f, T);
  const h23 = Math.max(0, (2300 - y0) / Math.tan(a)), h12 = Math.max(0, (1300 - y0) / Math.tan(a));
  s += `<path class="skr" d="M0 -1300H${L}"/><text x="${L / 2}" y="-1340" font-size="120" text-anchor="middle">hranice 1 300 mm (započítaná plocha)</text>`;
  s += vyskZn(L / 2, -p.v + 220, p.v, 150) + retez('y', [-y0, 0], -520, 130) + retez('x', [0, x1, L - x1, L], 480, 130) + `<text x="${x1 * 0.45 + 160}" y="${-(y0 + x1 * 0.45 * Math.tan(a)) + 330}" font-size="150">${p.sklon}°</text>`;
  if (x1 > 100) s += [[px, y0 + px * Math.tan(a)], [x1, p.v], [L - x1, p.v], [L - px, y0 + px * Math.tan(a)]].map(([x, y]) => `<circle class="znr" cx="${x}" cy="${-y}" r="85"/>`).join('');
  const sik = 2 * (Math.hypot(x1 - px, p.v - y0 - px * Math.tan(a)) / 1000), vod = (L - 2 * x1) / 1000;
  return { s, sik, vod, kol: (2 * (y0 + px * Math.tan(a))) / 1000, podil: Math.max(0, L - 2 * h23) / Math.max(1, L - 2 * h12), h23 };
}
