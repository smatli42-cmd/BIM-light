// Zakrývání pohledových hran (skryté čáry se v řezu a pohledu nekreslí, české zvyklosti): úsečka prvku
// zůstane jen tam, kde před ní neleží plocha bližšího prvku. Plochy jsou v rovině výkresu (u, z), každá
// s hloubkou za rovinou řezu (nejbližší bod prvku); řezané konstrukce mají hloubku −1 a zakryjí vše.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { BodyDepth } from './body-depth.ts';
import { wallCorner } from './corners.ts';
import type { FrontDepth } from './front.ts';
import { coverRings } from './pieces.ts';
import { FACE_TOL, type Projected } from './projection.ts';
import type { PointDepth, RiseDepth } from './surface-depth.ts';

export interface Occluder {
  readonly elementId: Id;
  readonly depth: number;
  /** Smyčky plochy (vnější obrys i díry; uvnitř = pravidlo sudé-liché). */
  readonly rings: readonly (readonly Vec2[])[];
  readonly box: { readonly min: Vec2; readonly max: Vec2 };
  /** Hloubka předního líce v místě u (svislé prvky); bez ní všude `depth`. */
  readonly front?: FrontDepth;
  /** Hloubka v bodě výkresu (šikmá rovina střechy, trám); přednost před `front`. */
  readonly at?: PointDepth;
  /** Hloubka po ploškách tělesa (rovina střechy skloněná napříč pohledem); místo `at`. */
  readonly body?: BodyDepth;
  /** Těleso ze sítě: zakryje i hranu jiného dílu téhož prvku, která leží přesně na jeho obrysu. */
  readonly solid?: boolean;
  /** Hloubka, ve které prvek dosáhne výšky bodu (stěna pod šikmou střechou): výš už nezakrývá nejbližším koncem. */
  readonly rise?: RiseDepth;
  /** Oplechování koruny: se svou stěnou (stejné id) se zakrývají jako dva prvky. */
  readonly sheet?: boolean;
}

/** Kreslený prvek: id, nejbližší hloubka a případně hloubka předního líce po šířce nebo v bodě. */
export type Drawn = Pick<Occluder, 'elementId' | 'depth' | 'front' | 'at' | 'body' | 'sheet'> & {
  /** Střecha, na jejímž obložení stojí boční zeď vikýře; jiné střechy (i vikýře nad zdí) mají hranu se zdí vidět. */
  readonly lined?: Id;
  /** Hloubka, ve které prvek dosáhne výšky bodu (štít pod střechou); jen vůči plochám s `at`. */
  readonly rise?: RiseDepth;
};

export const depthAt = (o: Drawn, p: Vec2) =>
  o.body ? o.body.at(p) : o.at ? o.at(p) : o.front ? o.front(p.x, p.y) : o.depth;

/** O kolik je šikmá plocha v bodě před svislým prvkem `e`. */
const ahead = (at: PointDepth, e: Drawn, p: Vec2) =>
  Math.max(depthAt(e, p), e.rise ? e.rise(p) : 0) - at(p) - FACE_TOL;

/** O kolik je hrana s hloubkou v bodě (střecha, trám) za stěnou, která do té výšky dosáhne až v hloubce `rise`. */
const behindRise = (o: Occluder, e: Drawn, p: Vec2) =>
  depthAt(e, p) - Math.max(depthAt(o, p), o.rise ? o.rise(p) : 0);
const rises = (o: Occluder, e: Drawn) => !!o.rise && !!o.front && !o.at && !!e.at;

/**
 * Nejvýš o tolik (mm na výšku) překrývá skladba střechy vršek stěny, která na ni navazuje: podbití stěnu napojenou,
 * celá šikmina stěnu nenapojenou (její vnitřní líc vyčnívá do střechy o tloušťku stěny krát sklon).
 */
const CONTACT = { attached: 60, loose: 300 };

/** Hloubka prvku, který má aspoň proti druhému hloubku po ploškách: stěna pod střechou až tam, kde dosáhne výšky bodu. */
const reached = (x: Drawn, p: Vec2, d: number) =>
  x.rise && x.front && d !== Infinity ? Math.max(d, x.rise(p)) : d;
/** Hloubka kresleného prvku v bodě; mimo jeho plošky nejbližší bod. */
function drawnDepth(e: Drawn, p: Vec2): number {
  const d = depthAt(e, p);
  return Number.isFinite(d) ? reached(e, p, d) : e.depth;
}

