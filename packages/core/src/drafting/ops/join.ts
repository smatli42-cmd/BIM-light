// Spojit a Rozložit (AutoCAD JOIN / EXPLODE; návrh Editor 2D -2, 4.2). Spojit: čáry, oblouky a otevřené
// křivky, jejichž konce na sebe navazují (do 0,1 mm), se spojí do jedné křivky (uzavřené, když se konce
// sejdou); souosé navazující úsečky se sloučí. Rozložit: křivka → úsečky a oblouky, šrafa → obrys a ostrůvky
// jako uzavřené křivky (Rozhodl Code 7, 8).
import { cross, dist, dot, reversePath, sub, type Path } from '../../geometry/index.ts';
import { fail } from '../../commands/types.ts';
import { pathSegments } from '../path.ts';
import type { DraftShape } from '../types.ts';
import { DRAFT_JOIN_TOL, pathOfSegments, segmentsOf, shapeOfSegment } from './curve.ts';

/** Úseky položky, kterou jde spojit (ne uzavřená křivka, kružnice, šrafa ani text). */
function joinable(s: DraftShape): Path[] | null {
  if (s.kind === 'polyline' && s.path.closed) return null;
  return segmentsOf(s);
}

const straight = (p: Path) => p.kind === 'line' || Math.abs(p.bulge) < 1e-12;

/** Sloučí navazující souosé úsečky (rovné vrcholy uvnitř křivky zmizí). */
function mergeStraight(segs: Path[], closed: boolean): Path[] {
  const out: Path[] = [];
  for (const s of segs) {
    const prev = out[out.length - 1];
    if (prev && straight(prev) && straight(s) && collinear(prev, s))
      out[out.length - 1] = { kind: 'line', start: prev.start, end: s.end };
    else out.push(s);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (
    closed &&
    out.length > 2 &&
    first &&
    last &&
    straight(first) &&
    straight(last) &&
    collinear(last, first)
  )
    return [{ kind: 'line', start: last.start, end: first.end }, ...out.slice(1, -1)];
  return out;
}

/** Souosé a stejným směrem: úsečka vracející se po předchozí by sloučením ubrala kus kresby. */
const collinear = (a: Path, b: Path) => {
  const [u, v] = [sub(a.end, a.start), sub(b.end, b.start)];
  return Math.abs(cross(u, v)) <= 1e-9 * dist(a.start, a.end) * dist(b.start, b.end) && dot(u, v) > 0;
};

export interface JoinGroup {
  /** Indexy spojených položek (první dostane výsledek). */
  readonly items: readonly number[];
  readonly shape: DraftShape;
}

/** Jeden řetěz od položky `seed` (přidává na konec i na začátek, obrací úseky podle potřeby). */
function chainFrom(seed: number, parts: (Path[] | null)[], used: Set<number>): JoinGroup | null {
  let chain = [...(parts[seed] as Path[])];
  const items = [seed];
  used.add(seed);
  for (let grew = true; grew;) {
    grew = false;
    parts.forEach((p, i) => {
      if (!p || used.has(i)) return;
      const head = (chain[0] as Path).start;
      const tail = (chain[chain.length - 1] as Path).end;
      const rev = () => [...p].reverse().map(reversePath);
      const s = (p[0] as Path).start;
      const e = (p[p.length - 1] as Path).end;
      if (dist(tail, s) <= DRAFT_JOIN_TOL) chain = [...chain, ...p];
      else if (dist(tail, e) <= DRAFT_JOIN_TOL) chain = [...chain, ...rev()];
      else if (dist(head, e) <= DRAFT_JOIN_TOL) chain = [...p, ...chain];
      else if (dist(head, s) <= DRAFT_JOIN_TOL) chain = [...rev(), ...chain];
      else return;
      used.add(i);
      items.push(i);
      grew = true;
    });
  }
  if (items.length < 2) return null;
  const closed = dist((chain[0] as Path).start, (chain[chain.length - 1] as Path).end) <= DRAFT_JOIN_TOL;
  const segs = mergeStraight(snap(chain), closed);
  const shape: DraftShape =
    segs.length === 1 && !closed
      ? shapeOfSegment(segs[0] as Path)
      : { kind: 'polyline', path: pathOfSegments(segs, closed) };
  return { items, shape };
}

/** Konce úseků v toleranci se sjednotí (konec = začátek dalšího). */
function snap(chain: Path[]): Path[] {
  return chain.map((p, i) => (i === 0 ? p : { ...p, start: (chain[i - 1] as Path).end }));
}

/** Skupiny spojených položek (každá aspoň ze dvou); prázdné = nic nenavazuje. */
export function joinShapes(shapes: readonly DraftShape[]): JoinGroup[] {
  const parts = shapes.map(joinable);
  const used = new Set<number>();
  const out: JoinGroup[] = [];
  parts.forEach((p, i) => {
    if (!p || used.has(i)) return;
    const g = chainFrom(i, parts, used);
    if (g) out.push(g);
    else used.delete(i);
  });
  return out;
}

/** Tvary po rozložení; null = tvar se rozložit nedá. */
export function explodeShape(s: DraftShape): DraftShape[] | null {
  if (s.kind === 'polyline') {
    // Bod zadaný dvakrát za sebou nedá čáru.
    const segs = pathSegments(s.path).filter((p) => dist(p.start, p.end) > 1e-6);
    return segs.map(shapeOfSegment);
  }
  if (s.kind === 'hatch')
    return [s.boundary, ...s.holes].map((path) => ({ kind: 'polyline', path: { ...path, closed: true } }));
  return null;
}

export const explodeOrFail = (s: DraftShape): DraftShape[] =>
  explodeShape(s) ?? fail('invalid', 'Rozložit jde křivka, obdélník nebo šrafa');
