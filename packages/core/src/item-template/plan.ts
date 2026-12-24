// Půdorys vlastní šablony z dílů ve 3 podrobnostech (navrh-p2b-sablony 4.5 a 8, navrh-jednotny-predmet 3.4,
// PS4). Hrubá = obrys sjednocení průmětů dílů (kruh zůstane kruhem); střední = + viditelné hrany dílů shora
// (hrana pod vyšším dílem se nekreslí, hrana na obrysu nebo na hraně vyššího dílu jen jednou) a obrys výřezu
// čárkovaně; jemná = + zakryté hrany čárkovaně (nohy pod deskou). Díly pod plochou hostitele (uložení na
// ploše, horní plocha ≤ 0) jen jemně čárkovaně; kování na čele nebo pod deskou jen v jemné. Generátor nese
// jen roli čáry – pero, typ čáry a barvu dá funkce grafiky (základy 11, 32).
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ItemShape, SymbolLineRole, SymbolShape } from '../item/types.ts';
import { trimDetail } from '../mesh/index.ts';
import type { ItemMountKind } from './custom-types.ts';
import type { PartSolid } from './parts.ts';
import { partUnits, ringsOf, type PlanUnit } from './plan-units.ts';

/** Tolerance polohy (mm) a výšky (mm). */
const EPS = 0.05;
const Z_EPS = 0.5;

const dist = (p: Vec2, a: Vec2, b: Vec2): number => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
const edges = (r: readonly Vec2[]): [Vec2, Vec2][] => r.map((p, i) => [p, r[(i + 1) % r.length] as Vec2]);
const onRing = (r: readonly Vec2[], p: Vec2) => edges(r).some(([a, b]) => dist(p, a, b) < EPS);
const onPoly = (q: PlanePolygon, p: Vec2) => ringsOf(q).some((r) => onRing(r, p));

function inRing(r: readonly Vec2[], p: Vec2): boolean {
  let inside = false;
  for (const [a, b] of edges(r))
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  return inside;
}
/** Bod uvnitř plochy (ne na její hraně, ne v otvoru). */
const inside = (q: PlanePolygon, p: Vec2) =>
  !onPoly(q, p) && inRing(q.outer, p) && !q.holes.some((h) => inRing(h, p));

/** Parametry dělení úsečky a → b hranami a vrcholy obrysů `rings` (i souběžné hrany). */
function splits(a: Vec2, b: Vec2, rings: readonly (readonly Vec2[])[]): number[] {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const l2 = d.x * d.x + d.y * d.y;
  const ts = [0, 1];
  for (const r of rings)
    for (const [p, q] of edges(r)) {
      const e = { x: q.x - p.x, y: q.y - p.y };
      const den = d.x * e.y - d.y * e.x;
      if (Math.abs(den) > 1e-9) {
        const t = ((p.x - a.x) * e.y - (p.y - a.y) * e.x) / den;
        const u = ((p.x - a.x) * d.y - (p.y - a.y) * d.x) / den;
        if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
      }
      const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2;
      if (t > 0 && t < 1 && dist(p, a, b) < EPS) ts.push(t);
    }
  return [...new Set(ts.map((t) => Math.round(t * 1e6) / 1e6))].sort((x, y) => x - y);
}

type Kind = 'seen' | 'hidden' | 'skip';
interface Piece {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly kind: Kind;
}

/** Výška horní plochy jednotky v bodě: u sítě povrch v tom místě, jinak rovná horní plocha. */
const topAt = (u: PlanUnit, p: Vec2) => u.heightAt?.(p) ?? u.top;

/** Druh úseku hrany jednotky `u` (index `i`) podle středu: na obrysu / hraně vyššího dílu, pod ním, vidět. */
function kindAt(p: Vec2, i: number, u: PlanUnit, all: readonly PlanUnit[], outline: readonly PlanePolygon[]) {
  if (outline.some((q) => onPoly(q, p))) return 'skip';
  const above = (o: PlanUnit, j: number) =>
    o.top > u.top + Z_EPS || (Math.abs(o.top - u.top) <= Z_EPS && j < i);
  if (all.some((o, j) => j !== i && !o.cut && above(o, j) && onPoly(o.poly, p))) return 'skip';
  const own = topAt(u, p) + Z_EPS;
  const hides = (o: PlanUnit) => o !== u && !o.cut && o.top > own && inside(o.poly, p) && topAt(o, p) > own;
  return all.some(hides) ? 'hidden' : 'seen';
}

/** Otevřená čára po úsecích stejného druhu. */
function openLines(pieces: readonly Piece[]): SymbolShape[] {
  const out: SymbolShape[] = [];
  let run: Piece[] = [];
  const flush = () => {
    const head = run[0];
    if (head && head.kind !== 'skip')
      out.push({
        points: [head.a, ...run.map((x) => x.b)],
        closed: false,
        role: head.kind === 'hidden' ? 'hidden' : 'inner',
      });
    run = [];
  };
  for (const x of pieces) {
    if (run[0] && run[0].kind !== x.kind) flush();
    run.push(x);
  }
  flush();
  return out;
}

