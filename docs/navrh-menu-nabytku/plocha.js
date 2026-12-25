/* Kreslicí plocha: skříň, stůl, lavice, sestava a půdorys pro nový kus. Měřítko 1 bod = 5 mm. */
const MM = 5;
const SK = { x: 120, y: 30, w: 360, h: 450, t: 3.6, so: 16 };
function novaSkrin() {
  const { x, y, w, h, t, so } = SK, b = y + h - so - t, top = y + t, l = x + t, r = x + w - t, p1 = 250, p2 = 368;
  return {
    desky: [
      { id: 'bokL', k: 'bok', n: 'Levý bok', x, y, w: t, h: h }, { id: 'bokP', k: 'bok', n: 'Pravý bok', x: r, y, w: t, h: h },
      { id: 'strop', k: 'police', n: 'Strop', x: l, y, w: r - l, h: t }, { id: 'dno', k: 'police', n: 'Dno', x: l, y: b, w: r - l, h: t },
      { id: 'p1', k: 'pricka', n: 'Příčka 1', x: p1, y: top, w: t, h: b - top }, { id: 'p2', k: 'pricka', n: 'Příčka 2', x: p2, y: top, w: t, h: b - top },
      { id: 'h1', k: 'police', n: 'Pevná police', x: l, y: 95, w: p1 - l, h: t }, { id: 'h3', k: 'police', n: 'Pevná police', x: p2 + t, y: 330, w: r - p2 - t, h: t },
      ...[95, 168, 241, 314, 387].map((q, i) => ({ id: 'm' + i, k: 'police', n: 'Police ' + (i + 1), x: p1 + t, y: q, w: p2 - p1 - t, h: t })),
    ],
    bunky: [
      [l, top, p1, 95], [l, 95 + t, p1, b], ...[top, 95 + t, 168 + t, 241 + t, 314 + t, 387 + t].map((q, i) => [p1 + t, q, p2, [95, 168, 241, 314, 387, b][i]]),
      [p2 + t, top, r, 330], [p2 + t, 330 + t, r, b],
    ].map(([x0, y0, x1, y1], i) => ({ id: 'c' + i, x0, y0, x1, y1 })),
    tyce: [{ id: 't1', x0: l, x1: p1, y: 111 }, { id: 't2', x0: p2 + t, x1: r, y: 49 }],
    cela: [{ id: 'z', druh: 'Z', x0: p2 + t, y0: 330 + t, x1: r, y1: b }],
    body: [],
  };
}
let M = novaSkrin(), POS = null, NOVE = 0;
const rc = (o, c, ex = '') => `<rect x="${n1(o.x)}" y="${n1(o.y)}" width="${n1(o.w)}" height="${n1(o.h)}" class="${c}" ${ex}/>`;
const kotaH = (x0, x1, y, txt, c = '') => D(`M${n1(x0)} ${y}H${n1(x1)}M${n1(x0)} ${y - 8}V${y + 5}M${n1(x1)} ${y - 8}V${y + 5}M${n1(x0 - 3)} ${y + 3}l6 -6M${n1(x1 - 3)} ${y + 3}l6 -6`, 'kt ' + c) + T((x0 + x1) / 2, y - 5, txt, 'ktt ' + c);
const kotaV = (y0, y1, x, txt, c = '') => D(`M${x} ${n1(y0)}V${n1(y1)}M${x - 5} ${n1(y0)}H${x + 8}M${x - 5} ${n1(y1)}H${x + 8}M${x - 3} ${n1(y0 + 3)}l6 -6M${x - 3} ${n1(y1 + 3)}l6 -6`, 'kt ' + c) + `<text x="${x - 6}" y="${n1((y0 + y1) / 2)}" text-anchor="middle" class="ktt ${c}" transform="rotate(-90 ${x - 6} ${n1((y0 + y1) / 2)})">${txt}</text>`;
const mm = (v) => String(Math.round(v * MM)).replace(/\B(?=(\d{3})+$)/g, ' ');

