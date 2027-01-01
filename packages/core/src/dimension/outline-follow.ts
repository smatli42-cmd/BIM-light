// Kóty k hranám a rohům desky, otvoru v desce a 2D kresby po změně obrysu (revize 28-2, kolo 8 K8-1): kóta drží
// svou hranu, i když se obrys přečísluje, a kótovací čára zůstane na místě; kóta k zaniklé hraně se smaže.
import { draftDimEdges, draftDimPoints } from '../drafting/dim-points.ts';
import type { Path, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions, removeDimensions } from '../model/update.ts';
import { dimensionLine, withLineThrough } from './align.ts';
import { remapEdge, remapVertex, type DimOutline } from './outline-remap.ts';
import { isOutlineRef, type Dimension, type DimRef, type OutlineRef } from './types.ts';

const ring = (pts: readonly Vec2[]): DimOutline => ({
  points: pts,
  edges: pts.map((p, i): Path => ({ kind: 'line', start: p, end: pts[(i + 1) % pts.length] as Vec2 })),
});

/** Prvek, jehož hrany se číslují podle nakresleného obrysu; jiné druhy (trám, schodiště…) mají čísla pevná. */
function ownerOf(m: Model, r: OutlineRef) {
  if (r.outline === 'slabOpening') return m.slabOpenings[r.ownerId];
  if (r.outline === 'draft') return m.drafts[r.ownerId];
  const el = r.outline === 'slab' ? m.elements[r.ownerId] : undefined;
  return el?.category === 'slab' ? el : undefined;
}

function outlineIn(m: Model, r: OutlineRef): DimOutline | null {
  const o = ownerOf(m, r);
  if (!o) return null;
  return 'shape' in o ? { points: draftDimPoints(o), edges: draftDimEdges(o) } : ring(o.outline);
}

const numbered = (r: OutlineRef) =>
  r.outline === 'slab' || r.outline === 'slabOpening' || r.outline === 'draft';

/** Odkaz po změně obrysu: tentýž, přečíslovaný, nebo null (hrana, roh nebo celý prvek zmizel). */
function followRef(before: Model, after: Model, r: DimRef): DimRef | null {
  if (!isOutlineRef(r) || !numbered(r) || ownerOf(before, r) === ownerOf(after, r)) return r;
  const old = outlineIn(before, r);
  const now = outlineIn(after, r);
  if (!old) return r;
  if (!now) return null;
  if (r.vertex !== undefined) {
    const vertex = remapVertex(old, now, r.vertex);
    return vertex === null ? null : vertex === r.vertex ? r : { ...r, vertex };
  }
  const edge = remapEdge(old, now, r.edge ?? -1);
  return edge === null ? null : edge === r.edge ? r : { ...r, edge };
}

const refsOf = (d: Dimension): readonly DimRef[] =>
  d.kind === 'linear' ? d.refs : d.kind === 'length' ? [d.ref] : [];
const sameRef = (a: DimRef, b: DimRef | undefined) => JSON.stringify(a) === JSON.stringify(b);

/** Kóta s odkazy `refs` (jen jiná čísla hran, druh odkazu se nemění). */
const withRefs = (d: Dimension, refs: readonly DimRef[]): Dimension =>
  d.kind === 'linear'
    ? { ...d, refs: [refs[0], refs[1]] as [DimRef, DimRef] }
    : d.kind === 'length'
      ? { ...d, ref: refs[0] as typeof d.ref }
      : d;

