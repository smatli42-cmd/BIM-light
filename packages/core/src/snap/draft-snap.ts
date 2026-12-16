// Přichytávání ke 2D kresbě (základ 20, 22): konce a vrcholy, středy úseků, čára (i kolmo z předchozího bodu),
// střed a kvadranty oblouku a kružnice, tečna z předchozího bodu a průsečíky čar navzájem, se stěnami
// a s obrysy desek. Stejné pořadí priorit jako u stěn (základ 7). Popisky „· kresba“ odliší čáru od líce.
import {
  add,
  dist,
  dot,
  mul,
  nearestOnPath,
  pathIntersections,
  pointAt,
  sub,
  tangentAt,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { shapeSegments } from '../drafting/path.ts';
import { shapeVertices } from '../drafting/transform.ts';
import type { DraftOwner } from '../drafting/types.ts';
import { ownedBy } from '../drafting/draw.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { arcFaceCandidates } from './arc-snap.ts';
import { candidate } from './candidates.ts';
import { outlineEdges, type SnapOutline } from './outline-snap.ts';
import type { SnapCandidate, SnapCandidateKind } from './types.ts';
import type { OsnapMode } from './osnap.ts';

/** Položka kresby pro přichytávání: úseky a řídicí body (středy oblouků a kružnic). */
export interface SnapDraft {
  readonly ownerId: Id;
  readonly segments: readonly Path[];
  readonly points: readonly Vec2[];
  readonly centers: readonly Vec2[];
  /** Popisek bodů místo „konec čáry“ (vložný bod textu, roh razítka). */
  readonly label?: string;
  /** Druh úchopu F3 bodů, když nejsou koncové (bod vložení textu a bloku – osnap.ts). */
  readonly mode?: OsnapMode;
}

const LABELS: Partial<Record<SnapCandidateKind, string>> = {
  endpoint: 'konec čáry',
  midpoint: 'střed čáry',
  face: 'na čáře',
  perpendicular: 'kolmo k čáře',
  tangent: 'tečna',
  center: 'střed oblouku',
  quadrant: 'kvadrant',
  intersection: 'průsečík',
};

const make = (p: Vec2, kind: SnapCandidateKind, ownerId: Id): SnapCandidate => ({
  ...candidate(p, kind),
  label: LABELS[kind] ?? kind,
  ownerId,
});

/** Položky kresby vlastníka pro přichytávání (bez `exclude` – právě tažené). */
export function snapDrafts(model: Model, owner: DraftOwner, exclude?: ReadonlySet<Id>): SnapDraft[] {
  return Object.values(model.drafts ?? {})
    .filter((d) => ownedBy(d, owner) && !exclude?.has(d.id))
    .map((d) => {
      const s = d.shape;
      const round = s.kind === 'arc' || s.kind === 'circle';
      const pts = shapeVertices(s);
      return {
        ownerId: d.id,
        segments: shapeSegments(s),
        points: s.kind === 'circle' ? [] : round ? pts.slice(0, 2) : pts,
        centers: round ? [s.center] : [],
        ...((s.kind === 'text' || s.kind === 'label') && {
          label: 'vložný bod textu',
          mode: 'insertion' as const,
        }),
      };
    });
}

/** Dosah úchopu středu jako podíl poloměru. */
const CENTER_REACH = 1 / 3;

/** Poloměr oblouku / kružnice položky se středem `c` (0 = nezjištěn). */
function radiusOf(d: SnapDraft, c: Vec2): number {
  const e = d.segments[0];
  return e ? dist(e.start, c) : 0;
}

function foot(e: Path, from: Vec2): Vec2 | null {
  if (e.kind !== 'line') return null;
  const d = tangentAt(e, 'start');
  const t = dot(sub(from, e.start), d);
  return t >= 0 && t <= dist(e.start, e.end) ? add(e.start, mul(d, t)) : null;
}

function oneDraft(d: SnapDraft, raw: Vec2, tol: number, from: Vec2 | null): SnapCandidate[] {
  const out: SnapCandidate[] = [];
  const near = (p: Vec2) => dist(p, raw) <= tol;
  for (const p of d.points)
    if (near(p))
      out.push({
        ...make(p, 'endpoint', d.ownerId),
        ...(d.label && { label: d.label }),
        ...(d.mode && { mode: d.mode }),
      });
  // Střed oblouku a kružnice i z větší blízkosti (do třetiny poloměru, ED3; AutoCAD CEN se ukáže u středu).
  for (const c of d.centers)
    if (near(c) || dist(c, raw) <= CENTER_REACH * radiusOf(d, c)) out.push(make(c, 'center', d.ownerId));
  for (const e of d.segments) {
    const m = pointAt(e, 0.5);
    if (near(m) && !d.centers.length) out.push(make(m, 'midpoint', d.ownerId));
    const hit = nearestOnPath(e, raw);
    if (hit.distance <= tol) out.push(make(hit.point, 'face', d.ownerId));
    const f = from ? foot(e, from) : null;
    if (f && near(f)) out.push(make(f, 'perpendicular', d.ownerId));
    if (e.kind === 'arc')
      for (const c of arcFaceCandidates(e, raw, tol, from, d.ownerId, 'axis'))
        out.push(make(c.point, c.kind, d.ownerId));
  }
  return out;
}

/** Průsečíky čar kresby navzájem, se stěnami a s obrysy (jen úseky v dosahu kurzoru). */
function crossings(
  drafts: readonly SnapDraft[],
  geoms: readonly WallGeometry[],
  outlines: readonly SnapOutline[],
  raw: Vec2,
  tol: number,
): SnapCandidate[] {
  const out: SnapCandidate[] = [];
  const near = (e: Path) => nearestOnPath(e, raw).distance <= tol;
  const segs = drafts.map((d) => d.segments.filter(near));
  const others = [
    ...geoms.flatMap((g) => [g.faces.ref, g.faces.opp]),
    ...outlines.flatMap((o) => outlineEdges(o.points)),
  ].filter(near);
  drafts.forEach((d, i) => {
    const mine = segs[i] ?? [];
    const rest = [...segs.slice(i + 1).flat(), ...others];
    for (let a = 0; a < mine.length; a++) {
      // Vlastní úseky lomené čáry jen nesousední (společný vrchol je konec, ne průsečík).
      for (let b = a + 2; b < mine.length; b++)
        for (const p of pathIntersections(mine[a] as Path, mine[b] as Path, 1))
          if (dist(p, raw) <= tol) out.push(make(p, 'intersection', d.ownerId));
      for (const f of rest)
        for (const p of pathIntersections(mine[a] as Path, f, 1))
          if (dist(p, raw) <= tol) out.push(make(p, 'intersection', d.ownerId));
    }
  });
  return out;
}

/** Kandidáti přichycení ke 2D kresbě v dosahu kurzoru (řadí volající spolu se stěnami). */
export function draftCandidates(
  drafts: readonly SnapDraft[],
  geoms: readonly WallGeometry[],
  outlines: readonly SnapOutline[],
  raw: Vec2,
  tol: number,
  from: Vec2 | null = null,
): SnapCandidate[] {
  if (!drafts.length) return [];
  return [
    ...drafts.flatMap((d) => oneDraft(d, raw, tol, from)),
    ...crossings(drafts, geoms, outlines, raw, tol),
  ];
}

/** Body kresby – výchozí body pomocných čar (vodorovně / svisle). */
export const draftPoints = (drafts: readonly SnapDraft[]): Vec2[] => drafts.flatMap((d) => d.points);