/** O kolik je `o` v bodě před `e` (hloubka `mine`), když má aspoň jeden z nich hloubku po ploškách. */
function bodyGap(o: Occluder, e: Drawn, p: Vec2, mine = drawnDepth(e, p)): number {
  // Průřez (hloubka −1), trám a prvek s jednou hloubkou zakryjí i hranu těsně za sebou.
  const tol = o.body || o.front || o.elementId === e.elementId ? FACE_TOL : 0;
  return mine - reached(o, p, depthAt(o, p)) - tol;
}

/** Hrany plošek, na kterých se hloubka láme nebo skáče. */
const breaks = (a: Vec2, b: Vec2, x: Drawn) => (x.body ? crossings(a, b, x.body.ringsNear(a, b)) : []);

/** Mezi zlomy je hloubka lineární: kde v úseku t0–t1 projde úsečka plochou prvku s hloubkou po ploškách. */
function bodyPierces(at: (t: number) => Vec2, ts: readonly number[], e: Drawn, near: readonly Occluder[]) {
  const pairs = near.filter((o) => e.body || o.body);
  if (!pairs.length) return [];
  // Hloubka kresleného prvku na krajích úseků je pro všechny plochy stejná.
  const spans = ts.slice(1).flatMap((t1, i) => {
    const t0 = ts[i] as number;
    if (t1 - t0 < 1e-9) return [];
    const eps = (t1 - t0) * 1e-3;
    const [a, b] = [at(t0 + eps), at(t1 - eps)];
    return [{ a, b, da: drawnDepth(e, a), db: drawnDepth(e, b), from: t0 + eps, length: t1 - t0 - 2 * eps }];
  });
  return pairs.flatMap((o) =>
    spans.flatMap(({ a, b, da, db, from, length }) => {
      const [ga, gb] = [bodyGap(o, e, a, da), bodyGap(o, e, b, db)];
      if (ga > 0 === gb > 0 || !Number.isFinite(ga - gb)) return [];
      return [from + (length * ga) / (ga - gb)];
    }),
  );
}

/** Kde úsečka projde šikmou plochou nebo vrškem stěny pod střechou; hloubky jsou podél ní lineární. */
function pierces(a: Vec2, b: Vec2, e: Drawn, o: Occluder): number[] {
  const gap =
    o.at && e.front
      ? (p: Vec2) => ahead(o.at as PointDepth, e, p)
      : rises(o, e)
        ? (p: Vec2) => behindRise(o, e, p)
        : null;
  if (!gap) return [];
  const [va, vb] = [gap(a), gap(b)];
  if (va > 0 === vb > 0) return [];
  // Nad vrškem stěny je její hloubka nekonečná: mez je na jejím obrysu, tu najde `crossings`.
  return Number.isFinite(va - vb) ? [va / (va - vb)] : [];
}

/** Tolerance (mm): bod na hraně plochy není zakrytý (sdílené hrany zůstanou vidět). */
const EDGE = 0.5;

/**
 * Pod patou boční zdi vikýře pokračuje v témže líci konec obložení střechy: je to jedna plocha, hrana mezi nimi není. Jen
 * pata: u svislé hrany zdi je obložení v líci pod bodem i nad ním.
 */
function flush(body: BodyDepth, e: Drawn, p: Vec2): boolean {
  const same = (dy: number) => Math.abs(body.at({ x: p.x, y: p.y + dy }) - depthAt(e, p)) <= FACE_TOL;
  return same(-4 * EDGE) && !same(4 * EDGE);
}

/**
 * Zakryje plocha `o` bod prvku `e` v místě u? Bližší líc zakryje vždy; dva svislé prvky ve stejném líci
 * (napojené stěny, čelo stěny viděné z boku v líci fasády) zakrývají vnitřní hrany jeden druhému – líc je
 * jedna plocha (Revit / Archicad spojené konstrukce, hlášení uživatele 2026-11-28). Prvek s hloubkou v bodě
 * (trám) zakryje jen plocha opravdu bližší v tom bodě (krokev pod střechou, hlášení uživatele 2026-11-30);
 * i svislý prvek střecha zakryje jen tam, kde je na paprsku pohledu opravdu před ním: čelo vikýře ze střechy
 * vyčnívá, štít, který do výšky bodu doroste až za její plochou, je pod ní (fronta-nalezu-2 DP-12, DP-18).
 * Ostatní prvky zakryje i plocha, jejíž nejbližší bod je blíž.
 */