/** Kóta po změně obrysů; stejný objekt = beze změny, null = zaniká. */
function followOne(before: Model, after: Model, d: Dimension): Dimension | null {
  const was = before.dimensions[d.id];
  const old = was && refsOf(was);
  const refs = refsOf(d);
  // Odkazy, které příkaz sám nastavil (nová kóta, zrcadlení, sloučení stěn), už platí pro nový obrys.
  if (!was || !old || refs.some((r, i) => r !== old[i])) return d;
  const next = refs.map((r) => followRef(before, after, r));
  if (next.some((r) => r === null)) return null;
  const live = next as DimRef[];
  if (live.every((r, i) => r === refs[i])) return d;
  if (live.length === 2 && sameRef(live[0] as DimRef, live[1])) return null;
  const moved = withRefs(d, live);
  const line = dimensionLine(before, was);
  return line ? withLineThrough(after, moved, line.start) : moved;
}

/** Kóty po příkazu, který změnil obrysy; do `notes` zapíše, že kóta zanikla s hranou. */
export function followOutlineDims(before: Model, after: Model, notes?: string[]): Model {
  const keys = ['elements', 'slabOpenings', 'drafts'] as const;
  if (keys.every((k) => before[k] === after[k])) return after;
  const put: Dimension[] = [];
  const gone: Id[] = [];
  let edgeGone = false;
  for (const d of Object.values(after.dimensions)) {
    if (!refsOf(d).some((r) => isOutlineRef(r) && numbered(r))) continue;
    const next = followOne(before, after, d);
    if (next === d) continue;
    if (next) put.push(next);
    else {
      gone.push(d.id);
      edgeGone ||= refsOf(d).every((r) => !isOutlineRef(r) || !numbered(r) || !!ownerOf(after, r));
    }
  }
  if (edgeGone) notes?.push('Kóta zanikla s hranou nebo rohem, ke kterému vedla (Zpět ji vrátí).');
  const m = gone.length ? removeDimensions(after, gone) : after;
  return put.length ? putDimensions(m, put) : m;
}

/** Rám střešního okna po zrcadlení: pravý a levý bok se prohodí, hrany u okapu a u hřebene a osy zůstanou. */
const mirroredFrame = (r: OutlineRef): OutlineRef =>
  r.vertex !== undefined
    ? { ...r, vertex: [1, 0, 3, 2][r.vertex] ?? r.vertex }
    : { ...r, edge: [0, 3, 2, 1][r.edge ?? 0] ?? r.edge ?? 0 };

/** Zrcadlení obrátí pořadí bodů obrysu (`mapOutline`): roh i je po něm n − 1 − i, hrana i je n − 2 − i. */
export function mirroredRef(m: Model, r: DimRef): DimRef {
  // Obrys střešního okna se odvozuje od roviny střechy, proto ho zrcadlení neobrátí jako obrys desky.
  if (isOutlineRef(r) && (r.outline === 'roofWindow' || m.slabOpenings[r.ownerId]?.roofPlace))
    return mirroredFrame(r);
  if (!isOutlineRef(r) || (r.outline !== 'slab' && r.outline !== 'slabOpening')) return r;
  const n = outlineIn(m, r)?.points.length;
  if (!n) return r;
  return r.vertex !== undefined
    ? { ...r, vertex: (2 * n - 1 - r.vertex) % n }
    : { ...r, edge: (2 * n - 2 - (r.edge ?? 0)) % n };
}

/** Kóta k zrcadleným deskám a otvorům (`mirrored` = jejich id) na jejich původních hranách. */
export function mirroredDim(m: Model, d: Dimension, mirrored: (id: Id) => boolean): Dimension {
  const refs = refsOf(d).map((r) => (isOutlineRef(r) && mirrored(r.ownerId) ? mirroredRef(m, r) : r));
  return refs.every((r, i) => r === refsOf(d)[i]) ? d : withRefs(d, refs);
}

/** Kóty k deskám a otvorům, které příkaz zrcadlil na místě. */
export function mirrorOutlineDims(m: Model, ids: ReadonlySet<Id>): Model {
  const next = Object.values(m.dimensions).flatMap((d) => {
    const x = mirroredDim(m, d, (id) => ids.has(id));
    return x === d ? [] : [x];
  });
  return next.length ? putDimensions(m, next) : m;
}