function celoKresba(c, cls) {
  const g = 0.8, x = c.x0 - 1.4 + g, y = c.y0 - 1.4 + g, w = c.x1 - c.x0 + 2.8 - 2 * g, h = c.y1 - c.y0 + 2.8 - 2 * g;
  const box = (a, b, d, e) => rc({ x: a, y: b, w: d, h: e }, cls), dash = (d) => D(d, 'hd'), knob = (a, b, d, e) => rc({ x: a, y: b, w: d, h: e }, 'hn2');
  if (c.druh === 'Z' || c.druh === 'ZN') {
    const v = c.druh === 'Z' ? [1, 1, 1] : [1, 1, 2.2], s = v.reduce((a, b) => a + b); let q = y;
    return v.map((k) => { const e = (h * k) / s, o = box(x, q, w, e - 1) + knob(x + w / 2 - 10, q + 6, 20, 2); q += e; return o; }).join('');
  }
  if (c.druh === 'L') return box(x, y, w, h) + dash(`M${x + w} ${y}L${x} ${y + h / 2}L${x + w} ${y + h}`) + knob(x + w - 5, y + h / 2 - 9, 2, 18);
  if (c.druh === 'P') return box(x, y, w, h) + dash(`M${x} ${y}L${x + w} ${y + h / 2}L${x} ${y + h}`) + knob(x + 3, y + h / 2 - 9, 2, 18);
  if (c.druh === 'PAR') return celoKresba({ ...c, druh: 'L', x1: (c.x0 + c.x1) / 2 - 1.4 }, cls) + celoKresba({ ...c, druh: 'P', x0: (c.x0 + c.x1) / 2 + 1.4 }, cls);
  if (c.druh === 'N') return box(x, y, w, h) + dash(`M${x} ${y + h}L${x + w / 2} ${y}L${x + w} ${y + h}`) + knob(x + w / 2 - 10, y + h - 6, 20, 2);
  if (c.druh === 'D') return box(x, y, w, h) + dash(`M${x} ${y}L${x + w / 2} ${y + h}L${x + w} ${y}`) + knob(x + w / 2 - 10, y + 4, 20, 2);
  if (c.druh === '2') return celoKresba({ ...c, druh: 'L', y1: (c.y0 + c.y1) / 2 - 1.4 }, cls) + celoKresba({ ...c, druh: 'L', y0: (c.y0 + c.y1) / 2 + 1.4 }, cls);
  return c.druh === '0' ? '' : box(x, y, w, h);
}
const ramena = (t, a, n = Math.max(2, Math.floor((t.x1 - t.x0) / 17))) => Array.from({ length: n }, (_, i) => hanger(t.x0 + ((t.x1 - t.x0) * (i + 1)) / (n + 1), t.y + 1.5, a)).join('');
const tycKr = (t, c) => ramena(t, 1.35) + rc({ x: t.x0, y: t.y - 3, w: t.x1 - t.x0, h: 6 }, c, `data-s="tyc:${t.id}"`) + rc({ x: t.x0, y: t.y - 9, w: t.x1 - t.x0, h: 18 }, 'bunka klik', `data-s="tyc:${t.id}"`);
const obsahuje = (c, p) => p && p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1;

/** Kam nástroj dopadne: vrátí kresbu ducha a funkci, která ho položí. */
function duch(g, p) {
  const t = SK.t, c = M.bunky.find((q) => obsahuje(q, p));
  if (!p) return null;
  if (g.startsWith('celo:')) { const f = c && { id: 'f' + NOVE, druh: g.slice(5), ...pick(c) }; return f && { k: celoKresba(f, 'duch') || rc(rec(c), 'duch'), hotovo: () => { M.cela = M.cela.filter((q) => q.x0 !== c.x0 || q.y0 !== c.y0); if (f.druh !== '0') M.cela.push(f); return ['celo', f.id]; } }; }
  const deska = (o, n, k, split) => ({ k: rc(o, 'duch') + (k === 'pricka' ? kotaH(c.x0, o.x, Math.min(c.y1 - 12, p.y + 30), mm(o.x - c.x0), 'akt') + kotaH(o.x + t, c.x1, Math.min(c.y1 - 12, p.y + 30), mm(c.x1 - o.x - t), 'akt') : kotaV(o.y + t, c.y1, Math.min(c.x1 - 12, p.x + 34), mm(c.y1 - o.y - t), 'akt')),
    hotovo: () => { const id = 'n' + NOVE++; M.desky.push({ id, k, n, ...o }); if (split) { M.bunky = M.bunky.filter((q) => q !== c); split.forEach((q, i) => M.bunky.push({ id: id + i, x0: q[0], y0: q[1], x1: q[2], y1: q[3] })); } return [k, id]; } });
  if (!c) return null;
  const vod = (n) => { const y = Math.min(c.y1 - 8, Math.max(c.y0 + 5, p.y)); return deska({ x: c.x0, y, w: c.x1 - c.x0, h: t }, n, 'police', [[c.x0, c.y0, c.x1, y], [c.x0, y + t, c.x1, c.y1]]); };
  if (g === 'h') return vod('Police');
  if (g === 'v3') {
    const n = S.v.vice || 2, w = (c.x1 - c.x0 - n * t) / (n + 1), o = Array.from({ length: n }, (_, i) => ({ x: c.x0 + w * (i + 1) + t * i, y: c.y0, w: t, h: c.y1 - c.y0 }));
    return { k: o.map((q) => rc(q, 'duch')).join('') + kotaH(c.x0, c.x0 + w, Math.min(c.y1 - 12, p.y), mm(w), 'akt'), hotovo: () => { M.bunky = M.bunky.filter((q) => q !== c); let id; for (let i = 0; i <= n; i++) { const x0 = c.x0 + i * (w + t); M.bunky.push({ id: 'b' + NOVE++, x0, y0: c.y0, x1: x0 + w, y1: c.y1 }); if (o[i]) { id = 'n' + NOVE++; M.desky.push({ id, k: 'pricka', n: 'Příčka', ...o[i] }); } } return ['pricka', id]; } };
  }
  if (g === 'v') { const x = Math.min(c.x1 - 8, Math.max(c.x0 + 5, p.x)); return deska({ x, y: c.y0, w: t, h: c.y1 - c.y0 }, 'Příčka', 'pricka', [[c.x0, c.y0, x, c.y1], [x + t, c.y0, c.x1, c.y1]]); }
  if (g === 'kratka') { const y0 = Math.max(c.y0, c.y1 - 80), o = { x: p.x, y: c.y0, w: t, h: Math.min(80, c.y1 - c.y0) }; return y0 && deska(o, 'Krátká příčka', 'pricka'); }
  if (g === 'cast') { const vlevo = p.x < (c.x0 + c.x1) / 2, w = Math.min(80, (c.x1 - c.x0) * 0.7), y = p.y; return deska({ x: vlevo ? c.x0 : c.x1 - w, y, w, h: t }, 'Krátká police', 'police'); }
  if (g.startsWith('deska')) {
    const sel = M.desky.find((d) => d.id === S.sel?.id && d.k === 'pricka');
    if (sel && g !== 'deska') {
      const y = Math.min(sel.y + sel.h - 8, Math.max(sel.y + 6, p.y));
      const bl = M.bunky.find((q) => Math.abs(q.x1 - sel.x) < 1 && y > q.y0 && y < q.y1), bp = M.bunky.find((q) => Math.abs(q.x0 - sel.x - t) < 1 && y > q.y0 && y < q.y1);
      const kam = [g !== 'deskaP' && bl, g !== 'deskaL' && bp].filter(Boolean);
      if (!kam.length) return null;
      const o = kam.map((q) => ({ x: q.x0, y, w: q.x1 - q.x0, h: t }));
      return { k: o.map((q) => rc(q, 'duch')).join('') + kotaV(y + t, kam[0].y1, kam[0].x0 + 26, mm(kam[0].y1 - y - t), 'akt'), hotovo: () => { let id; o.forEach((q, i) => { id = 'n' + NOVE++; M.desky.push({ id, k: 'police', n: 'Deska k příčce', ...q }); const b = kam[i]; M.bunky = M.bunky.filter((r) => r !== b); M.bunky.push({ id: id + 'a', x0: b.x0, x1: b.x1, y0: b.y0, y1: y }, { id: id + 'b', x0: b.x0, x1: b.x1, y0: y + t, y1: b.y1 }); }); return ['police', id]; } };
    }
    const [dx, dy] = [Math.min(p.x - c.x0, c.x1 - p.x), Math.min(p.y - c.y0, c.y1 - p.y)];
    return dx <= dy ? vod('Deska k ploše') : duch('v', p);
  }
  if (g === 'tyc' || g === 'tyc2' || g === 'tycV') {
    const one = (y) => ({ id: 't' + NOVE++, x0: c.x0, x1: c.x1, y }), y = Math.min(c.y1 - 20, Math.max(c.y0 + 12, p.y));
    const l = g === 'tyc' ? [one(y)] : g === 'tycV' ? [one(c.y0 + 8)] : [one(c.y0 + 12), one((c.y0 + c.y1) / 2)];
    return { k: l.map((q) => tycKr(q, 'duch')).join('') + (g === 'tyc' ? kotaV(l[0].y, c.y1, c.x0 + 22, mm(c.y1 - l[0].y), 'akt') : ''), hotovo: () => { M.tyce.push(...l); return ['tyc', l[0].id]; } };
  }
  if (g === 'zdvoj') { const d = M.desky.filter((q) => q.k === 'pricka').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0], o = { x: d.x + t + 0.4, y: d.y, w: t, h: d.h }; return { k: rc(o, 'duch'), hotovo: () => { const id = 'n' + NOVE++; M.desky.push({ id, k: 'pricka', n: 'Zdvojení příčky', ...o }); return ['pricka', id]; } }; }
  return null;
}
const pick = (c) => ({ x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 });
const rec = (c) => ({ x: c.x0, y: c.y0, w: c.x1 - c.x0, h: c.y1 - c.y0 });
/** Bodový prvek (kování, spotřebič, výřez): značka s názvem na místě kliknutí. */
const bodKr = (b, c) => E(b.x, b.y, 6, 6, c) + `<g transform="translate(${n1(b.x + 11)} ${n1(b.y - 11)})"><rect width="${b.n.length * 6.3 + 14}" height="21" rx="5" class="${c}"/><text x="7" y="14.5" class="ktt" style="fill:var(--ink)">${b.n}</text></g>`;