function covers(o: Occluder, e: Drawn, p: Vec2): boolean {
  if (o.body || e.body) {
    if (o.body && e.lined === o.elementId && flush(o.body, e, p)) return true;
    if (bodyGap(o, e, p) <= 0) return false;
    // Hrana styku stěny a střechy je vidět, i když vršek stěny je kousek uvnitř skladby.
    const below = { x: p.x, y: p.y - (e.rise ? CONTACT.attached : CONTACT.loose) };
    const joint = o.body && e.front && Number.isFinite(o.body.at(below));
    return !joint || bodyGap(o, e, below) > 0;
  }
  const dO = depthAt(o, p);
  const dE = depthAt(e, p);
  if (o.front && e.front && !o.at && !e.at) {
    if (dO > dE + FACE_TOL) return false;
    // Líce se dotýkají jen v rohu: to není jedna plocha, hrana je vidět (zkušební stavby 9-1).
    const [a, b] = [o.front, e.front];
    return dO < dE - FACE_TOL || !wallCorner((u) => Math.min(a(u, p.y), b(u, p.y)), p.x);
  }
  if (o.at && e.front) return ahead(o.at, e, p) > 0;
  // Příčka pod střechou končí nahoře dál než dole: přesah vikýře, který je před ní, nezakryje (zkušební stavby 3-7).
  if (rises(o, e)) return behindRise(o, e, p) > 0;
  // Plocha se známou hloubkou v bodě (šikmá stěna) nezakryje to, co je v tom místě před ní.
  return dO < dE || (!e.at && !o.front && o.depth < dE);
}

export function occluder(
  elementId: Id,
  depth: number,
  rings: readonly (readonly Vec2[])[],
  front?: FrontDepth,
  at?: PointDepth,
  solid?: boolean,
  rise?: RiseDepth,
): Occluder {
  const pts = rings.flat();
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    elementId,
    depth,
    rings,
    box: { min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } },
    ...(front ? { front } : {}),
    ...(at ? { at } : {}),
    ...(solid ? { solid } : {}),
    ...(rise ? { rise } : {}),
  };
}

/** Zakrývající plocha pohledového prvku se vším, co o své hloubce ví. */
export const occluderOf = (p: Projected): Occluder => ({
  ...occluder(p.elementId, p.depth, coverRings(p), p.front, p.at, p.solid, p.rise),
  ...(p.body && { body: p.body }),
  ...(p.sheet && { sheet: true }),
});

function nearEdge(p: Vec2, a: Vec2, b: Vec2): boolean {
  // Většina hran je daleko: stačí obdélník hrany zvětšený o toleranci.
  if (p.x < Math.min(a.x, b.x) - EDGE || p.x > Math.max(a.x, b.x) + EDGE) return false;
  if (p.y < Math.min(a.y, b.y) - EDGE || p.y > Math.max(a.y, b.y) + EDGE) return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < EDGE;
}

/** Je bod uvnitř plochy (na její hraně = `edge`)? */
export function inside(o: Occluder, p: Vec2, edge = false): boolean {
  const { min, max } = o.box;
  if (p.x < min.x - EDGE || p.x > max.x + EDGE || p.y < min.y - EDGE || p.y > max.y + EDGE) return false;
  let odd = false;
  for (const r of o.rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i] as Vec2;
      const b = r[j] as Vec2;
      if (nearEdge(p, a, b)) return edge;
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
    }
  return odd;
}

/** Parametry t (0–1) průsečíků úsečky a–b s hranami plochy. */
export function crossings(a: Vec2, b: Vec2, rings: readonly (readonly Vec2[])[]): number[] {
  const out: number[] = [];
  const d = { x: b.x - a.x, y: b.y - a.y };
  for (const r of rings)
    for (let i = 0; i < r.length; i++) {
      const p = r[i] as Vec2;
      const q = r[(i + 1) % r.length] as Vec2;
      const e = { x: q.x - p.x, y: q.y - p.y };
      const den = d.x * e.y - d.y * e.x;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((p.x - a.x) * e.y - (p.y - a.y) * e.x) / den;
      const s = ((p.x - a.x) * d.y - (p.y - a.y) * d.x) / den;
      if (t > 0 && t < 1 && s >= -1e-9 && s <= 1 + 1e-9) out.push(t);
    }
  return out;
}

