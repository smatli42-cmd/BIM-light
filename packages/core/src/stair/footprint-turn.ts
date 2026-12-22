// Lomy stopy a přepnutí podesta ↔ zabíhavé stupně u hotového schodiště (etapa K1c; Archicad „zalomení“,
// Revit Landing / Winder): lom = podesta mezi dvěma rameny, nebo ohyb výstupní čáry uvnitř zabíhavé zóny
// (ohyby na stejnou stranu blíž než šířka ramene – U – jsou jeden lom). Na zabíhavé: obě ramena a podesta se
// sloučí v jednu zónu, okraje přes rohy (do L průsečík okrajů, do U vnější okraj po zadní hraně podesty,
// vnitřní přes zrcadlo). Na podestu: zóna se rozdělí kolmicemi k výstupní čáře na začátku a na konci ohybu,
// podesta je plocha mezi nimi. Čistá geometrie – výsledek jde do `stair.setFootprint`.
import { add, cross, dist, dot, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import {
  flightDir,
  isArcFlight,
  isRiserOnly,
  zoneSide,
  type StairFlightZone,
  type StairZone,
} from './footprint.ts';
import { edgeHit, polyLength, subPolyline } from './polyline.ts';
import { landingOutline } from './footprint-grips.ts';
import { walkAt, type WalkTurn } from './walk.ts';
import { dedupe, walkFromEdges } from './walk-edges.ts';

export type TurnKind = 'landing' | 'winders';

export interface StairTurn {
  /** Pořadí lomu od 1 (od nástupu). */
  readonly turn: number;
  readonly kind: TurnKind;
  /** Zóny lomu: u podesty rameno před, podesty a rameno za; u zabíhavého jedna zóna. */
  readonly zones: readonly number[];
  /** Rovná mezipodesta (ramena ve stejném směru) – zabíhavé stupně v ní nejsou. */
  readonly straight: boolean;
  /** Ohyb výstupní čáry (zabíhavé): délky po čáře zóny. */
  readonly from?: number;
  readonly to?: number;
}

const dirIn = (p: readonly Vec2[], end: boolean) =>
  end ? norm(sub(p[p.length - 1] as Vec2, p[p.length - 2] as Vec2)) : norm(sub(p[1] as Vec2, p[0] as Vec2));

/** Směr výstupu na začátku / konci zóny; zóna s jedinou výškou bez stupnice má směr kolmo k hraně. */
const zoneDir = (z: StairFlightZone, end: boolean): Vec2 =>
  isRiserOnly(z) ? flightDir(z) : dirIn(zoneSide(z, 'left'), end);

/** Ohyby výstupní čáry zabíhavé zóny (U = jeden lom). */
function bends(z: StairFlightZone): { from: number; to: number }[] {
  if (isArcFlight(z) || isRiserOnly(z)) return []; // rameno po oblouku nemá lom (K4), samotná výška taky ne
  const w = walkFromEdges(z.left, z.right);
  if (typeof w === 'string') return [];
  const width = dist(z.left[0] as Vec2, z.right[0] as Vec2);
  const out: { from: number; to: number; side: number }[] = [];
  for (const t of w.turns as WalkTurn[]) {
    const last = out[out.length - 1];
    if (last && last.side === t.side && t.from - last.to < width) last.to = t.to;
    else out.push({ from: t.from, to: t.to, side: t.side });
  }
  return out;
}

/** Lomy stopy v pořadí od nástupu. */
export function stairTurns(zones: readonly StairZone[]): StairTurn[] {
  const out: StairTurn[] = [];
  let lastFlight = -1;
  zones.forEach((z, i) => {
    if (z.kind !== 'flight') return;
    const prev = zones[lastFlight];
    if (prev?.kind === 'flight' && i - lastFlight > 1)
      out.push({
        turn: 0,
        kind: 'landing',
        zones: Array.from({ length: i - lastFlight + 1 }, (_, k) => lastFlight + k),
        straight: dot(zoneDir(prev, true), zoneDir(z, false)) > 0.999,
      });
    for (const b of bends(z)) out.push({ turn: 0, kind: 'winders', zones: [i], straight: false, ...b });
    lastFlight = i;
  });
  return out.map((t, k) => ({ ...t, turn: k + 1 }));
}

/** Průsečík přímek a + d·t a b + e·u (rovnoběžné → null). */
function meet(a: Vec2, d: Vec2, b: Vec2, e: Vec2): Vec2 | null {
  const den = cross(d, e);
  return Math.abs(den) < 1e-9 ? null : add(a, mul(d, cross(sub(b, a), e) / den));
}

/** Okraj bez opakovaných bodů a bez bodů v přímce (obrat o 180° zůstane). */
function clean(p: readonly Vec2[]): Vec2[] {
  const q = dedupe(p);
  return q.filter((x, i) => {
    const [a, b] = [q[i - 1], q[i + 1]];
    if (!a || !b) return true;
    const [u, v] = [norm(sub(x, a)), norm(sub(b, x))];
    return Math.abs(cross(u, v)) > 1e-6 || dot(u, v) < 0;
  });
}

/** Podesta mezi rameny a a b → jedna zabíhavá zóna. */
function toWinders(zones: readonly StairZone[], t: StairTurn): StairZone[] | string {
  const [ia, ib] = [t.zones[0] as number, t.zones[t.zones.length - 1] as number];
  const [A, B] = [zones[ia], zones[ib]] as [StairFlightZone, StairFlightZone];
  if (isArcFlight(A) || isArcFlight(B))
    return `Lom ${t.turn}: vedle ramene po oblouku zabíhavé stupně nejdou – jen podesta`;
  const [dA, dB] = [zoneDir(A, true), zoneDir(B, false)];
  const th = Math.atan2(cross(dA, dB), dot(dA, dB));
  if (Math.abs(th) < 1e-3) return `Lom ${t.turn}: v rovném lomu zabíhavé stupně nejsou – jen podesta`;
  const mA = mid(A.left[A.left.length - 1] as Vec2, A.right[A.right.length - 1] as Vec2);
  const mB = mid(B.left[0] as Vec2, B.right[0] as Vec2);
  const u = Math.PI - Math.abs(th) < 1e-3;
  const side = u ? Math.sign(cross(dA, sub(mB, mA))) : Math.sign(th);
  // Hloubka podesty U za koncem ramene a (zadní hrana obrysu).
  const outline = t.zones.slice(1, -1).flatMap((k) => landingOutline(zones, k) ?? []);
  const depth = Math.max(0, ...outline.map((q) => dot(sub(q, mA), dA)));
  const join = (a: readonly Vec2[], b: readonly Vec2[], inner: boolean): Vec2[] | string => {
    const [pA, pB] = [a[a.length - 1] as Vec2, b[0] as Vec2];
    if (u && inner) return clean([...a, ...b]);
    if (u) {
      const far = (p: Vec2) => add(p, mul(dA, depth - dot(sub(p, mA), dA)));
      return clean([...a, far(pA), far(pB), ...b]);
    }
    const c = meet(pA, dA, pB, dB);
    return c ? clean([...a, c, ...b]) : `Lom ${t.turn}: okraje ramen se neprotínají`;
  };
  const left = join(A.left, B.left, side > 0);
  const right = join(A.right, B.right, side < 0);
  if (typeof left === 'string') return left;
  if (typeof right === 'string') return right;
  const risers = A.risers !== null && B.risers !== null ? A.risers + B.risers : null;
  return [...zones.slice(0, ia), { kind: 'flight', left, right, risers }, ...zones.slice(ib + 1)];
}

/** Kolmice k výstupní čáře v délce s: body na levém a pravém okraji (délky po okrajích). */
function cut(z: StairFlightZone, s: number, walk: ReturnType<typeof walkFromEdges> & object) {
  const { p, t } = walkAt(walk, s);
  const n = { x: -t.y, y: t.x };
  const at = (edge: readonly Vec2[], d: Vec2) =>
    edgeHit(edge, p, d, (s / Math.max(1, walk.length)) * polyLength(edge));
  return { l: at(z.left, n), r: at(z.right, mul(n, -1)) };
}

/** Ohyb zabíhavé zóny → rameno, podesta, rameno. */
function toLanding(zones: readonly StairZone[], t: StairTurn): StairZone[] | string {
  const i = t.zones[0] as number;
  const z0 = zones[i] as StairFlightZone;
  const z: StairFlightZone = { ...z0, left: dedupe(z0.left), right: dedupe(z0.right) };
  const walk = walkFromEdges(z.left, z.right);
  if (typeof walk === 'string') return walk;
  const a = cut(z, t.from ?? 0, walk);
  const b = cut(z, t.to ?? 0, walk);
  if (!a.l || !a.r || !b.l || !b.r) return `Lom ${t.turn}: zónu nejde v ohybu rozdělit`;
  if (a.l.s < 1 || a.r.s < 1) return `Lom ${t.turn}: ohyb začíná hned na nástupu – podesta by neměla rameno`;
  const [Ll, Lr] = [polyLength(z.left), polyLength(z.right)];
  if (Ll - b.l.s < 1 || Lr - b.r.s < 1)
    return `Lom ${t.turn}: ohyb končí až na výstupu – za podestou není rameno`;
  const A: StairZone = {
    kind: 'flight',
    left: subPolyline(z.left, 0, a.l.s),
    right: subPolyline(z.right, 0, a.r.s),
    risers: null,
  };
  const B: StairZone = {
    kind: 'flight',
    left: subPolyline(z.left, b.l.s, Ll),
    right: subPolyline(z.right, b.r.s, Lr),
    risers: null,
  };
  const outline = dedupe([
    ...subPolyline(z.right, a.r.s, b.r.s),
    ...subPolyline(z.left, a.l.s, b.l.s).reverse(),
  ]);
  if (outline.length < 3) return `Lom ${t.turn}: podesta nemá plochu`;
  const landing: StairZone = { kind: 'landing', outline, level: null };
  return [...zones.slice(0, i), A, landing, B, ...zones.slice(i + 1)];
}

/** Stopa s lomem `turn` (od 1) přepnutým na podestu / zabíhavé stupně; text = nejde. */
export function setTurnKind(zones: readonly StairZone[], turn: number, kind: TurnKind): StairZone[] | string {
  const t = stairTurns(zones)[turn - 1];
  if (!t) return `Lom ${turn} neexistuje (stopa má ${stairTurns(zones).length} lomů)`;
  if (t.kind === kind) return [...zones];
  return kind === 'winders' ? toWinders(zones, t) : toLanding(zones, t);
}

/**
 * Připíchnuté hodnoty, které přepnutí lomu zrušilo (fronta K1c-1): výška podesty se sloučením ztratí, počet
 * výšek zůstane jen jako součet dvou připíchnutých ramen a při rozdělení ho nejde spravedlivě rozdělit.
 */
export function lostTurnPins(
  old: readonly StairZone[],
  turn: number,
  next: readonly StairZone[],
): string | null {
  const t = stairTurns(old)[turn - 1];
  if (!t || next.length === old.length) return null;
  const merged = next.length < old.length ? next[t.zones[0] as number] : undefined;
  const summed = merged?.kind === 'flight' && merged.risers !== null;
  const lost = t.zones.flatMap((i) => {
    const z = old[i] as StairZone;
    if (z.kind === 'landing') return z.level === null ? [] : [`výška podesty ${z.level} mm`];
    return z.risers === null || summed ? [] : [`počet výšek ramene ${z.risers}`];
  });
  if (!lost.length) return null;
  return `Přepnutí lomu ${turn} zrušilo připíchnuté hodnoty (${lost.join(', ')}) – dopočítají se, podle potřeby je zadejte znovu.`;
}