function skrin() {
  const { x, y, w, h, so, t } = SK, s = S.sel, on = (k, id) => s && s.k === k && s.id === id;
  let o = D(`M40 ${y + h}H560`, 'gl') + rc({ x, y, w, h: h - so }, 'gf') + rc({ x: x + t, y: y + h - so, w: w - 2 * t, h: so }, 'gt', '');
  o += M.bunky.map((c) => rc(rec(c), 'bunka klik' + (on('prihradka', c.id) ? ' on' : ''), `data-s="prihradka:${c.id}"`)).join('');
  o += M.tyce.map((q) => tycKr(q, on('tyc', q.id) ? 'vyb klik' : 'gb klik')).join('');
  o += M.desky.map((d) => rc(d, on(d.k, d.id) ? 'vyb' : 'gs') + rc({ x: d.x - (d.w < 5 ? 3 : 0), y: d.y - (d.h < 5 ? 3 : 0), w: d.w < 5 ? d.w + 6 : d.w, h: d.h < 5 ? d.h + 6 : d.h }, 'bunka klik', `data-s="${d.k}:${d.id}"`)).join('');
  o += M.cela.map((c) => `<g class="klik" data-s="celo:${c.id}">${celoKresba(c, on('celo', c.id) ? 'vyb klik' : 'gf klik')}</g>`).join('');
  o += M.body.map((b) => bodKr(b, 'nf')).join('');
  const d = s && M.desky.find((q) => q.id === s.id), ty = s && M.tyce.find((q) => q.id === s.id);
  if (d?.k === 'pricka' && d.y < 40) o += kotaH(x + t, d.x, y + h - 48, mm(d.x - x - t), 'akt');
  if (d?.k === 'police') o += kotaV(d.y + t, y + h, d.x + 20, mm(y + h - d.y - t), 'akt');
  if (ty) o += kotaV(ty.y, y + h - so - t, ty.x0 + 22, mm(y + h - so - t - ty.y), 'akt');
  o += kotaH(x, 250, y + h + 26, '650') + kotaH(250, 371.6, y + h + 26, '608') + kotaH(371.6, x + w, y + h + 26, '542') + kotaH(x, x + w, y + h + 52, '1 800') + kotaV(y, y + h, x - 26, '2 250');
  if (S.arm && POS) {
    const g = F[S.arm]?.[2] || '.', q = g[0] === '.' ? null : duch(g, POS);
    if (q) o += `<g pointer-events="none">${q.k}</g>`;
    else if (g[0] === '.') o += `<g pointer-events="none">${bodKr({ ...POS, n: F[S.arm][0] }, 'duch')}</g>`;
  }
  return ['0 0 600 550', o];
}