/** Úseky obrysu jednotky spojené do lomených čar stejného druhu (celý vidět = uzavřený obrys). */
function ringLines(ring: readonly Vec2[], pieces: readonly Piece[]): SymbolShape[] {
  const role = (k: Kind): SymbolLineRole => (k === 'hidden' ? 'hidden' : 'inner');
  const first = pieces[0];
  if (!first) return [];
  if (pieces.every((x) => x.kind === first.kind))
    return first.kind === 'skip' ? [] : [{ points: ring, closed: true, role: role(first.kind) }];
  // Začít na změně druhu, aby se čára nepřetrhla na začátku obrysu.
  const start = pieces.findIndex((x, k) => x.kind !== (pieces.at(k - 1) as Piece).kind);
  return openLines([...pieces.slice(start), ...pieces.slice(0, start)]);
}

const isSeen = (l: SymbolShape) => l.kind === 'fill' || l.role !== 'hidden';

function unitLines(i: number, all: readonly PlanUnit[], outline: readonly PlanePolygon[], under: boolean) {
  const u = all[i] as PlanUnit;
  const others = [
    ...all.filter((_, j) => j !== i).flatMap((o) => ringsOf(o.poly)),
    ...outline.flatMap(ringsOf),
  ];
  const piecesOf = (sides: readonly [Vec2, Vec2][]) =>
    sides.flatMap(([a, b]) => {
      const ts = splits(a, b, others);
      return ts.slice(1).map((t1, k) => {
        const t0 = ts[k] as number;
        const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        const kind: Kind = under ? 'hidden' : kindAt(at((t0 + t1) / 2), i, u, all, outline);
        return { a: at(t0), b: at(t1), kind };
      });
    });
  const open = (l: readonly Vec2[]) => openLines(piecesOf(edges(l).slice(0, -1)));
  const rings = ringsOf(u.poly).flatMap((ring) => ringLines(ring, piecesOf(edges(ring))));
  return [
    ...(u.cord ? rings.filter(isSeen) : rings),
    ...(u.seams ?? []).flatMap(open).filter(isSeen),
    ...(u.lines ?? []).flatMap((l) => {
      const [a, z] = [l[0] as Vec2, l.at(-1) as Vec2];
      const loop = l.length > 3 && Math.hypot(a.x - z.x, a.y - z.y) < EPS;
      const ring = loop ? l.slice(0, -1) : l;
      return loop ? ringLines(ring, piecesOf(edges(ring))) : open(ring);
    }),
  ];
}

const closed = (role: SymbolLineRole) => (q: PlanePolygon) =>
  ringsOf(q).map((points): SymbolShape => ({ points, closed: true, role }));

/** Obrys sjednocených průmětů a čáry dílů: vidět a zakryté. */
function planLines(solids: readonly PartSolid[], onFace: boolean) {
  const units = solids.filter((s) => !s.void).flatMap(partUnits);
  const isUnder = (u: PlanUnit) => onFace && u.top <= Z_EPS;
  const body = units.filter((u) => !u.cut && !u.cord && !isUnder(u));
  const [head, ...rest] = body;
  const outline = head
    ? unionAll(
        [head.poly],
        rest.map((u) => u.poly),
      )
    : [];
  const cuts = units.filter((u) => u.cut).flatMap((u) => closed('hidden')(u.poly));
  const lines = units.flatMap((u, i) => (u.cut ? [] : unitLines(i, units, outline, isUnder(u))));
  return {
    coarse: outline.flatMap(closed('outline')),
    seen: lines.filter((l) => l.kind !== 'fill' && l.role !== 'hidden'),
    hidden: lines.filter((l) => l.kind !== 'fill' && l.role === 'hidden'),
    cuts,
  };
}

/** Půdorys ve 3 podrobnostech z dílů; `mount` = výchozí uložení, `hardware` = funkce kování. */
export function templatePlan(
  solids: readonly PartSolid[],
  mount: ItemMountKind,
  hardware: boolean,
): ItemShape['plan'] {
  const fine = planLines(solids, mount === 'faceTop');
  const { coarse } = fine;
  if (hardware && (mount === 'faceSide' || mount === 'faceBottom'))
    return { coarse: [], medium: [], fine: coarse };
  // Šňůra lemu je ve střední podrobnosti jen čára.
  const lean = trimDetail(
    solids,
    'medium',
    (s) => s.mesh,
    (s, mesh) => ({ ...s, mesh }),
  );
  const medium = lean.length === solids.length ? fine : planLines(lean, mount === 'faceTop');
  return {
    coarse,
    medium: [...coarse, ...medium.seen, ...medium.cuts],
    fine: [...coarse, ...fine.seen, ...fine.hidden, ...fine.cuts],
  };
}
