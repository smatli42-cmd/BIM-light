// Zóna stupňů po oblouku (etapa K4a; navrh-schodiste-2 část 2.3: „soustředné oblouky = točité, vnitřní
// poloměr malý = vřetenové“; základ 23): levý a pravý okraj jsou soustředné kruhové oblouky se středem `center`
// a středovým úhlem `sweep` (°, kladně = proti směru hodin = schodiště zahýbá doleva). Okraje se ukládají
// začátkem a koncem (`left` / `right` = [začátek, konec]) jako u přímého ramene, konec se vždy dopočítá
// z začátku a úhlu (nemůže se rozejít). První hrana leží na paprsku ze středu. Jen čistá geometrie.
import { add, angleOf, cross, dist, mul, norm, rotate, sub, type Vec2 } from '../geometry/index.ts';

export interface StairFlightArc {
  /** Střed oblouků okrajů (mm). */
  readonly center: Vec2;
  /** Středový úhel zóny (°); kladný = doleva (proti směru hodin), záporný = doprava. |sweep| ≤ 720. */
  readonly sweep: number;
}

/** Nejvyšší středový úhel jedné zóny (°): dvě otáčky (vřetenové přes vysoké podlaží, E14 – zkouška 450°). */
export const ARC_MAX_SWEEP = 720;
/** Nejmenší vnitřní poloměr (mm): hrany stupňů se nesmí sbíhat do jednoho bodu (vřeteno má vždy průměr). */
export const ARC_MIN_INNER = 20;
/** Nejdelší úsek oblouku při rozložení na úsečky (°). */
const SEG_DEG = 3;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Konec okraje: začátek otočený o středový úhel. */
export const arcEnd = (a: StairFlightArc, start: Vec2): Vec2 => rotate(start, a.center, rad(a.sweep));

/** Body oblouku od `start` o úhel `sweepDeg` (rozložený na úsečky po nejvýš 3°); poloměr 0 = jeden bod dvakrát. */
export function arcPolyline(center: Vec2, start: Vec2, sweepDeg: number): Vec2[] {
  const n = Math.max(1, Math.ceil(Math.abs(sweepDeg) / SEG_DEG));
  return Array.from({ length: n + 1 }, (_, i) => rotate(start, center, rad((sweepDeg * i) / n)));
}

/** Poloměry levého a pravého okraje. */
export const arcRadii = (a: StairFlightArc, left: Vec2, right: Vec2) => ({
  left: dist(left, a.center),
  right: dist(right, a.center),
});

/** Vnitřní (blíž ke středu) strana zóny: doleva zahýbá → levý okraj je vnitřní. */
export const innerSide = (a: StairFlightArc): 'left' | 'right' => (a.sweep > 0 ? 'left' : 'right');

/** Tečný směr výstupu v bodě p oblouku (pohyb po směru `sweep`). */
export function arcTangent(a: StairFlightArc, p: Vec2): Vec2 {
  const r = norm(sub(p, a.center));
  const t = { x: -r.y, y: r.x };
  return a.sweep >= 0 ? t : mul(t, -1);
}

/** Úhel paprsku ze středu k bodu (rad). */
export const rayAngle = (a: StairFlightArc, p: Vec2): number => angleOf(sub(p, a.center));

/** Chyba tvaru oblouku zóny (geometrie, ne norma), nebo null. */
export function arcError(a: StairFlightArc, left: Vec2, right: Vec2): string | null {
  if (!Number.isFinite(a.sweep) || Math.abs(a.sweep) < 1)
    return 'oblouk ramene potřebuje středový úhel aspoň 1°';
  if (Math.abs(a.sweep) > ARC_MAX_SWEEP + 1e-9)
    return `oblouk ramene může mít nejvýš ${ARC_MAX_SWEEP}° (dvě otáčky; víc = další schodiště nad ním)`;
  const { left: rl, right: rr } = arcRadii(a, left, right);
  const [ri, ro] = innerSide(a) === 'left' ? [rl, rr] : [rr, rl];
  if (ri < ARC_MIN_INNER)
    return `vnitřní poloměr oblouku musí být aspoň ${ARC_MIN_INNER} mm (u vřetenového = poloměr vřetena)`;
  if (ro - ri < 1)
    return 'vnitřní okraj oblouku musí být blíž ke středu než vnější (střed na straně otáčení)';
  // První hrana na paprsku ze středu: vnitřní bod (může být ve středu) a vnější bod na jedné polopřímce.
  const [pi, po] = innerSide(a) === 'left' ? [left, right] : [right, left];
  const u = norm(sub(po, a.center));
  if (Math.abs(cross(u, sub(pi, a.center))) > 1 || dist(add(a.center, mul(u, ri)), pi) > 1)
    return 'vnitřní a vnější okraj oblouku musí začínat na stejné polopřímce ze středu';
  return null;
}
