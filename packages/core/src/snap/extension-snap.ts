// Úchop Prodloužení (AutoCAD EXT; standard ručního kreslení 2.19): bod na prodloužení přímé čáry, líce stěny
// nebo hrany obrysu za jejím koncem, s tečkovanou pomocnou čárou od konce. Jen do dosahu `REACH` násobků
// tolerance od konce (AutoCAD ukáže prodloužení u čáry, nad kterou kurzor prošel – tady u blízkého konce).
import { add, dist, dot, mul, sub, type Path, type Vec2 } from '../geometry/index.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { candidate } from './candidates.ts';
import type { SnapDraft } from './draft-snap.ts';
import { outlineEdges, type SnapOutline } from './outline-snap.ts';
import type { SnapCandidate } from './types.ts';

/** Dosah prodloužení od konce čáry v násobcích tolerance přichycení (při 8 px ≈ 320 px obrazovky). */
export const EXTENSION_REACH = 40;

function fromEnd(end: Vec2, other: Vec2, raw: Vec2, tol: number): SnapCandidate | null {
  const l = dist(end, other);
  if (l < 1) return null;
  const u = mul(sub(end, other), 1 / l);
  const t = Math.round(dot(sub(raw, end), u));
  if (t <= 0 || t > EXTENSION_REACH * tol) return null;
  const p = add(end, mul(u, t));
  if (dist(p, raw) > tol) return null;
  return { ...candidate(p, 'extension'), guide: [end, p] };
}

/** Přímé úseky, které se dají prodloužit: líce stěn, hrany obrysů a čáry 2D kresby. */
function lines(
  geoms: readonly WallGeometry[],
  outlines: readonly SnapOutline[],
  drafts: readonly SnapDraft[],
) {
  const all: Path[] = [
    ...geoms.flatMap((g) => [g.faces.ref, g.faces.opp]),
    ...outlines.flatMap((o) => outlineEdges(o.points)),
    ...drafts.flatMap((d) => d.segments),
  ];
  return all.filter((p) => p.kind === 'line');
}

/** Kandidáti prodloužení v dosahu kurzoru. */
export function extensionCandidates(
  geoms: readonly WallGeometry[],
  outlines: readonly SnapOutline[],
  drafts: readonly SnapDraft[],
  raw: Vec2,
  tol: number,
): SnapCandidate[] {
  const out: SnapCandidate[] = [];
  for (const e of lines(geoms, outlines, drafts)) {
    const a = fromEnd(e.end, e.start, raw, tol);
    const b = fromEnd(e.start, e.end, raw, tol);
    if (a) out.push(a);
    if (b) out.push(b);
  }
  return out;
}
