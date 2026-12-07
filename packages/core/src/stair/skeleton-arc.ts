// Kostra ramene po oblouku (etapa K4a): hrany stupňů leží na paprscích ze středu, stupně jsou klíny mezi
// soustřednými okraji. Výstupní čára je kružnice v poloměru podle ČSN 73 4130 (zakřivené rameno do šířky
// 1 100 mm 400 mm od vnějšího okraje – nejvýš v ose, širší 300 mm od vnitřního; hodnoty k ověření v textu
// normy) nebo podle `division.walkline`. Šířka stupně b se měří na výstupní čáře po tětivě (doplněk E8);
// `fit` = stupně vyplní úhel zóny přesně, pevné b klade stupně od začátku (co se nevejde, přečnívá a ohlásí
// kontrola; zbytek úhlu je vodorovný a patří k podestě nad ramenem). Nejužší místo = tětiva na vnitřním okraji.
import { add, dist, mid, mul, rotate, type Vec2 } from '../geometry/index.ts';
import { arcPolyline, arcRadii, arcTangent, innerSide, type StairFlightArc } from './arc-zone.ts';
import type { StairFlightZone, StairWalkline } from './footprint.ts';

/** Údaje oblouku ramene pro kresbu a kontroly (poloměry mm, úhly °). */
export interface ArcInfo {
  readonly center: Vec2;
  readonly sweep: number;
  /** Vnitřní a vnější poloměr, poloměr výstupní čáry. */
  readonly inner: number;
  readonly outer: number;
  readonly walk: number;
  /** Středový úhel jednoho stupně (°, se znaménkem otáčení). */
  readonly step: number;
}

/**
 * Vzdálenost výstupní čáry od vnějšího okraje zakřiveného ramene po oblouku (ČSN 73 4130 podle zadání K4 –
 * k ověření v textu normy): šířka do 1 100 → 400 mm (užší rameno v ose), širší → 300 mm od vnitřního okraje.
 */
export function walklineCurved(width: number): number {
  return width <= 1100 ? Math.min(400, width / 2) : width - 300;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Poloměr výstupní čáry zóny po oblouku (omezený na šířku ramene). */
export function arcWalkRadius(arc: StairFlightArc, left: Vec2, right: Vec2, w: StairWalkline): number {
  const { left: rl, right: rr } = arcRadii(arc, left, right);
  const leftInner = innerSide(arc) === 'left';
  const [ri, ro] = leftInner ? [rl, rr] : [rr, rl];
  // Posun doleva = ke středu, když zóna zahýbá doleva.
  const toLeft = (r: number, d: number) => (leftInner ? r - d : r + d);
  const r =
    w === 'norm'
      ? ro - walklineCurved(ro - ri)
      : w.from === 'axis'
        ? toLeft((ri + ro) / 2, w.offset)
        : w.from === 'left'
          ? toLeft(rl, -w.offset)
          : toLeft(rr, w.offset);
  return Math.max(ri, Math.min(ro, r));
}

/** Údaje oblouku zóny a délka výstupní čáry (po oblouku). */
export function arcInfoOf(z: StairFlightZone & { arc: StairFlightArc }, w: StairWalkline) {
  const [l0, r0] = [z.left[0] as Vec2, z.right[0] as Vec2];
  const { left: rl, right: rr } = arcRadii(z.arc, l0, r0);
  const rw = arcWalkRadius(z.arc, l0, r0, w);
  return {
    center: z.arc.center,
    sweep: z.arc.sweep,
    inner: Math.min(rl, rr),
    outer: Math.max(rl, rr),
    walk: rw,
    length: rw * rad(Math.abs(z.arc.sweep)),
    start: mid(l0, r0),
    dir: arcTangent(z.arc, mid(l0, r0)),
    endDir: arcTangent(z.arc, mid(z.left[1] as Vec2, z.right[1] as Vec2)),
    width: Math.abs(rr - rl),
  };
}

export interface ArcBuilt {
  readonly info: ArcInfo;
  readonly edges: readonly (readonly [Vec2, Vec2])[];
  readonly outlines: readonly (readonly Vec2[])[];
  readonly goings: readonly number[];
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  readonly walk: readonly Vec2[];
  readonly narrowest: number;
  readonly rest: readonly Vec2[] | null;
  readonly over: number;
}

/** Body bez opakování (poloměr 0 = vnitřní okraj je jeden bod). */
const clean = (p: readonly Vec2[]): Vec2[] => p.filter((q, i) => i === 0 || dist(q, p[i - 1] as Vec2) > 0.01);

/** Obrys výseče mezi úhly (° od začátku zóny): pravý okraj dopředu, levý zpět. */
function sector(z: StairFlightZone & { arc: StairFlightArc }, from: number, to: number): Vec2[] {
  const c = z.arc.center;
  const r0 = turnAbout(c, z.right[0] as Vec2, from);
  const l0 = turnAbout(c, z.left[0] as Vec2, from);
  const right = arcPolyline(c, r0, to - from);
  const left = arcPolyline(c, l0, to - from).reverse();
  const ring = clean([...right, ...left]);
  return ring.length > 2 && dist(ring[0] as Vec2, ring[ring.length - 1] as Vec2) < 0.01
    ? ring.slice(0, -1)
    : ring;
}

/** Hrany, obrysy a výstupní čára ramene po oblouku pro T stupnic. */
export function buildArc(
  z: StairFlightZone & { arc: StairFlightArc },
  walkline: StairWalkline,
  treads: number,
  going: number | 'fit',
): ArcBuilt {
  const g = arcInfoOf(z, walkline);
  const sgn = Math.sign(g.sweep);
  const T = Math.max(0, treads);
  // Úhel stupně: `fit` = úhel zóny / T, pevné b = tětiva b na výstupní čáře.
  const half = going === 'fit' ? 0 : Math.min(1, going / Math.max(1e-6, 2 * g.walk));
  const step = going === 'fit' ? (T > 0 ? g.sweep / T : 0) : sgn * ((2 * Math.asin(half) * 180) / Math.PI);
  const b = 2 * g.walk * Math.sin(rad(Math.abs(step)) / 2);
  const c = g.center;
  const at = (p: Vec2, deg: number) => turnAbout(c, p, deg);
  const [l0, r0] = [z.left[0] as Vec2, z.right[0] as Vec2];
  const edges = Array.from({ length: T + 1 }, (_, k) => [at(l0, k * step), at(r0, k * step)] as const);
  const end = T * step;
  const w0 = add(c, mul(sub2(g.start, c), g.walk / Math.max(1e-6, dist(g.start, c))));
  const restDeg = g.sweep - end;
  return {
    info: { center: c, sweep: g.sweep, inner: g.inner, outer: g.outer, walk: g.walk, step },
    edges,
    outlines: Array.from({ length: T }, (_, k) => sector(z, k * step, (k + 1) * step)),
    goings: Array.from({ length: T }, () => b),
    left: end === 0 ? [l0, l0] : arcPolyline(c, l0, end),
    right: end === 0 ? [r0, r0] : arcPolyline(c, r0, end),
    walk: end === 0 ? [w0, w0] : arcPolyline(c, w0, end),
    narrowest: 2 * g.inner * Math.sin(rad(Math.abs(step)) / 2),
    rest: going !== 'fit' && restDeg * sgn > 0.05 ? sector(z, end, g.sweep) : null,
    over: going === 'fit' ? 0 : Math.max(0, -restDeg * sgn) * (Math.PI / 180) * g.walk,
  };
}

const sub2 = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });

const turnAbout = (c: Vec2, p: Vec2, deg: number): Vec2 => rotate(p, c, rad(deg));