/* Skříň s čely: ruční umístění dílu z AI */
const DV = [{ x: 121, y: 31, w: 178, h: 402 }, { x: 301, y: 31, w: 178, h: 402 }];
function dilKr(id, cx, cy, w, h, rot, zrc, cls = '') {
  const g = (s) => `<g class="${cls}" transform="translate(${n1(cx)} ${n1(cy)}) rotate(${rot}) scale(${zrc ? -1 : 1} 1)">${s}</g>`;
  if (id === 'rozeta') return g(Array.from({ length: 8 }, (_, i) => `<ellipse cx="0" cy="${n1(-h * 0.31)}" rx="${n1(w * 0.12)}" ry="${n1(h * 0.19)}" class="nf" transform="rotate(${i * 45})"/>`).join('') + `<circle r="${n1(w * 0.13)}" class="nt"/>`);
  if (id === 'uch_t') return g(D(`M0 ${-h / 2}c${w * 1.4} 4 ${w * 1.4} ${h - 4} 0 ${h}`, 'tube') + `<circle cy="${-h / 2}" r="3" class="nf"/><circle cy="${h / 2}" r="3" class="nf"/>`);
  if (id === 'uch_k') return g(R(-w / 2, -h / 2, w, h, 'nf', 2));
  if (id === 'ca_u') return g(calo('usak', -w / 2, -h / 2, w, h, 2));
  if (id === 'nohaS') return g(`<g transform="translate(-38 ${-h / 2 - 32}) scale(1)">${noha(38, 32, 1.1)}</g>`);
  if (id === 'rimsa') return g(R(-w / 2, -h / 2, w, h / 3, 'nf') + R(-w / 2 + 4, -h / 6, w - 8, h / 3, 'nt') + R(-w / 2 + 8, h / 6, w - 16, h / 3, 'ns'));
  return g(R(-w / 2, -h / 2, w, h, 'nda'));
}
/** Plochy, na které teď díl sedá: křídla dveří, nebo jedna deska rozvinutá čelem k nám. */
function plochy() {
  if (S.host === 'dvere') return DV;
  const [, w, h] = NOSIC[S.host];
  return [{ x: 300 - w / MM / 2, y: 255 - h / MM / 2, w: w / MM, h: h / MM }];
}
/* Čalouněný panel: samostatný kus, sl × poc polí s mezerou mez; p.x, p.y = střed celé skupiny. */
const polePan = (a) => { const [w, h] = a.rot % 180 === 90 ? [a.h, a.w] : [a.w, a.h]; return [w / MM, h / MM]; };
const celek = (a) => { const [w, h] = polePan(a), m = a.mez / MM; return [a.sl * w + (a.sl - 1) * m, a.poc * h + (a.poc - 1) * m]; };
/** Drží skupinu uvnitř desky; co je větší než deska, sedne na její střed. */
const vejdi = (a, d, x, y) => { const [W, H] = celek(a), v = (c, o, D0, L0) => (L0 >= D0 ? o + D0 / 2 : Math.min(o + D0 - L0 / 2, Math.max(o + L0 / 2, c))); return { d, x: v(x, d.x, d.w, W), y: v(y, d.y, d.h, H) }; };
const vejdeSe = (a, d) => { const [w, h] = polePan(a), m = a.mez / MM; return [Math.max(1, Math.floor((d.w + m + 0.01) / (w + m))), Math.max(1, Math.floor((d.h + m + 0.01) / (h + m)))]; };
/** Změna počtu nebo míry: levý horní roh skupiny zůstane, kde je. */
const zmenPan = (a, f) => { const p = a.p, [W, H] = p ? celek(a) : [], x = p && p.x - W / 2, y = p && p.y - H / 2; f(a); if (p) { const [w, h] = celek(a); a.p = vejdi(a, p.d, x + w / 2, y + h / 2); } };
/** Na menší desce skupina ubere pole, aby nepřečnívala. */
const zmensi = (a) => { const [sl, r] = vejdeSe(a, plochy()[0]); a.sl = Math.min(a.sl, sl); a.poc = Math.min(a.poc, r); };
const sousedi = (d) => S.hot.filter((q) => q.id === 'panel' && q.host === S.host && q.strana === S.strana && q.p.d.x === d.x);
function prichytPanel(a, d, p) {
  const [W, H] = celek(a), tx = [d.x + W / 2, d.x + d.w / 2, d.x + d.w - W / 2], ty = [d.y + H / 2, d.y + d.h / 2, d.y + d.h - H / 2];
  for (const q of sousedi(d)) { const [w, h] = celek(q); tx.push(q.p.x, q.p.x - (w + W) / 2, q.p.x + (w + W) / 2); ty.push(q.p.y, q.p.y - (h + H) / 2, q.p.y + (h + H) / 2); }
  const near = (v, l) => { const b = l.reduce((m, c) => (Math.abs(c - v) < Math.abs(m - v) ? c : m)); return Math.abs(b - v) < 11 ? b : v; };
  const x = near(p.x, tx), y = near(p.y, ty);
  return { ...vejdi(a, d, x, y), lx: x !== p.x, ly: y !== p.y };
}
function panKr(a, p, osaX, akt, kde = '') {
  const [W, H] = celek(a), [w, h] = polePan(a), m = a.mez / MM, l = p.x - W / 2, t = p.y - H / 2;
  let r = '';
  const sit = (cx, zr) => { for (let i = 0; i < a.sl; i++) for (let j = 0; j < a.poc; j++) r += `<g transform="translate(${n1(cx - W / 2 + i * (w + m) + w / 2)} ${n1(t + j * (h + m) + h / 2)}) rotate(${zr ? -a.rot : a.rot})">${calo(a.vz.slice(3), -a.w / MM / 2, -a.h / MM / 2, a.w / MM, a.h / MM, 1.7)}</g>`; };
  sit(p.x);
  const mx = 2 * osaX - p.x;
  if (a.sym && Math.abs(mx - p.x) >= W - 0.5) sit(mx, 1);
  r = `<g class="${akt ? '' : 'seda'}"${kde ? ` data-s="panel:${kde}"` : ''}>${r}</g>`;
  if (!akt) return r;
  if (p.lx) r += D(`M${n1(p.x)} ${p.d.y}V${p.d.y + p.d.h}`, 'hd');
  if (p.ly) r += D(`M${p.d.x} ${n1(p.y)}H${p.d.x + p.d.w}`, 'hd');
  if (l - p.d.x > 1) r += kotaH(p.d.x, l, n1(Math.min(p.d.y + p.d.h - 8, t + H + 22)), mm(l - p.d.x), 'akt') + D(`M${n1(l)} ${n1(t + H)}v14`, 'hd');
  if (t - p.d.y > 1) r += kotaV(p.d.y, t, n1(p.x), mm(t - p.d.y), 'akt');
  return r;
}
function prichyt(p) {
  const l = plochy(), d = l.find((q) => p.x < q.x + q.w) || l[l.length - 1];
  if (S.dil.id === 'panel') return prichytPanel(S.dil, d, p);
  const near = (v, l) => l.reduce((a, b) => (Math.abs(b - v) < 9 ? b : a), v);
  const x = Math.min(d.x + d.w - 8, Math.max(d.x + 8, p.x)), y = Math.min(d.y + d.h - 8, Math.max(d.y + 8, p.y));
  return { d, x: near(x, [d.x + d.w / 2]), y: near(y, [d.y + d.h / 2, d.y + 60]) };
}
function skrinDil() {
  const { x, y, w, h, so } = SK, a = S.dil, dl = DILY.find((q) => q[0] === a.id);
  const dv = S.host === 'dvere', pl = plochy()[0], osaX = dv ? x + w / 2 : pl.x + pl.w / 2;
  let o = '';
  if (dv) o = D(`M40 ${y + h}H560`, 'gl') + rc({ x, y, w, h: h - so - 30 }, 'gf') + rc({ x: x + 4, y: y + h - so - 30, w: w - 8, h: so + 30 }, 'gt');
  else {
    const [n, , , st] = NOSIC[S.host], svis = pl.h > pl.w, vp = /bokL$|^p1$/.test(S.host) ? !S.strana : !!S.strana, hx = vp ? pl.x + pl.w + 16 : pl.x - 8;
    const str = `${st[S.strana || 0].toLowerCase()} strana`;
    if (S.host === 'zed') o = rc(pl, 'gf') + D(`M${pl.x - 24} ${pl.y + pl.h}h${pl.w + 48}`, 'gl') + rc({ x: pl.x + pl.w - 200, y: pl.y + pl.h - 180, w: 200, h: 180 }, 'gt') + T(pl.x + pl.w - 100, pl.y + pl.h - 84, 'Komoda S02', 'ktt') + T(300, pl.y - 10, 'Stěna místnosti', 'ktt');
    else if (S.host === 'zada') o = rc(pl, 'gf') + T(300, pl.y - 10, `Záda, ${str}`, 'ktt') + [0.36, 0.7].map((q) => D(`M${pl.x + pl.w * q} ${pl.y}v${pl.h}`, 'hd')).join('');
    else o = rc(pl, 'gf') + T(300, pl.y - 10, `${S.host.startsWith('k2') ? 'Komoda S02: ' : ''}${S.host.startsWith('k2') ? n.toLowerCase() : n}, ${str}`, 'ktt') + (svis ? [0.17, 0.5, 0.76].map((q) => D(`M${pl.x} ${pl.y + pl.h * q}h${pl.w}`, 'hd')).join('') + `<text x="${hx}" y="${pl.y + pl.h / 2}" transform="rotate(-90 ${hx} ${pl.y + pl.h / 2})" text-anchor="middle" class="ktt">přední hrana</text>` : T(300, pl.y + pl.h + 18, 'přední hrana', 'ktt'));
  }
  if (dv) o += DV.map((q) => rc(q, 'gf') + rc({ x: q.x + 22, y: q.y + 22, w: q.w - 44, h: q.h - 44 }, 'gt')).join('') + rc({ x: 292, y: 215, w: 2.4, h: 36 }, 'hn2') + rc({ x: 305.600, y: 215, w: 2.4, h: 36 }, 'hn2');
  for (const [i, q] of S.hot.entries()) if (q.host === S.host && q.strana === S.strana) o += q.id === 'panel' ? panKr(q, q.p, osaX, 0, S.arm ? '' : i) : '';
  const kr = (p, cls) => {
    if (a.id === 'panel') return `<g class="${cls}">${panKr(a, p, osaX, 1, S.arm ? '' : 'd')}</g>`;
    const [dw, dh] = [a.w / MM, a.h / MM], sp = a.roz / MM, n = a.poc;
    let r = '';
    for (let i = 0; i < n; i++) r += dilKr(a.id, p.x, p.y + (i - (n - 1) / 2) * sp, dw, dh, a.rot, a.zrc, cls);
    if (a.sym) { const mx = 2 * osaX - p.x; if (Math.abs(mx - p.x) > 2) for (let i = 0; i < n; i++) r += dilKr(a.id, mx, p.y + (i - (n - 1) / 2) * sp, dw, dh, -a.rot, !a.zrc, cls); }
    const top = p.y - ((n - 1) * sp) / 2;
    return r + D(`M${n1(p.x)} ${p.d.y}V${p.d.y + p.d.h}`, 'hd') + kotaH(p.d.x, p.x, Math.min(p.d.y + p.d.h - 10, p.y + 60 + ((n - 1) * sp) / 2), mm(p.x - p.d.x), 'akt') + kotaV(p.d.y, top, p.d.x + 20, mm(top - p.d.y), 'akt');
  };
  if (S.arm === 'ai' && POS) o += `<g pointer-events="none">${rc(prichyt(POS).d, 'bunka on')}${kr(prichyt(POS), 'poloduch')}</g>`;
  else if (a.p) o += kr(a.p, '');
  o += dv ? kotaH(x, x + w, y + h + 34, '1 800') + kotaV(y, y + h, x - 26, '2 250') : kotaH(pl.x, pl.x + pl.w, pl.y + pl.h + 44, mm(pl.w)) + kotaV(pl.y, pl.y + pl.h, pl.x - 34, mm(pl.h));
  return [S.host === 'zed' ? '-70 -40 740 640' : '0 0 600 550', o, dl];
}

