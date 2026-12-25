/* Obrázky funkcí. Šedé = co už stojí, modré = co funkce přidá nebo změní. Tři pomůcky:
   K – otevřená skříň zepředu s hloubkou (jednobodová perspektiva), O – šikmý pohled na volný kus, čáry a texty.
   Barvy a tloušťky drží třídy ve style.css, tady nejsou žádné. Plocha obrázku je 76 × 60 bodů. */
const n1 = (v) => Math.round(v * 10) / 10;
const pg = (pts, c) => `<path class="${c}" d="M${pts.map((p) => p.map(n1).join(' ')).join('L')}Z"/>`;
const R = (x, y, w, h, c, r = 0) =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" class="${c}"${r ? ` rx="${r}"` : ''}/>`;
const L = (x1, y1, x2, y2, c) => `<path class="${c}" d="M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}"/>`;
const D = (d, c) => `<path class="${c}" d="${d}"/>`;
const E = (x, y, rx, ry, c) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${rx}" ry="${ry}" class="${c}"/>`;
const T = (x, y, s, c = 'tx', a = 'middle') => `<text x="${n1(x)}" y="${n1(y)}" class="${c}" text-anchor="${a}">${s}</text>`;
const pic = (body, w = 76, h = 60, cls = '') =>
  `<svg class="pic ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
/** Dvojitá šipka (vodorovně nebo svisle). */
const arr = (x1, y1, x2, y2, both = 1) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = (x, y, q) =>
    [0.5, -0.5].map((o) => `M${n1(x)} ${n1(y)}L${n1(x - 4 * Math.cos(q + o))} ${n1(y - 4 * Math.sin(q + o))}`).join('');
  return D(`M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}${head(x2, y2, a)}${both ? head(x1, y1, a + Math.PI) : ''}`, 'ar');
};

/* ---------- otevřená skříň zepředu ---------- */
function K(o = {}) {
  const { x0 = 9, x1 = 67, y0 = 3, y1 = 56, t = 2.6, s = 0.7, w = 76, legs = 0 } = o;
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const P = (x, y, d) => {
    const q = 1 - (1 - s) * d;
    return [cx + (x - cx) * q, cy + (y - cy) * q];
  };
  const [a, b, c, e] = [x0 + t, y0 + t, x1 - t, y1 - t];
  const wall = (p1, p2, k) => pg([P(...p1, 0), P(...p1, 1), P(...p2, 1), P(...p2, 0)], k);
  const shell =
    (legs ? '' : L(1, y1, w - 1, y1, 'flr')) +
    pg([P(a, b, 1), P(c, b, 1), P(c, e, 1), P(a, e, 1)], 'w0') +
    wall([a, b], [a, e], 'w1') + wall([c, b], [c, e], 'w2') + wall([a, b], [c, b], 'w3') + wall([a, e], [c, e], 'w4') +
    `<path class="gf" fill-rule="evenodd" d="M${x0} ${y0}H${x1}V${y1}H${x0}ZM${a} ${b}V${e}H${c}V${b}Z"/>`;
  /** Deska: k = g (stojí), n (nová); d0 přední, d1 zadní hloubka. */
  const box = (bx0, by0, bx1, by1, k = 'g', d0 = 0.04, d1 = 1) => {
    const q = (p1, p2, c2) => pg([P(...p1, d0), P(...p2, d0), P(...p2, d1), P(...p1, d1)], c2);
    let r = '';
    if (by0 > cy) r += q([bx0, by0], [bx1, by0], k + 't');
    if (by1 < cy) r += q([bx0, by1], [bx1, by1], k + 'b');
    if (bx1 < cx) r += q([bx1, by0], [bx1, by1], k + 's');
    if (bx0 > cx) r += q([bx0, by0], [bx0, by1], k + 's');
    return r + pg([P(bx0, by0, d0), P(bx1, by0, d0), P(bx1, by1, d0), P(bx0, by1, d0)], k + 'f');
  };
  const shelf = (y, k, xa = a, xb = c, d0) => box(xa, y, xb, y + t, k, d0);
  const post = (x, k, ya = b, yb = e) => box(x - t / 2, ya, x + t / 2, yb, k);
  /** Otevřené křídlo na závěsu vlevo / vpravo. */
  const door = (dx0, dx1, dy0, dy1, side, k = 'n') => {
    const W = (dx1 - dx0) * 0.5, [h, f] = side === 'l' ? [dx0, dx0 - 0.2 * W + W * 0.55] : [dx1, dx1 + 0.2 * W - W * 0.55];
    return pg([[h, dy0], [f, dy0 - 2.6], [f, dy1 + 2.6], [h, dy1]], k + 'f') + L(f + (side === 'l' ? -2.4 : 2.4), (dy0 + dy1) / 2 - 5, f + (side === 'l' ? -2.4 : 2.4), (dy0 + dy1) / 2 + 5, 'hn');
  };
  const face = (fx0, fy0, fx1, fy1, k = 'n') => R(fx0, fy0, fx1 - fx0, fy1 - fy0, k + 'f');
  return { x0, x1, y0, y1, a, b, c, e, t, cx, cy, P, shell, box, shelf, post, door, face };
}
const hanger = (x, y, k = 1) =>
  D(`M${n1(x)} ${n1(y)}v${2 * k}l${-6 * k} ${4 * k}h${12 * k}l${-6 * k} ${-4 * k}`, 'hg') +
  D(`M${n1(x - 5 * k)} ${n1(y + 6 * k)}l${-0.6 * k} ${17 * k}h${11.2 * k}l${-0.6 * k} ${-17 * k}Z`, 'clo');

/* ---------- šikmý pohled na volný kus ---------- */
function O(ox, oy, k) {
  const p = (x, y, z) => [ox + (x + y * 0.42) * k, oy - (z + y * 0.27) * k];
  const box = (x, y, z, dx, dy, dz, c = 'g') =>
    pg([p(x, y, z + dz), p(x + dx, y, z + dz), p(x + dx, y + dy, z + dz), p(x, y + dy, z + dz)], c + 't') +
    pg([p(x + dx, y, z), p(x + dx, y + dy, z), p(x + dx, y + dy, z + dz), p(x + dx, y, z + dz)], c + 's') +
    pg([p(x, y, z), p(x + dx, y, z), p(x + dx, y, z + dz), p(x, y, z + dz)], c + 'f');
  const ln = (a, b, c) => L(...p(...a), ...p(...b), c);
  return { p, box, ln };
}

/* ---------- čelo a jeho styl, úchytka, čalounění ---------- */
const shine = (x, y, w, h) => [0, 5, 10].map((q) => L(x + w * 0.62 + q * 0.5, y + h * 0.18 + q * 0.6, x + w * 0.62 + q * 0.5 - 9, y + h * 0.18 + q * 0.6 + 11, 'th')).join('');
function styl(kind, x = 21, y = 3, w = 34, h = 54) {
  const a = 6.4, [ix, iy, iw, ih] = [x + a, y + a, w - 2 * a, h - 2 * a];
  if (kind === 'hladke') return R(x, y, w, h, 'nf');
  if (kind === 'celosklo') return R(x, y, w, h, 'gla') + shine(x, y, w, h);
  let s = R(x, y, w, h, 'nf') + R(ix, iy, iw, ih, kind === 'sklo' ? 'gla' : 'nb');
  s += kind === 'cep'
    ? D(`M${ix} ${y}V${y + h}M${ix + iw} ${y}V${y + h}`, 'nl')
    : D(`M${x} ${y}L${ix} ${iy}M${x + w} ${y}L${ix + iw} ${iy}M${x} ${y + h}L${ix} ${iy + ih}M${x + w} ${y + h}L${ix + iw} ${iy + ih}`, 'nl');
  if (kind === 'sklo') s += shine(ix, iy, iw, ih);
  if (kind === 'lamely') for (let i = 1; i < 6; i++) s += L(ix + (iw * i) / 6, iy, ix + (iw * i) / 6, iy + ih, 'nl');
  return s;
}
function uchyt(kind) {
  let s = R(8, 6, 60, 50, 'gf');
  if (kind === 'madlo') s += R(54, 15, 3.4, 27, 'nf', 1.6) + D('M55.7 17.5h-2.6M55.7 39.5h-2.6', 'nl');
  if (kind === 'knoflik') s += E(55, 24, 4.6, 4.6, 'nf') + E(53.8, 22.6, 1.7, 1.7, 'nt');
  if (kind === 'lista') s += R(8, 6, 60, 5, 'nf') + R(8, 11, 60, 1.6, 'ns');
  if (kind === 'tlacny') s += E(53, 24, 9, 9, 'nda') + E(53, 24, 3.6, 3.6, 'nf') + arr(53, 47, 53, 37, 0);
  if (kind === 'bez') s += D('M48 18l12 12M60 18l-12 12', 'nl2');
  if (kind === 'tremen') s += D('M55 16c-9 1-9 25 0 26', 'tube') + E(55, 16, 2.6, 2.6, 'nf') + E(55, 42, 2.6, 2.6, 'nf');
  if (kind === 'knopek') s += R(49, 20, 11, 8, 'nf', 2) + R(52, 28, 5, 3, 'ns');
  if (kind === 'plochy') s += R(52, 14, 7, 30, 'nf', 1) + R(54.4, 17, 2.2, 24, 'nt', 1);
  return s;
}
/** Čalouněná plocha se vzorem. */
function calo(kind, x, y, w, h, st = 1) {
  const r = Math.min(4, h / 4) * st;
  let s = R(x, y, w, h, 'cs', n1(r));
  const col = (n) => Array.from({ length: n }, (_, i) => R(x + (w * i) / n + 0.5, y + 0.8, w / n - 1, h - 1.6, 'ch', n1(Math.min(3 * st, w / n / 2.2)))).join('');
  const row = (n) => Array.from({ length: n }, (_, i) => R(x + 0.8, y + (h * i) / n + 0.5, w - 1.6, h / n - 1, 'ch', n1(Math.min(3 * st, h / n / 2.2)))).join('');
  const cell = Math.max(9 * st, 6), nx = Math.max(2, Math.round(w / cell)), ny = Math.max(1, Math.round(h / cell));
  if (kind === 'hladke') s += R(x + 2, y + 1.6, w - 4, Math.max(2, h * 0.22), 'ch', n1(r * 0.6));
  if (kind === 'lem') s += R(x + 2.4, y + 2.4, w - 4.8, h - 4.8, 'cl', n1(r * 0.7));
  if (kind === 'svisle') s += col(Math.max(3, Math.round(w / (7 * st))));
  if (kind === 'vodorovne') s += row(Math.max(2, Math.round(h / (7 * st))));
  if (kind === 'ctverce')
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s += R(x + (w * i) / nx + 0.5, y + (h * j) / ny + 0.5, w / nx - 1, h / ny - 1, 'ch', n1(2 * st));
  if (kind === 'kosoctverce') {
    const [dx, dy] = [w / nx, h / (ny * 1)];
    let d = '', b = '';
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      const [px, py] = [x + dx * i, y + dy * j];
      if (i < nx && j < ny) d += `M${n1(px)} ${n1(py)}l${n1(dx)} ${n1(dy)}M${n1(px + dx)} ${n1(py)}l${n1(-dx)} ${n1(dy)}`;
      if (i && j && i < nx && j < ny) b += E(px, py, n1(1.2 * st), n1(1.2 * st), 'cb');
      if (i < nx && j < ny) b += E(px + dx / 2, py + dy / 2, n1(1.2 * st), n1(1.2 * st), 'cb');
    }
    s += D(d, 'cl') + b;
  }
  if (kind === 'usak') {
    s = D(`M${n1(x)} ${n1(y + h)}V${n1(y + h * 0.42)}c${n1(-w * 0.04)} ${n1(-h * 0.3)} ${n1(w * 0.12)} ${n1(-h * 0.2)} ${n1(w * 0.16)} ${n1(-h * 0.26)}C${n1(x + w * 0.3)} ${n1(y - h * 0.06)} ${n1(x + w * 0.7)} ${n1(y - h * 0.06)} ${n1(x + w * 0.84)} ${n1(y + h * 0.16)}c${n1(w * 0.04)} ${n1(h * 0.06)} ${n1(w * 0.2)} ${n1(-h * 0.04)} ${n1(w * 0.16)} ${n1(h * 0.26)}V${n1(y + h)}Z`, 'cs') +
      D(`M${n1(x + w * 0.17)} ${n1(y + h)}V${n1(y + h * 0.3)}M${n1(x + w * 0.83)} ${n1(y + h)}V${n1(y + h * 0.3)}`, 'cl') + R(x + w * 0.24, y + h * 0.2, w * 0.52, h * 0.7, 'ch', 4);
  }
  return s;
}
/** Průřez šatní tyče ve skutečném poměru (1 mm = 1,15 bodu). */
function tycProfil(kind, k = 1.15) {
  const [x, y] = [38, 32], hook = D(`M38 ${32 - 15 * k - 1}c-9 -9 -15 3 -9 9`, 'hg2');
  if (kind === 'oval') return hook + R(x - 7.5 * k, y - 15 * k, 15 * k, 30 * k, 'nf', n1(7.5 * k));
  if (kind === 'kruh') return hook + E(x, y, n1(12.5 * k), n1(12.5 * k), 'nf');
  if (kind === 'trubka') return hook + E(x, y, n1(12.5 * k), n1(12.5 * k), 'nf') + E(x, y, n1(11 * k), n1(11 * k), 'hole');
  if (kind === 'jekl') return hook + R(x - 7.5 * k, y - 15 * k, 15 * k, 30 * k, 'nf', 1.5) + R(x - 6 * k, y - 13.5 * k, 12 * k, 27 * k, 'hole', 1);
  return D('M26 46V24c0-9 24-9 24 0v22Z', 'nda') + D('M38 28v12M32 34h12', 'nl2');
}

/* ---------- stůl: deska a podnož (šikmo) ---------- */
function stul(base, o = {}) {
  const { shape = 'rect', bn = 'n', tn = 'g', ox = 6, oy = 55, k = 0.29, W = 160, H = 100, Dp = 88 } = o;
  const q = O(ox, oy, k), t = 6, z = H - t, f = 5;
  const leg = (x, y, s = 8) => q.box(x, y, 0, s, s, z, bn);
  let s = '';
  if (base === 'frame') s = q.box(8, Dp - 16, z - 7, W - 16, 6, 7, bn) + leg(8, Dp - 16) + leg(W - 16, Dp - 16) + leg(8, 8) + q.box(8, 8, z - 7, W - 16, 6, 7, bn) + leg(W - 16, 8);
  if (base === 'legs') s = leg(10, Dp - 20, 9) + leg(W - 20, Dp - 20, 9) + leg(10, 10, 9) + leg(W - 20, 10, 9);
  if (base === 'pedestal') {
    const [a, b] = [q.p(W / 2, Dp / 2, 2), q.p(W / 2, Dp / 2, z)];
    s = E(a[0], a[1], n1(38 * k), n1(16 * k), bn + 'f') + R(a[0] - 5 * k, b[1], 10 * k, a[1] - b[1], bn + 's');
  }
  if (base === 'x' || base === 'lich') {
    const one = (y) => {
      const c = bn === 'n' ? 'tubn' : 'tubg';
      return base === 'x'
        ? q.ln([22, y, 2], [W - 22, y, z], c) + q.ln([W - 22, y, 2], [22, y, z], c)
        : q.ln([10, y, 2], [28, y, z], c) + q.ln([W - 10, y, 2], [W - 28, y, z], c) + q.ln([10, y, 2], [W - 10, y, 2], c);
    };
    s = one(Dp - 12) + one(12);
  }
  if (base === 'tubka') {
    const c = bn === 'n' ? 'tubn' : 'tubg', one = (x, s2) => {
      const [a, b, d, e] = [q.p(x, 8, z), q.p(x + s2 * 16, 8, 2), q.p(x + s2 * 16, Dp - 8, 2), q.p(x, Dp - 8, z)].map((v) => v.map(n1));
      return D(`M${a}Q${n1(b[0] - s2 * 2)} ${b[1]} ${n1(b[0] + 3)} ${n1(b[1] - 0.6)}L${n1(d[0] - 3)} ${n1(d[1] + 1)}Q${d[0]} ${d[1]} ${e}`, c);
    };
    s = one(22, -1) + one(W - 22, 1);
  }
  if (shape === 'round') {
    const c = q.p(W / 2, Dp / 2, H);
    return s + E(c[0], c[1] + 1.7, n1(W * 0.46 * k), n1(Dp * 0.27 * k), tn + 's') + E(c[0], c[1], n1(W * 0.46 * k), n1(Dp * 0.27 * k), tn + 't');
  }
  return s + q.box(-f + 5, 0, z, W, Dp, t, tn);
}
const lavice = (kind, back = 1, n = 'n') => {
  const q = O(7, 54, 0.33);
  const a = q.p(0, 0, 46);
  return q.box(0, 0, 0, 160, 50, 34, 'g') + (back ? q.box(0, 44, 34, 160, 8, 66, 'g') : '') +
    (back ? calo(kind, q.p(3, 44, 98)[0], q.p(3, 44, 98)[1], 154 * 0.33, 48 * 0.33, 0.8) : '') + q.box(0, 0, 34, 160, 44, 12, n === 'n' ? 'c' : 'g') + '';
};

/* ---------- pracovní deska a kuchyně ---------- */
const linka = (top = 'n', extra = '') => {
  const q = O(6, 54, 0.32);
  const c = (x) => q.box(x, 0, 10, 56, 60, 72, 'g');
  return q.box(4, 6, 0, 160, 50, 10, 'gd') + c(0) + c(56) + c(112) + q.box(-2, -3, 82, 172, 65, 7, top) + extra;
};
const deskaS = (extra) => { const q = O(5, 46, 0.34); return q.box(0, 0, 0, 160, 92, 10, 'g') + extra(q); };

/* ---------- všechny obrázky ---------- */
const PIC = {};
const def = (name, f) => (PIC[name] = f);
const cab = (f, o) => () => { const c = K(o); return c.shell + f(c); };

/* Vnitřek */
def('vnitrek', cab((c) => c.post(34, 'n') + c.shelf(22, 'n', 35.3) + c.shelf(38, 'n', 35.3)));
def('pricka', cab((c) => c.post(38, 'n')));
def('policeP', cab((c) => c.shelf(33, 'n')));
def('policeN', cab((c) => [12, 20, 28, 36, 44].map((y) => { const [a, b] = [c.P(c.a, y, 0.25), c.P(c.c, y, 0.25)]; return E(...a, 0.9, 0.9, 'dot') + E(...b, 0.9, 0.9, 'dot'); }).join('') + c.shelf(36, 'n') + arr(c.cx, 14, c.cx, 32)));
def('policeCast', cab((c) => c.post(47, 'g') + c.shelf(34, 'n', 28, 45.7) + D('M28 28v-6M45.7 28v-6M28 24h17.7', 'dm')));
def('policeL', cab((c) => c.post(42, 'g') + c.shelf(34, 'n', c.a, 40.7)));
def('policePr', cab((c) => c.post(34, 'g') + c.shelf(34, 'n', 35.3)));
def('policeObe', cab((c) => c.post(38, 'g') + c.shelf(34, 'n', c.a, 36.7) + c.shelf(34, 'n', 39.3)));
def('policeV', cab((c) => c.shelf(20, 'g') + c.shelf(37, 'n', c.a + 1, c.c - 1, -0.42) + arr(c.cx, 47, c.cx, 56, 0)));
const tyc = (c) => { const [a, b] = [c.P(c.a, 11, 0.45), c.P(c.c, 11, 0.45)]; return L(...a, ...b, 'rod') + E(...a, 1.6, 2.6, 'nf') + E(...b, 1.6, 2.6, 'nf'); };
def('tyc', cab((c) => [24, 33, 43, 52].map((x) => hanger(x, 12.6, 1)).join('') + tyc(c)));
def('tycV', cab((c) => { const [a, b] = [c.P(38, 8, 0.9), c.P(38, 8, -0.1)]; return hanger(38, 13, 1.15) + D(`M${n1(a[0] - 3)} ${n1(a[1])}h6l3 -4.5h-12Z`, 'nf') + arr(48, 14, 53, 21, 0); }));
def('tyc2', cab((c) => [26, 38, 50].map((x) => hanger(x, 11.5, 0.75)).join('') + L(c.P(c.a, 10.5, 0.45)[0], 12.5, c.P(c.c, 10.5, 0.45)[0], 12.5, 'rodg') + [26, 38, 50].map((x) => hanger(x, 33.5, 0.75)).join('') + L(c.P(c.a, 30, 0.45)[0], 33, c.P(c.c, 30, 0.45)[0], 33, 'rod')));
def('zdvojit', cab((c) => c.box(34.6, c.b, 37.4, c.e, 'g') + c.box(38.6, c.b, 41.4, c.e, 'n')));
def('kratka', cab((c) => c.shelf(28, 'g') + c.post(38, 'n', 30.6)));
def('vice', cab((c) => c.post(28.5, 'n') + c.post(47.5, 'n')));
def('srovnat', cab((c) => c.post(29.5, 'g') + c.post(46.5, 'g') + arr(13, 31, 27, 31) + arr(31.5, 31, 44.5, 31) + arr(49, 31, 63, 31)));
def('sloucit', cab((c) => R(36.6, c.b, 2.8, c.e - c.b, 'nda') + arr(20, 30, 32, 30, 0) + arr(56, 30, 44, 30, 0)));
def('zadaBez', cab((c) => c.shelf(33, 'g') + D(`M${c.P(c.a, c.b, 1).map(n1)}L${c.P(c.c, c.e, 1).map(n1)}M${c.P(c.c, c.b, 1).map(n1)}L${c.P(c.a, c.e, 1).map(n1)}`, 'nl2')));

/* Čela */
const obsah = (c) => c.shelf(21, 'g') + c.shelf(38, 'g');
def('cela', cab((c) => obsah(c) + c.door(9.5, 38, 3.5, 55.5, 'l') + c.door(38, 66.5, 3.5, 55.5, 'r')));
def('dvL', cab((c) => obsah(c) + c.door(9.5, 66.5, 3.5, 55.5, 'l')));
def('dvP', cab((c) => obsah(c) + c.door(9.5, 66.5, 3.5, 55.5, 'r')));
def('dvPar', PIC.cela);
const zas = (hs, open) => cab((c) => {
  let y = 3.5; const sum = hs.reduce((a, b) => a + b, 0); let s = '', o = '';
  hs.forEach((h, i) => {
    const dy = (52.4 * h) / sum - 1;
    if (i === open) o = pg([[11, y], [65, y], [70, y + 6], [6, y + 6]], 'nt') + R(6, y + 6, 64, dy, 'nf') + R(30, y + 5 + dy / 2, 16, 2.2, 'hf', 1);
    else s += R(9.6, y, 56.8, dy, 'nf') + R(30, y + dy / 2 - 1, 16, 2.2, 'hf', 1);
    y += dy + 1;
  });
  return s + o;
});
def('zasuvky', zas([1, 1, 1], 1));
def('zasNest', zas([1, 1, 2.2], -1));
def('vyklop', cab((c) => obsah(c) + pg([[9.5, 3.5], [66.5, 3.5], [71, 19], [5, 19]], 'nf') + R(30, 15.4, 16, 2, 'hf', 1) + arr(38, 34, 38, 23, 0)));
def('sklop', cab((c) => c.shelf(21, 'g') + pg([[9.5, 41], [66.5, 41], [72, 55], [4, 55]], 'nf') + R(30, 51.4, 16, 2, 'hf', 1) + arr(38, 27, 38, 37, 0)));
def('posuvne', () => R(4, 3, 68, 53, 'gf') + R(4, 3, 68, 3.4, 'gs') + R(4, 53, 68, 3, 'gs') + R(6, 6.6, 34, 46.2, 'gt') + R(34, 7.6, 35, 45.4, 'nf') + L(1, 56, 75, 56, 'flr') + arr(26, 30, 50, 30));
def('posMezi', () => R(4, 6, 6, 44, 'cut') + R(66, 6, 6, 44, 'cut') + R(10, 6, 56, 5, 'cut') + R(10.500, 36, 31, 5, 'nf') + R(35, 43, 30.500, 5, 'nf'));
def('posPred', () => R(8, 4, 6, 34, 'cut') + R(62, 4, 6, 34, 'cut') + R(14, 4, 48, 5, 'cut') + R(6, 41, 35, 5, 'nf') + R(35, 48, 35, 5, 'nf'));
const kridlo = (k) => R(4, 3, 68, 53, 'gf') + R(6, 6, 33, 47, 'gt') + R(33, 6, 37, 47, 'nf') + (k ? R(37, 10, 29, 39, 'gla') + shine(37, 10, 29, 39) : '') + (k > 1 ? D('M10 26H33M10 38H33', 'th') + D('M37 26H66M37 38H66', 'hd') : '');
def('posDeska', () => kridlo(0)); def('posZrc', () => kridlo(1)); def('posSklo', () => kridlo(2));
def('vypln', cab(() => R(9.6, 3.6, 56.8, 51.8, 'nf')));
def('otevrena', cab((c) => obsah(c) + R(7.4, 1.6, 61.2, 55.8, 'nda')));
def('jenDv', cab(() => R(9.6, 3.6, 56.8, 25, 'nf') + R(9.6, 30.4, 56.8, 25, 'nf') + R(57, 20, 2.2, 6, 'hf', 1) + R(57, 33, 2.2, 6, 'hf', 1) + D('M4 29.5H72', 'dm')));
def('nezavis', cab((c) => c.post(38, 'g') + R(9.6, 3.6, 36, 51.8, 'nf') + R(47, 3.6, 19.4, 51.8, 'gf') + D('M38 4V55', 'hd')));
def('integr', cab(() => R(9.6, 3.6, 56.8, 51.8, 'nf') + R(9.6, 3.6, 56.8, 7, 'nt') + R(24, 13.5, 28, 2.2, 'hf', 1) + E(38, 36, 11, 11, 'hd')));

/* Pant (půdorys rohu) */
const pant = (k) => () => {
  let s = R(20, 4, 9, k === 'vlozeny' ? 48 : 38, 'cut') + R(29, 4, 40, 4, 'cut');
  if (k === 'nalozeny') s += R(20, 43.5, 52, 8.5, 'nf');
  if (k === 'polo') s += R(2, 43.5, 21.5, 8.5, 'gf') + R(25.5, 43.5, 47, 8.5, 'nf');
  if (k === 'vlozeny') s += R(31.5, 43.5, 41, 8.5, 'nf') + L(20, 52, 29, 52, 'nl2');
  return s;
};
def('pantN', pant('nalozeny')); def('pantP', pant('polo')); def('pantV', pant('vlozeny'));

/* Styl čela a úchytky */
for (const k of ['hladke', 'ramova', 'cep', 'sklo', 'lamely', 'celosklo']) def('st_' + k, () => styl(k));
for (const k of ['madlo', 'knoflik', 'lista', 'tlacny', 'bez', 'tremen', 'knopek', 'plochy']) def('uch_' + k, () => uchyt(k));
def('vzhled', () => styl('ramova', 21, 3, 34, 54) + R(49.6, 24, 2.4, 12, 'hf', 1));

const uchP = (x, y, w, hh, d) => R(16, 4, 44, 52, 'gf') + R(x, y, w, hh, 'nf', 1.4) + D(d, 'dm');
def('uchSvis', () => uchP(50, 20, 3, 20, 'M53 46H60M53 43v6M60 43v6'));
def('uchNah', () => uchP(28, 12, 20, 3, 'M38 4v8M35 4h6'));
def('uchStr', () => uchP(28, 28.5, 20, 3, 'M38 4v24M35 4h6M38 32v24M35 56h6'));
def('uchDol', () => uchP(28, 45, 20, 3, 'M38 48v8M35 56h6'));

/* Desky a tvary */
def('volna', cab((c) => c.box(19, 26, 55, 29.4, 'n', 0.1, 0.9) + D('M37 34v10M32 39h10', 'nl2')));
def('desky', () => { const q = O(6, 40, 0.36); return q.box(0, 0, 0, 150, 92, 9, 'n') + D(`M${q.p(62, 60, 9).map(n1)}L${q.p(102, 60, 9).map(n1)}L${q.p(102, 30, 9).map(n1)}L${q.p(62, 30, 9).map(n1)}Z`, 'hole2') + D('M8 52C22 40 44 58 68 44', 'tubn'); });
def('obrys', () => D('M7 14H50C64 14 69 26 69 34V50H7Z', 'nt') + D('M7 50v4h62v-4', 'ns') + [[7, 14], [50, 14], [69, 34], [69, 50], [7, 50]].map(([x, y]) => R(x - 1.9, y - 1.9, 3.8, 3.8, 'nod')).join(''));
def('vyrez', () => { const q = O(6, 46, 0.36); const h = (z, c) => pg([q.p(45, 28, z), q.p(105, 28, z), q.p(105, 64, z), q.p(45, 64, z)], c); return q.box(0, 0, 0, 150, 92, 9, 'g') + h(9, 'hole2'); });
def('vyrezT', () => { const q = O(6, 46, 0.36); const c = q.p(75, 46, 9); return q.box(0, 0, 0, 150, 92, 9, 'g') + D(`M${n1(c[0] - 15)} ${n1(c[1] + 3)}c-2 -9 10 -10 16 -7s16 -3 16 4s-12 8 -18 7s-12 3 -14 -4Z`, 'hole2'); });
def('rozdelit', () => { const q = O(5, 46, 0.36); return q.box(0, 0, 0, 68, 92, 9, 'g') + q.box(84, 0, 0, 68, 92, 9, 'n') + D(`M${q.p(76, -14, 0).map(n1)}L${q.p(76, 108, 9).map(n1)}`, 'dm'); });
def('hrana', () => D('M4 20H52c9 0 13 5 13 12s-4 12 -13 12H4', 'cut') + D('M50 20c10 0 15 5 15 12s-5 12 -15 12', 'nl3') + T(26, 36, 'R3', 'tx'));
def('ohyb', () => D('M8 46V20C8 8 30 4 44 8c16 4 24 12 24 22v18c0 -10 -8 -18 -24 -22c-14 -4 -36 0 -36 12', 'nf') + D('M8 20C8 8 30 4 44 8c16 4 24 12 24 22', 'nl') + D('M8 46C8 34 30 30 44 34c16 4 24 10 24 14', 'flr0'));
def('lamely', () => { const q = O(10, 55, 0.4); let s = q.box(0, 8, 0, 128, 8, 118, 'g'); for (let i = 0; i < 9; i++) s += q.box(3 + i * 14, 0, 0, 7, 8, 118, 'n'); return s; });
def('listaK', () => { const q = O(14, 53, 0.36); return q.box(0, 0, 8, 110, 60, 125, 'g') + q.box(-4, -4, 0, 118, 66, 13, 'n'); });
def('listaD', () => D('M6 46C14 16 30 52 42 28S62 10 70 14', 'mould') + D('M6 46C14 16 30 52 42 28S62 10 70 14', 'mouldi'));
def('trojuh', () => { const q = O(8, 26, 0.36); return q.box(0, 0, 0, 150, 60, 9, 'g') + pg([[20, 26], [20, 54], [48, 26]], 'nf') + pg([[20, 26], [20, 54], [16.4, 51], [16.4, 26]], 'ns'); });
def('navstev', () => { const q = O(6, 55, 0.31); return q.box(0, 20, 0, 170, 50, 78, 'g') + q.box(-3, 16, 78, 176, 56, 6, 'g') + q.box(6, 8, 84, 158, 8, 24, 'g') + q.box(-4, -2, 108, 180, 32, 7, 'n'); });

/* Čalounění */
for (const k of ['hladke', 'lem', 'svisle', 'vodorovne', 'ctverce', 'kosoctverce', 'usak']) def('ca_' + k, () => calo(k, 7, 6, 62, 48));
def('calouneni', () => lavice('kosoctverce'));
def('sedak', () => lavice('svisle', 0));
def('operak', () => { const q = O(7, 54, 0.33); return q.box(0, 0, 0, 160, 50, 34, 'g') + q.box(0, 44, 34, 160, 8, 66, 'g') + calo('svisle', q.p(3, 44, 98)[0], q.p(3, 44, 98)[1], 154 * 0.33, 60 * 0.33, 0.8); });

/* Kování a doplňky */
const zed = (extra) => R(0, 0, 76, 60, 'wall') + extra;
const naZdi = (y, k) => { const q = O(8, y, 0.36); return q.box(0, -44, 0, 150, 44, 7, k); };
def('konzole', () => zed([22, 50].map((x) => D(`M${x} 26v20M${x} 28l-9 6`, 'tubn')).join('') + naZdi(26, 'g')));
def('konzoleV', () => zed([22, 50].map((x) => D(`M${x} 27v18c0 -10 -4 -14 -12 -13`, 'tubn')).join('') + naZdi(26, 'g')));
def('trny', () => zed(naZdi(34, 'g') + [16, 30, 46, 60].map((x) => L(x + 3, 30, x - 5, 36, 'tubd')).join('')));
def('hacky', () => R(6, 4, 64, 52, 'gf') + [20, 38, 56].map((x) => E(x, 20, 3, 3, 'nf') + D(`M${x} 22v8c0 6 -7 6 -7 0`, 'tubn')).join(''));
def('vesLista', () => R(6, 4, 64, 52, 'gf') + R(12, 17, 52, 6, 'nf', 1.4) + [20, 32, 44, 56].map((x) => D(`M${x} 23v5c0 4 -5 4 -5 0`, 'tubn')).join(''));
/* Čalounění: celá deska × samostatný panel, výplň mezery mezi kusy */
const korpusC = (f) => { const q = O(13, 56, 0.4); return L(1, 56, 75, 56, 'flr') + q.box(0, 0, 0, 92, 56, 112, 'g') + f(q); };
def('calDeska', () => korpusC((q) => calo('kosoctverce', ...q.p(2, 0, 110), 88 * 0.4, 108 * 0.4, 0.9)));
def('calPanel', () => korpusC((q) => q.box(22, -10, 42, 50, 10, 50, 'n') + calo('kosoctverce', ...q.p(22, -10, 92), 50 * 0.4, 50 * 0.4, 0.8)));
const mezipic = (f) => { const q = O(3, 55, 0.31), s = (x) => q.box(x, 0, 0, 44, 45, 150, 'g') + q.ln([x, 0, 75], [x + 44, 0, 75], 'th'); return L(1, 55, 75, 55, 'flr') + s(0) + f(q) + s(156); };
def('sedakMezi', () => mezipic((q) => q.box(44, 0, 34, 112, 45, 12, 'c')));
def('operakMezi', () => mezipic((q) => q.box(44, 37, 46, 112, 8, 70, 'c') + calo('svisle', ...q.p(44, 37, 116), 112 * 0.31, 70 * 0.31, 0.8) + q.box(44, 0, 36, 112, 37, 10, 'g')));
def('panelZed', () => R(4, 3, 68, 47, 'wall') + L(1, 50, 75, 50, 'flr') + R(30, 13, 26, 26, 'ns', 2) + calo('kosoctverce', 26, 10, 26, 26, 0.9));
def('zrcadlo', () => R(6, 4, 64, 52, 'gf') + R(22, 9, 32, 42, 'gla') + shine(22, 9, 32, 42) + [[27, 9], [49, 9], [27, 51], [49, 51]].map(([x, y]) => R(x - 2, y - 1.5, 4, 3, 'nf')).join(''));
def('policka', () => { const q = O(16, 34, 0.36); return R(6, 4, 64, 52, 'gf') + q.box(0, -40, 0, 124, 40, 7, 'n'); });
def('kolecka', () => { const q = O(12, 44, 0.36); return q.box(0, 0, 0, 120, 62, 92, 'g') + [15, 52].map((x) => R(x - 1.5, 44, 7, 4, 'ns') + E(x + 2, 51, 4.6, 4.6, 'nf') + E(x + 2, 51, 1.5, 1.5, 'nt')).join('') + L(1, 56, 75, 56, 'flr'); });
def('nozky', () => { const q = O(12, 44, 0.36); return q.box(0, 0, 0, 120, 62, 92, 'g') + [14, 50].map((x) => pg([[x, 44], [x + 5, 44], [x + 4, 56], [x + 1, 56]], 'nf')).join('') + pg([[62, 38], [66, 36], [65, 48], [63, 48]], 'ns') + L(1, 56, 75, 56, 'flr'); });
def('led', cab((c) => { const y = 26; const a = c.P(c.a, y + 2.6, 0.12), b = c.P(c.c, y + 2.6, 0.12); return pg([a, b, [b[0] - 3, 52], [a[0] + 3, 52]], 'glow') + c.shelf(y, 'g') + L(a[0], a[1] + 0.6, b[0], b[1] + 0.6, 'ledl'); }));
def('kovani', PIC.hacky);
def('pruchodka', () => deskaS((q) => { const c = q.p(110, 60, 10); return E(c[0], c[1], 7, 4.4, 'nf') + E(c[0], c[1], 4.4, 2.6, 'hole2') + D(`M${n1(c[0])} ${n1(c[1])}c2 -8 8 -10 14 -8`, 'tubd'); }));
def('blokZas', () => deskaS((q) => q.box(44, 52, 10, 66, 16, 16, 'n') + [54, 74, 94].map((x) => { const c = q.p(x, 52, 18); return E(c[0], c[1], 2, 2, 'nt'); }).join('')));
def('zasPod', () => { const q = O(6, 30, 0.34); return q.box(0, 0, 0, 160, 80, 8, 'g') + q.box(30, -26, -22, 74, 60, 18, 'n') + R(q.p(56, -26, 0)[0], q.p(0, -26, -12)[1], 8, 2, 'hf', 1) + D('M9 30V56M56 30V56', 'legg'); });
def('zlab', () => { const q = O(6, 30, 0.34); return q.box(0, 0, 0, 160, 80, 8, 'g') + q.box(22, 40, -26, 112, 18, 14, 'n') + D('M9 30V56M56 30V56', 'legg'); });
def('zasBok', () => { const q = O(10, 55, 0.38); const a = q.p(100, 14, 62), b = q.p(100, 44, 62), c = q.p(100, 44, 92), d = q.p(100, 14, 92), m = q.p(100, 29, 77); return q.box(0, 0, 0, 100, 74, 122, 'g') + pg([a, b, c, d], 'nf') + E(m[0], m[1], 2.4, 3.4, 'nt'); });
def('pr_dalsi', () => D('M24 14h28v8h-10v22h10v8H24v-8h10V22H24Z', 'nda') + D('M61 10v10M56 15h10', 'nl2'));
def('predmet', () => deskaS((q) => q.box(30, 40, 10, 44, 26, 28, 'n') + E(...q.p(118, 46, 22), 6, 6, 'nf') + R(q.p(118, 46, 10)[0] - 1, q.p(118, 46, 22)[1] + 4, 2, 6, 'ns')));

/* Sokl a nohy: spodek skříně */
const spodek = (f) => () => { const q = O(10, 54, 0.62); return L(1, 54, 75, 54, 'flr') + f(q); };
const korp = (q, z, y = 0) => q.box(0, y, z, 78, 34, 74 - z, 'g');
def('sokl0', spodek((q) => korp(q, 0) + L(10, 54, 58, 54, 'nl3')));
def('soklZ', spodek((q) => q.box(0, 7, 0, 78, 27, 16, 'n') + korp(q, 16)));
def('soklP', spodek((q) => q.box(0, -1, 0, 78, 35, 16, 'n') + korp(q, 16)));
def('soklN', spodek((q) => [6, 64].map((x) => q.box(x, 24, 0, 6, 6, 16, 'n')).join('') + korp(q, 16) + pg([[18, 44.2], [54, 44.2], [54, 52], [18, 52]], 'ns') + [12, 53].map((x) => R(x, 44, 3.6, 10, 'nf')).join('')));
def('soklProf', spodek((q) => q.box(-3, -3, 0, 84, 38, 9, 'n') + q.box(-1.5, -1.5, 9, 81, 36, 5, 'n') + korp(q, 14)));
def('podAi', () => { const q = O(10, 36, 0.4); return q.box(0, 0, 0, 120, 60, 70, 'g') + D('M14 36L10 56M52 36L56 56M10 56H56', 'tubn') + D('M70 28L67 46', 'tubn') + D('M66 3c1 5 2 6 7 7c-5 1 -6 2 -7 7c-1 -5 -2 -6 -7 -7c5 -1 6 -2 7 -7Z', 'nf') + L(1, 57, 75, 57, 'flr'); });
def('nohySoustr', () => { const q = O(10, 32, 0.4); return q.box(0, 0, 0, 120, 60, 60, 'g') + [16, 52].map((x) => noha(x, 32, 0.9)).join('') + L(1, 56, 75, 56, 'flr'); });
function noha(x, y, k = 1) {
  return D(`M${n1(x - 3 * k)} ${y}h${6 * k}v${4 * k}c${4 * k} ${3 * k} ${2 * k} ${7 * k} ${-1 * k} ${8 * k}l${-0.8 * k} ${14 * k}h${-2.4 * k}l${-0.8 * k} ${-14 * k}c${-3 * k} ${-1 * k} ${-5 * k} ${-5 * k} ${-1 * k} ${-8 * k}Z`, 'nf');
}

/* Vestavby */
const sloup = (f) => cab((c) => c.shelf(12, 'g') + c.shelf(45, 'g') + f(c), { x0: 14, x1: 62 });
const spot = (x, y, w, h, k = 'nf') => R(x, y, w, h, k, 1);
def('trouba', sloup(() => spot(17, 15, 42, 29.5) + R(20, 18, 36, 4, 'nt') + E(24, 20, 1.2, 1.2, 'hf') + E(52, 20, 1.2, 1.2, 'hf') + R(20.5, 26.5, 35, 14.5, 'dark', 1) + R(22, 24, 32, 1.4, 'hf')));
def('mikro', sloup(() => spot(17, 20, 42, 23) + R(19.5, 23, 28, 17, 'dark', 1) + D('M53 25h3M53 29h3M53 33h3', 'hl')));
def('kompakt', sloup(() => spot(17, 19, 42, 25) + R(20, 21.4, 36, 3.6, 'nt') + R(20.5, 28.5, 35, 12.5, 'dark', 1)));
def('mycka', cab(() => spot(9.6, 3.6, 56.8, 51.8) + R(9.6, 3.6, 56.8, 7, 'nt') + E(16, 7.2, 1.2, 1.2, 'hf') + E(21, 7.2, 1.2, 1.2, 'hf') + R(24, 14, 28, 2, 'hf') + D('M30 32c0 -5 8 -12 8 -12s8 7 8 12a8 8 0 0 1 -16 0Z', 'nt'), { y0: 8 }));
def('lednice', cab(() => spot(23.6, 3.6, 28.8, 34) + spot(23.6, 38.4, 28.8, 17) + R(48, 26, 1.8, 9, 'hf') + R(48, 41, 1.8, 7, 'hf') + D('M35 14v8M31.6 16l6.8 4M38.4 16l-6.8 4', 'hl'), { x0: 21, x1: 55 }));
def('kavovar', sloup(() => spot(17, 15, 42, 29.5) + R(27, 23, 22, 18, 'dark', 1) + R(35.6, 23, 4.8, 5, 'nt') + R(34, 34, 8, 6, 'nt', 1)));
def('ohrev', sloup(() => spot(17, 31, 42, 13) + R(29, 35, 18, 2, 'hf') + D('M30 27c-2 -3 2 -4 0 -7M38 27c-2 -3 2 -4 0 -7M46 27c-2 -3 2 -4 0 -7', 'nl')));
def('varna', () => linka('g', (() => { const q = O(6, 54, 0.32), p = [[50, 10, 90], [116, 10, 90], [116, 50, 90], [50, 50, 90]].map((v) => q.p(...v)); return pg(p, 'dark') + [[68, 20], [98, 20], [68, 40], [98, 40]].map(([x, y]) => { const c = q.p(x, y, 90); return E(c[0], c[1], 3.4, 2, 'ring'); }).join(''); })()));
def('digestor', () => linka('g') .replace(/^/, '') + pg([[28, 2], [42, 2], [42, 12], [50, 20], [20, 20], [28, 12]], 'nf') + R(20, 20, 30, 3, 'ns'));
def('drez', () => linka('g', (() => { const q = O(6, 54, 0.32); const p = (a, b, c, d, z) => [[a, b, z], [c, b, z], [c, d, z], [a, d, z]].map((v) => q.p(...v)); return pg(p(40, 10, 108, 50, 90), 'nt') + pg(p(46, 14, 82, 46, 90), 'dark2') + D(`M${q.p(96, 46, 90).map(n1)}v-8c0 -4 -7 -4 -7 0v2`, 'tubn'); })()));
def('umyvadlo', () => linka('g', (() => { const q = O(6, 54, 0.32), c = q.p(80, 30, 96); return D(`M${n1(c[0] - 12)} ${n1(c[1])}c1 8 23 8 24 0Z`, 'nf') + E(c[0], c[1], 12, 4, 'nt') + E(c[0], c[1], 9, 2.7, 'dark2'); })()));
def('pracDeska', () => linka('n'));
def('deskaVol', () => { const q = O(6, 24, 0.36); return D('M14 24l-4 32M20 24l5 32M44 24l-4 32M50 24l5 32', 'legg') + q.box(0, 0, 0, 150, 70, 9, 'n'); });
def('deskaRoh', () => D('M6 8H70V34C70 46 62 52 52 52H6Z', 'gt') + D('M70 34C70 46 62 52 52 52', 'nl3') + D('M52 34L64.5 47', 'dm') + T(48, 32, 'R', 'tx'));
def('spojP', () => D('M4 6H72V54H46V32H4Z', 'gt') + L(46, 32, 72, 6, 'nl3'));
def('spojT', () => D('M4 6H72V54H46V32H4Z', 'gt') + L(46, 6, 46, 32, 'nl3'));
def('spojR', () => D('M4 14H72V44H4Z', 'gt') + L(40, 14, 40, 44, 'nl3'));
def('presah', () => R(20, 24, 50, 32, 'gf') + R(8, 14, 64, 10, 'nf') + D('M8 30v8M20 30v8M8 34h12', 'dm'));

/* Lišty a šikmina */
const mezi = (l, r, t) => () => {
  const [a, b, c] = [l ? 14 : 9, r ? 62 : 67, t ? 12 : 7];
  return R(0, 0, 9, 60, 'wall') + R(67, 0, 9, 60, 'wall') + R(0, 0, 76, 7, 'wall') + D('M9 60V7H67V60', 'gl') + R(a, c, b - a, 55 - c, 'gf') + L((a + b) / 2, c, (a + b) / 2, 52, 'th') + L(0, 55, 76, 55, 'flr') +
    (l ? R(9, 7, 5, 48, 'nf') : '') + (r ? R(62, 7, 5, 48, 'nf') : '') + (t ? R(a, 7, b - a, 5, 'nf') : '');
};
def('listaL', mezi(1, 0, 0)); def('listaP', mezi(0, 1, 0)); def('listaN', mezi(0, 0, 1)); def('listyV', mezi(1, 1, 1));
const sikma = (f, d = '') => () => pg([[0, 0], [76, 0], [76, 12], [0, 46]], 'wall') + D('M0 46L76 12', 'gl') + pg([[24, 40.5], [70, 20], [70, 55], [24, 55]], 'gf') + D('M47 30V55', 'th') + L(0, 55, 76, 55, 'flr') + f + d;
def('sikmina', sikma(D('M24 40.5L70 20', 'nl3')));
def('sikRuc', sikma(D('M24 40.5L70 20', 'nl3') + D('M24 40.5H52', 'dm') + D('M44 40.5a20 20 0 0 0 -2 -7.4', 'dm')));
def('zaklop', sikma(pg([[23, 37.4], [70, 16.4], [70, 20.4], [23, 41.4]], 'nf')));
def('odsaz', sikma(pg([[24, 40.5], [70, 20], [70, 14.8], [24, 35.4]], 'nda')));

/* Kóty, výkres, výpis */
def('kota', () => R(12, 6, 52, 34, 'gf') + D('M12 42v10M38 42v10M64 42v10M9 48h58M9 51l6 -6M35 51l6 -6M61 51l6 -6', 'dm') + T(25, 46, '639', 'txs') + T(51, 46, '450', 'txs'));
def('kotaRet', () => R(12, 4, 52, 28, 'gf') + D('M25 4v28M38 4v28M51 4v28', 'th') + D('M12 34v6M25 34v6M38 34v6M51 34v6M64 34v6M9 38h58M12 44v8M64 44v8M9 50h58', 'dm') + T(18.5, 36.5, '¼', 'txs') + T(31.5, 36.5, '¼', 'txs') + T(44.5, 36.5, '¼', 'txs') + T(57.5, 36.5, '¼', 'txs'));
def('rozpeti', cab((c) => D(`M${c.a} 32Q38 41 ${c.c} 32V34.6Q38 43.6 ${c.a} 34.6Z`, 'nf') + arr(14, 24, 62, 24)));
def('kotaObn', () => R(18, 6, 44, 34, 'gf') + D('M18 42v10M62 42v10M15 48h50M15 51l6 -6M59 51l6 -6M10 6v34M7 9l6 -6M7 43l6 -6', 'dm') + D('M46 16a9 9 0 1 0 3 7M50 12v6h-6', 'ar'));
def('kotaZam', () => R(8, 8, 26, 40, 'gf') + R(42, 8, 26, 40, 'gf') + D('M34 52h8', 'dm') + R(31, 26, 14, 11, 'nf', 2) + D('M34 26v-4c0 -5 8 -5 8 0v4', 'nl2'));
def('vykres', () => R(8, 3, 60, 54, 'paper') + R(14, 9, 20, 26, 'gf') + R(40, 9, 12, 26, 'gf') + R(14, 41, 20, 9, 'gf') + D('M14 38h20', 'dm') + R(42, 44, 24, 11, 'nf') + D('M44 48h18M44 51h12', 'hl'));
def('vypis', () => R(8, 5, 60, 50, 'paper') + R(8, 5, 60, 8, 'nf') + [20, 28, 36, 44].map((y) => D(`M12 ${y}h20M38 ${y}h10M54 ${y}h9`, 'th')).join('') + D('M8 24H68M8 32H68M8 40H68M8 48H68', 'thl'));
def('ve3d', () => { const q = O(16, 53, 0.38); return q.box(0, 0, 0, 96, 60, 118, 'n') + L(...q.p(48, 0, 4), ...q.p(48, 0, 114), 'hl'); });
def('ulozit', () => R(8, 6, 60, 48, 'gf', 2) + R(13, 12, 14, 18, 'gt') + R(31, 12, 14, 18, 'gt') + R(49, 12, 14, 18, 'nf') + R(13, 34, 14, 15, 'gt') + R(31, 34, 14, 15, 'gt') + D('M56 37v10M51 42h10', 'nl2'));
def('obnovit', cab((c) => R(11.6, 20, 52.8, 3.4, 'nda') + R(11.6, 37, 52.8, 3.4, 'nda') + D('M46 25a9 9 0 1 0 1 9M48 20v7h-7', 'ar')));
def('zamek', cab((c) => c.shelf(33, 'n') + R(31, 14, 14, 11, 'nf', 2) + D('M34 14v-3c0 -5 8 -5 8 0v3', 'nl2')));
def('smazat', cab((c) => R(11.6, 32, 52.8, 3.4, 'nda') + D('M31 14l14 12M45 14l-14 12', 'nl2')));

/* Díly z AI */
def('ai', () => D('M20 20L38 11L56 20V42L38 51L20 42Z', 'nda') + D('M20 20L38 29L56 20M38 29V51', 'nda') + D('M60 6c1 5 2 6 7 7c-5 1 -6 2 -7 7c-1 -5 -2 -6 -7 -7c5 -1 6 -2 7 -7Z', 'nf') + D('M14 8c.7 3 1.3 3.600 4 4c-2.700 .6 -3.300 1 -4 4c-.7 -3 -1.300 -3.400 -4 -4c2.700 -.4 3.300 -1 4 -4Z', 'nf'));
def('podX', () => stul('x')); def('podL', () => stul('lich')); def('podT', () => stul('tubka'));
def('nohaS', () => R(14, 3, 48, 7, 'gf') + noha(38, 10, 1.75));
def('rozeta', () => R(8, 4, 60, 54, 'gf') + Array.from({ length: 8 }, (_, i) => `<ellipse cx="38" cy="18" rx="4.6" ry="9" class="nf" transform="rotate(${i * 45} 38 30)"/>`).join('') + E(38, 30, 5, 5, 'nt'));
def('rimsa', () => { const q = O(10, 55, 0.38); return q.box(0, 0, 0, 104, 56, 100, 'g') + q.box(-3, -3, 100, 110, 60, 6, 'n') + q.box(-7, -7, 106, 118, 66, 6, 'n') + q.box(-11, -11, 112, 126, 72, 5, 'n'); });
def('dilAi', () => stul('tubka', { ox: 4, oy: 56, k: 0.25 }) + D('M62 3c1.200 6 2.400 7 8 8c-5.600 1 -6.800 2 -8 8c-1.200 -6 -2.400 -7 -8 -8c5.600 -1 6.800 -2 8 -8Z', 'nf'));

/* Stůl */
for (const b of ['frame', 'legs', 'pedestal']) def('pod_' + b, () => stul(b));
const topka = (sh) => () => stul('legs', { bn: 'g', tn: 'n', shape: sh });
def('top_rect', topka('rect'));
def('top_round', () => stul('pedestal', { bn: 'g', tn: 'n', shape: 'round' }));
def('top_zaob', () => D('M13 28h50c8 0 8 -14 0 -14H22c-8 0 -17 14 -9 14Z', 'nt') + D('M9 25c0 6 3 6 6 6h48c5 0 6 -4 6 -9', 'nl3') + D('M16 31V56M58 31V56M63 28V48', 'legg'));
def('top_vlastni', () => D('M8 28C10 12 28 18 36 14s30 -4 32 6c1 8 -14 8 -20 12s-42 8 -40 -4Z', 'nt') + D('M18 35V56M56 31V54', 'legg') + [[8, 28], [36, 14], [68, 20], [48, 32]].map(([x, y]) => R(x - 1.9, y - 1.9, 3.8, 3.8, 'nod')).join(''));
const prof = (f) => () => f;
def('pr_4040', prof(R(20, 12, 36, 36, 'nf', 2) + R(23.5, 15.5, 29, 29, 'hole', 1)));
def('pr_6030', prof(R(25, 6, 24, 48, 'nf', 2) + R(28.500, 9.500, 17, 41, 'hole', 1)));
def('pr_80', prof(E(38, 30, 25, 25, 'nf') + E(38, 30, 22, 22, 'hole')));

/* Sestava: společné díly */
const kus = (extra, before = '') => () => { const q = O(6, 53, 0.32); const c = (x) => q.box(x, 0, 12, 56, 60, 74, 'g'); return before + c(0) + c(56) + c(112) + extra(q); };
def('sKryci', kus((q) => q.box(0, 0, 86, 168, 60, 8, 'n')));
def('sSokl', () => { const q = O(6, 53, 0.32); return q.box(3, 5, 0, 162, 55, 12, 'n') + [0, 56, 112].map((x) => q.box(x, 0, 12, 56, 60, 74, 'g')).join(''); });
def('sBok', kus((q) => q.box(168, -2, 0, 7, 62, 90, 'n')));
def('sZada', () => { const q = O(6, 53, 0.32); return q.box(0, 62, 0, 168, 7, 106, 'n') + [0, 56, 112].map((x) => q.box(x, 0, 12, 56, 60, 74, 'g')).join(''); });
def('sLista', () => { const q = O(6, 40, 0.32); return [0, 56, 112].map((x) => q.box(x, 0, 6, 56, 36, 78, 'g')).join('') + q.box(0, 0, -4, 168, 5, 10, 'n'); });
def('sedakS', PIC.sedak); def('operakS', PIC.operak);
def('pridatKus', () => { const q = O(6, 53, 0.32); return q.box(0, 0, 8, 56, 60, 78, 'g') + q.box(56, 0, 8, 56, 60, 78, 'g') + q.box(122, 0, 8, 50, 60, 78, 'n'); });
def('sloucitS', () => { const q = O(6, 53, 0.32); return q.box(0, 0, 8, 62, 60, 78, 'g') + q.box(96, 0, 8, 62, 60, 78, 'n') + arr(46, 40, 28, 40, 0); });
def('sestava', () => { const q = O(6, 57, 0.27); return [0, 56, 112].map((x) => q.box(x, 0, 6, 56, 60, 62, 'g')).join('') + q.box(-2, -3, 68, 172, 65, 6, 'n') + [0, 56, 112].map((x) => q.box(x, 30, 112, 56, 34, 62, 'g')).join(''); });

/* Druhy nábytku (nový kus, šablony) – celé šedé, modrá jen u vybraného */
const druh = (f, o = {}) => cab(f, { y0: 2, y1: 57, ...o });
const dv = (x0, y0, x1, y1, h) => R(x0, y0, x1 - x0, y1 - y0, 'gf') + (h ? R(h === 'l' ? x0 + 2.2 : x1 - 3.8, (y0 + y1) / 2 - 4, 1.6, 8, 'hn2') : R((x0 + x1) / 2 - 5, (y0 + y1) / 2 - 0.8, 10, 1.6, 'hn2'));
def('d_prazdny', druh(() => '', { x0: 18, x1: 58 }));
def('d_satni', druh((c) => c.post(38, 'g') + c.shelf(12, 'g') + hanger(23, 17, 0.8) + hanger(30, 17, 0.8) + L(c.a + 2, 16.500, 36, 16.500, 'rodg') + c.shelf(26, 'g', 39.300) + c.shelf(38, 'g', 39.300), { x0: 14, x1: 62 }));
def('d_dvirka', () => R(18, 2, 40, 55, 'gf') + dv(18, 2, 37.500, 53, 'r') + dv(38.500, 2, 58, 53, 'l') + L(1, 57, 75, 57, 'flr'));
def('d_komoda', () => { const q = O(10, 56, 0.4); let s = q.box(0, 0, 0, 112, 46, 84, 'g'); [0, 1, 2].forEach((i) => (s += R(11, 24 + i * 10.6, 43, 9.4, 'gf') + R(27, 28 + i * 10.6, 11, 1.6, 'hn2'))); return s; });
def('d_kuchS', () => { const q = O(12, 55, 0.4); return q.box(4, 6, 0, 92, 44, 12, 'gd') + q.box(0, 0, 12, 100, 50, 72, 'g') + R(12.6, 22, 39, 9, 'gf') + R(12.600, 31.600, 39, 18, 'gf') + R(27, 25.500, 10, 1.6, 'hn2') + R(27, 35, 10, 1.6, 'hn2'); });
def('d_drez', () => { const q = O(12, 55, 0.4); return q.box(4, 6, 0, 92, 44, 12, 'gd') + q.box(0, 0, 12, 100, 50, 72, 'g') + dv(12.600, 22, 31.700, 49.600, 'r') + dv(32.300, 22, 51.400, 49.600, 'l') + D(`M34 ${15}v-8c0 -4 -7 -4 -7 0v2`, 'legg'); });
def('d_kuchH', () => { const q = O(10, 42, 0.4); return R(0, 0, 76, 60, 'wall') + q.box(0, 0, 0, 104, 34, 74, 'g') + dv(10.600, 13, 30.500, 41.500, 'r') + dv(31.100, 13, 51, 41.500, 'l'); });
def('d_podkrovi', () => sikma('')());
def('d_regal', druh((c) => c.shelf(14, 'g') + c.shelf(27, 'g') + c.shelf(40, 'g'), { x0: 20, x1: 56 }));
def('d_policeK', () => zed([22, 50].map((x) => D(`M${x} 26v18M${x} 28l-9 6`, 'legg')).join('') + naZdi(26, 'g')));
def('d_policeP', () => zed(naZdi(34, 'g') + D('M12 50h44', 'th')));
def('d_satniD', () => R(14, 2, 48, 55, 'gf') + R(20, 8, 16, 34, 'gla') + [44, 52].map((x) => D(`M${x} 14v6c0 4 -5 4 -5 0`, 'legg')).join('') + L(1, 57, 75, 57, 'flr'));
def('d_stul', () => stul('frame', { bn: 'g' })); def('d_stulJ', () => stul('legs', { bn: 'g', W: 176, k: 0.27 }));
def('d_stulK', () => stul('pedestal', { bn: 'g', shape: 'round' })); def('d_stolek', () => stul('frame', { bn: 'g', H: 54, oy: 48 }));
def('d_lavice', () => lavice('svisle'));
def('d_zidle', () => { const q = O(20, 56, 0.42); return q.box(4, 40, 0, 5, 5, 96, 'g') + q.box(58, 40, 0, 5, 5, 96, 'g') + q.box(9, 41, 58, 49, 3, 34, 'g') + q.box(4, 2, 0, 5, 5, 44, 'g') + q.box(58, 2, 0, 5, 5, 44, 'g') + q.box(0, 0, 44, 67, 48, 6, 'g'); });
def('d_predmety', () => { const q = O(6, 50, 0.4); return q.box(0, 0, 0, 40, 40, 40, 'g') + E(...q.p(84, 20, 24), 9, 9, 'gf') + R(q.p(84, 0, 0)[0] + 3, q.p(0, 0, 14)[1], 2, 8, 'gf') + q.box(118, 0, 0, 26, 26, 74, 'g'); });
def('d_pult', PIC.navstev); def('d_deska', PIC.deskaVol); def('d_sestava', PIC.sestava);
def('d_atyp', () => R(6, 5, 64, 50, 'gf', 3) + [[11, 10], [31, 10], [51, 10], [11, 32], [31, 32], [51, 32]].map(([x, y], i) => R(x, y, 14, 18, i === 1 ? 'nf' : 'gt', 1)).join(''));
def('d_vestavna', () => R(4, 3, 68, 53, 'gf') + [20.700, 37.700, 54.700].map((x) => L(x, 3, x, 53, 'th')).join('') + D('M4 53H72', 'th') + L(1, 56, 75, 56, 'flr'));

/* Nastavit: řádky */
def('rozmery', () => { const q = O(18, 48, 0.34); return q.box(0, 0, 0, 96, 60, 118, 'g') + D('M18 54H50.600M15 57l6 -6M47.600 57l6 -6M12 48V8M9 51l6 -6M9 11l6 -6', 'dm'); });
def('materialy', cab(() => R(9.6, 3.6, 56.8, 51.8, 'nb') + D('M10 16C24 12 30 22 44 17s18 0 22 -2M10 26c14 -4 20 6 34 1s18 0 22 -2M10 36c14 -4 20 6 34 1s18 0 22 -2M10 46c14 -4 20 6 34 1s18 0 22 -2', 'nl')));
def('oznaceni', () => R(14, 4, 34, 52, 'gf') + E(54, 20, 15, 15, 'nf') + T(54, 24.4, 'A20', 'txw'));
def('poloha', () => R(2, 2, 72, 7, 'wall') + R(2, 2, 7, 56, 'wall') + D('M9 58V9H74', 'gl') + R(26, 9, 32, 20, 'nt') + D('M9 38H26M9 35v6M26 35v6', 'dm') + D('M52 46a12 12 0 0 1 -20 0M32 52v-6h6', 'ar'));
def('pole', () => calo('svisle', 6, 14, 19, 32, 0.8) + calo('svisle', 28.500, 14, 19, 32, 0.8) + calo('svisle', 51, 14, 19, 32, 0.8));
def('potah', () => R(8, 8, 60, 44, 'cs', 4) + D('M8 20C24 14 40 30 68 18M8 32C24 26 40 42 68 30M8 44C24 38 40 54 68 42', 'cl'));

const picOf = (name, cls) => pic((PIC[name] || (() => T(38, 32, '?', 'tx')))(), 76, 60, cls);