const overlaps = (a: Vec2, b: Vec2, o: Occluder) =>
  Math.max(a.x, b.x) >= o.box.min.x &&
  Math.min(a.x, b.x) <= o.box.max.x &&
  Math.max(a.y, b.y) >= o.box.min.y &&
  Math.min(a.y, b.y) <= o.box.max.y;

/** Plochy, které se kreslené plochy `e` mohou dotknout (obdélníky se překrývají) – jednou pro všechny její hrany. */
export const nearby = (e: Occluder, occluders: readonly Occluder[]): Occluder[] =>
  occluders.filter((o) => overlaps(e.box.min, e.box.max, o));

/** Hrana uvnitř průřezu vlastní roviny (po obou stranách je řez) je jen spára těles, ne obrys. */
function inOwnCut(near: readonly Occluder[], e: Drawn, p: Vec2, a: Vec2, b: Vec2): boolean {
  if (!e.body || e.body.at(p) > FACE_TOL) return false;
  const own = near.filter((o) => o.elementId === `řez:${e.elementId}`);
  const k = (4 * EDGE) / Math.hypot(b.x - a.x, b.y - a.y);
  const n = { x: -(b.y - a.y) * k, y: (b.x - a.x) * k };
  return [1, -1].every((s) => {
    const q = { x: p.x + n.x * s, y: p.y + n.y * s };
    return own.some((o) => inside(o, q, true));
  });
}

/** Dvě roviny téže střechy (každá má svou hloubku v bodě). */
const otherPlane = (o: Occluder, e: Drawn) =>
  !!(o.at ?? o.body) && !!(e.at ?? e.body) && (o.at ?? o.body) !== (e.at ?? e.body);

/**
 * Plochy u úsečky a–b, které můžou prvek `e` zakrýt. Roviny jedné střechy se zakrývají navzájem (přední rovina zakryje
 * zadní a její otvor) – jiná funkce hloubky; plech atiky zakryje korunu své zdi a zeď jeho zadní okapní nos.
 */
function inFront(a: Vec2, b: Vec2, e: Drawn, occluders: readonly Occluder[]): Occluder[] {
  const [x0, x1, y0, y1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const any = !!(e.at ?? e.body ?? e.front);
  const out: Occluder[] = [];
  for (const o of occluders) {
    // Většina ploch leží jinde: obdélník je nejlevnější zkouška, proto první.
    const { min, max } = o.box;
    if (!(x1 >= min.x && x0 <= max.x && y1 >= min.y && y0 <= max.y)) continue;
    if (!any && !o.front && !o.at && !o.body && !(o.depth < e.depth)) continue;
    if (o.elementId !== e.elementId || otherPlane(o, e) || !o.sheet !== !e.sheet) out.push(o);
  }
  return out;
}

/** Viditelné části úsečky kresleného prvku `e`. */
export function visibleParts(a: Vec2, b: Vec2, e: Drawn, occluders: readonly Occluder[]): [Vec2, Vec2][] {
  const near = inFront(a, b, e, occluders);
  if (!near.length) return [[a, b]];
  const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const up = (x: number, y: number) => x - y;
  const plain = near.flatMap((o) => [
    ...crossings(a, b, o.rings),
    ...pierces(a, b, e, o),
    ...breaks(a, b, o),
  ]);
  const cuts = [0, 1, ...plain, ...breaks(a, b, e)].sort(up);
  const ts = [...cuts, ...bodyPierces(at, cuts, e, near)].sort(up);
  const out: [Vec2, Vec2][] = [];
  let open: number | null = null;
  for (let i = 0; i + 1 < ts.length; i++) {
    const t0 = ts[i] as number;
    const t1 = ts[i + 1] as number;
    if (t1 - t0 < 1e-9) continue;
    const m = at((t0 + t1) / 2);
    // Díly jednoho předmětu: hranu na obrysu bližšího dílu kreslí ten bližší (noha za pláštěm vany).
    const hidden =
      near.some((o) => inside(o, m, o.solid && o.elementId === e.elementId) && covers(o, e, m)) ||
      inOwnCut(near, e, m, a, b);
    if (!hidden && open === null) open = t0;
    if (hidden && open !== null) {
      out.push([at(open), at(t0)]);
      open = null;
    }
  }
  if (open !== null) out.push([at(open), b]);
  return out;
}