/* Mezera mezi dvěma kusy: dětská stěna ze tří skříněk. Míry v cm, šikmý pohled jako u lavice. */
const MODULY = [['Skříňka s dvířky', 0, 60, 'P'], ['Zásuvky', 165, 50, 'Z'], ['Regál', 285, 50, 'R']], MH = 150, MD = 45;
const MEZERY = [[60, 105], [215, 70]], MQ = [18, 352, 1.6];
/** Do které mezery ukazuje kurzor (−1 = do žádné). */
const kteraMez = (p) => (p ? MEZERY.findIndex(([x, w]) => (p.x - MQ[0]) / MQ[2] > x && (p.x - MQ[0]) / MQ[2] < x + w) : -1);
const sirkaMez = (m) => m.w || MEZERY[m.g][1] * 10;
const meziNovy = (k, g) => { const s = S.mezi.find((q) => q.g === g && q.k === 'sedakMezi'); return { id: 'm' + NOVE++, k, g, vz: S.v.vzor, n: 1, w: 0, t: 60, hl: 450, v: k === 'sedakMezi' ? 420 : s ? s.v : 420, vy: 600, dd: 0 }; };
function vzorSedu(q, z, x, w, zz, d) {
  const ln = (a, b) => q.ln([x + a[0], a[1], zz], [x + b[0], b[1], zz], 'cl'), n = Math.max(2, Math.round(w / 14)), r = [];
  if (/svisle|ctverce/.test(z) && z !== 'kosoctverce') for (let i = 1; i < n; i++) r.push(ln([(w * i) / n, 0], [(w * i) / n, d]));
  if (z === 'vodorovne' || z === 'ctverce') for (const j of [0.33, 0.66]) r.push(ln([0, d * j], [w, d * j]));
  if (z === 'kosoctverce') for (let i = 0; i < n; i++) for (const j of [0, 0.5]) { const a = (w * i) / n, b = (w * (i + 1)) / n; r.push(ln([a, d * j], [b, d * (j + 0.5)]) + ln([b, d * j], [a, d * (j + 0.5)])); }
  if (z === 'lem') r.push(ln([3, 4], [w - 3, 4]) + ln([w - 3, 4], [w - 3, d - 4]) + ln([w - 3, d - 4], [3, d - 4]) + ln([3, d - 4], [3, 4]));
  return r.join('');
}
function meziKr(q, m) {
  const [x0, sir] = MEZERY[m.g], W = sirkaMez(m) / 10, x = x0 + (sir - W) / 2, t = m.t / 10, f = W / m.n, z = m.vz.slice(3);
  let r = '';
  for (let i = 0; i < m.n; i++) {
    const a = x + i * f + 0.3, w = f - 0.6;
    if (m.k === 'sedakMezi') { const d = m.hl / 10, v = m.v / 10; r += (i || m.dd ? '' : q.box(x, 0, v - t - 1.8, W, d, 1.8, 'n')) + q.box(a, 0, v - t, w, d, t, 'c') + vzorSedu(q, z, a, w, v, d); }
    else { const b = m.v / 10, h = m.vy / 10, y = MD - t; r += q.box(a, y, b, w, t, h, 'c') + calo(z, ...q.p(a, y, b + h), w * MQ[2], h * MQ[2], 1.6); }
  }
  return r;
}
function mezera() {
  const q = O(...MQ), s = S.sel?.k === 'mezi' && S.mezi.find((m) => m.id === S.sel.id), g = F[S.arm]?.[2] === 'mezi' ? kteraMez(POS) : -1, k = MQ[2];
  const nove = g < 0 ? null : meziNovy(S.arm, g);
  const skr = ([, x, w, d]) => {
    const [ax, ay] = q.p(x, 0, MH), r = { x0: ax + 2, y0: ay + 2, x1: ax + w * k - 2, y1: MQ[1] - 14 }, st = (ay + MQ[1]) / 2;
    return q.box(x, 0, 0, w, MD, MH, 'g') + (d === 'Z' ? celoKresba({ ...r, y0: st, druh: 'Z' }, 'gf') + rc({ x: r.x0 + 3, y: r.y0 + 2, w: w * k - 10, h: st - r.y0 - 6 }, 'gt') : d === 'P' ? celoKresba({ ...r, druh: 'P' }, 'gf') + `<g class="seda">${calo('hladke', ax + w * k / 2 - 30, ay + 26, 60, 60, 1.4)}</g>` : [0, 1, 2, 3].map((i) => rc({ x: r.x0 + 3, y: r.y0 + 2 + i * 55, w: w * k - 10, h: 50 }, 'gt')).join(''));
  };
  let o = D(`M6 ${MQ[1]}H594`, 'gl');
  MODULY.forEach((m, i) => {
    o += skr(m);
    const [x, w] = MEZERY[i] || [];
    if (!w) return;
    if (S.arm && g === i) o += rc({ x: q.p(x, 0, 0)[0], y: q.p(0, 0, MH)[1], w: w * k, h: MH * k }, 'bunka on', 'pointer-events="none"');
    for (const kk of ['operakMezi', 'sedakMezi']) for (const m2 of [...S.mezi, ...(nove && !S.mezi.some((z) => z.g === g && z.k === S.arm) ? [nove] : [])]) if (m2.g === i && m2.k === kk) o += `<g class="${m2 === nove ? 'poloduch' : m2 === s ? '' : 'seda'} klik"${m2 === nove ? ' pointer-events="none"' : ` data-s="mezi:${m2.id}"`}>${meziKr(q, m2)}</g>`;
  });
  const a = nove || s;
  if (a) {
    const [x] = MEZERY[a.g], hl = a.k === 'sedakMezi' ? 0 : MD - a.t / 10, X = q.p(x, hl, 0)[0], y = (c) => q.p(0, hl, c / 10)[1];
    o += a.k === 'sedakMezi' ? kotaV(y(a.v), MQ[1], n1(X + 24), mm(a.v / MM), 'akt') : kotaV(y(a.v + a.vy), y(a.v), n1(X - 7), mm(a.vy / MM), 'akt');
  }
  o += M.body.filter((b) => b.ku).map((b) => bodKr(b, 'nf')).join('');
  if (S.arm && POS && F[S.arm]?.[2] !== 'mezi' && F[S.arm]) o += `<g pointer-events="none">${bodKr({ ...POS, n: F[S.arm][0] }, 'duch')}</g>`;
  const X = (c) => MQ[0] + c * k;
  o += MODULY.map(([, x, w]) => kotaH(X(x), X(x + w), MQ[1] + 30, mm((w * 10) / MM))).join('') + MEZERY.map(([x, w], i) => kotaH(X(x), X(x + w), MQ[1] + 30, mm((w * 10) / MM), a?.g === i ? 'akt' : '')).join('') + kotaH(X(0), X(335), MQ[1] + 56, '3 350');
  return ['0 0 600 430', o];
}

/* Stůl, lavice, sestava, půdorys */
function stolik() {
  const pod = (S.v.podnoz || 'pod_frame').slice(4), top = (S.v.top || 'top_rect').slice(4), s = S.sel?.k;
  const [shape, W, Dp] = top === 'round' ? ['round', 130, 118] : ['rect', 160, 84], k = 2.35;
  const q = O(60, 400, k), a = q.p(0, 0, 0), b = q.p(W, 0, 0), t0 = q.p(0, 0, 94), t1 = q.p(W, Dp, 100);
  let o = E((a[0] + b[0]) / 2 + 40, a[1] - 26, 250, 44, 'stin');
  o += `<g class="${s === 'podnozS' ? '' : 'seda'}">` + stul({ x: 'x', lich: 'lich', tubka: 'tubka' }[pod] || pod, { ox: 60, oy: 400, k, W, Dp, shape, bn: 'n', tn: 'g' }) + '</g>';
  if (s === 'deskaS') o += shape === 'round' ? E(...q.p(W / 2, Dp / 2, 100), n1(W * 0.46 * k), n1(Dp * 0.27 * k), 'nt') : q.box(0, 0, 94, W, Dp, 6, 'n');
  o += pg([t0, [t1[0], t0[1] - 40], t1, [t0[0], t1[1]]], 'bunka klik').replace('/>', ' data-s="deskaS:d"/>') + pg([a, b, [b[0], t0[1] + 4], [a[0], t0[1] + 4]], 'bunka klik').replace('/>', ' data-s="podnozS:p"/>');
  o += M.body.filter((q2) => q2.st).map((q2) => bodKr(q2, 'nf')).join('');
  if (S.arm && POS) o += `<g pointer-events="none">${bodKr({ ...POS, n: F[S.arm][0] }, 'duch')}</g>`;
  o += kotaH(a[0], b[0], a[1] + 34, shape === 'round' ? 'ø 1 300' : '1 600') + kotaV(t0[1] - 14, a[1], a[0] - 22, '750');
  return ['0 0 600 460', o];
}
function lava() {
  const k = 2.7, q = O(34, 410, k), z = S.v.vzor || 'ca_kosoctverce', on = S.sel?.k === 'calouneni', n = S.poli, cl = on ? '' : 'seda';
  const l0 = q.p(4, 40, 108), w = (152 * k), h = 60 * k;
  let o = q.box(0, 0, 0, 160, 50, 34, 'g') + q.box(0, 40, 34, 160, 9, 78, 'g');
  o += `<g class="${cl} klik" data-s="calouneni:o">` + Array.from({ length: n }, (_, i) => calo(z.slice(3), l0[0] + (w / n) * i + 1.5, l0[1], w / n - 3, h, 3)).join('') + '</g>';
  o += `<g class="seda">${q.box(0, 0, 34, 160, 40, 12, 'c')}</g>`;
  o += kotaH(q.p(0, 0, 0)[0], q.p(160, 0, 0)[0], 444, '1 600') + kotaV(q.p(0, 40, 112)[1], q.p(0, 0, 0)[1], 14 + 8, '1 120');
  return ['0 0 560 470', o];
}
const KUSY = [['k1', 'Lednice', 60, 60, 210, 390, 'lednice'], ['k2', 'Zásuvky 600', 150, 312, 90, 138, 'Z'], ['k3', 'Dřez 600', 240, 312, 90, 138, 'PAR'], ['k4', 'Trouba 600', 330, 312, 90, 138, 'tr'], ['k5', 'Myčka 600', 420, 312, 90, 138, 'V'], ['k6', 'Horní 900', 150, 90, 135, 130, 'PAR'], ['k7', 'Horní 900', 375, 90, 135, 130, 'PAR']];
function linkaKr() {
  let o = D('M30 470H570', 'gl') + rc({ x: 64, y: 452, w: 446, h: 18 }, S.sel?.k === 'spolecny' && S.spol === 'sSokl' ? 'vyb' : 'gs') + rc({ x: 150, y: 303, w: 362, h: 9 }, S.v.prac ? 'vyb' : 'gs');
  KUSY.forEach(([id, , x, y, w0, h, d]) => {
    const w = id === 'k1' ? 90 : w0, hh = id === 'k1' ? 392 : h, c = S.sel?.id === id ? 'vyb klik' : 'gf klik';
    const r = { x0: x + 1, y0: y + 1, x1: x + w - 1, y1: y + hh - 1 };
    o += `<g class="klik" data-s="kus:${id}">` + rc({ x, y, w, h: hh }, 'gf') + (d === 'lednice' ? celoKresba({ ...r, y1: 300, druh: 'L' }, c) + celoKresba({ ...r, y0: 303, druh: 'L' }, c) : d === 'tr' ? celoKresba({ ...r, y1: 330, druh: 'V' }, c) + celoKresba({ ...r, y0: 333, druh: 'V' }, c) + rc({ x: x + 14, y: 362, w: 62, h: 66 }, 'gs') + rc({ x: x + 14, y: 346, w: 62, h: 3 }, 'hn2') : celoKresba({ ...r, druh: d }, c)) + '</g>';
  });
  o += `<g class="seda">${pg([[312, 60], [348, 60], [348, 160], [372, 200], [288, 200], [312, 160]], 'nf')}${D('M280 303v-34c0 -12 -18 -12 -18 0v6', 'tubn')}</g>`;
  if (S.arm && POS) o += `<g pointer-events="none">${bodKr({ ...POS, n: F[S.arm][0] }, 'duch')}</g>`;
  o += M.body.filter((q) => q.ku).map((b) => bodKr(b, 'nf')).join('');
  o += [60, 150, 240, 330, 420].map((x) => kotaH(x, x + 90, 496, '600')).join('') + kotaH(60, 510, 522, '3 000');
  return ['0 0 600 545', o];
}
function pudorys() {
  let o = D('M60 60H540V430H400M320 430H60Z', 'zed') + D('M400 430A80 80 0 0 0 320 350V430', 'hd');
  const [w, d] = S.druh ? S.druh.r : [90, 60];
  if (S.druh && S.arm === 'kus') {
    const p = POS || { x: 230, y: 90 }, x = Math.min(536 - w, Math.max(64, p.x - w / 2)), y = p.y < 200 ? 64 : Math.min(426 - d, p.y - d / 2);
    o += `<g pointer-events="none">${rc({ x, y, w, h: d }, 'duch')}${D(`M${x} ${y + d}h${w}`, 'nl3')}${kotaH(64, x, y + d + 26, mm(x - 64), 'akt')}${kotaH(x, x + w, y + d + 26, mm(w), 'akt')}</g>`;
  } else if (S.druh && S.druh.p) { const { x, y } = S.druh.p; o += rc({ x, y, w, h: d }, 'vyb'); }
  return ['0 0 600 480', o];
}
