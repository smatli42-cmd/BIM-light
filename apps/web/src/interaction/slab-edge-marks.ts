// Znak vazby u hran jediné vybrané desky (návrh deska-sleduje-stěny 3.3 bod 3): řetízek u hrany navázané na
// stěnu, přeškrtnutý u odpojené. Klik na znak hranu odpojí / obnoví vazbu (jako zámek u kóty). Značka leží
// kousek dovnitř desky od středu hrany, aby se nepotkala s uzly obrysu ani se stěnou.
import { edgePolylines, findSlab, type Id, type Slab, type Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { slabEdgeOf } from '../session/slab-edge.ts';

export interface SlabEdgeMark {
  readonly slabId: Id;
  readonly edge: number;
  readonly detached: boolean;
  /** Poloha v px. */
  readonly at: Vec2;
  /** Směr hrany v px (jednotkový). */
  readonly dir: Vec2;
}

/** Odsazení značky dovnitř desky a nejkratší hrana, u které se ještě kreslí (px). */
const INSET = 14;
const MIN_EDGE = 28;

/** Střed lomené čáry po délce a směr úsečky, na které leží (v mm), s délkou celé čáry. */
function middle(pts: readonly Vec2[]) {
  const at = (i: number) => pts[i] as Vec2;
  const lens = pts.slice(1).map((b, i) => Math.hypot(b.x - at(i).x, b.y - at(i).y));
  const total = lens.reduce((a, b) => a + b, 0);
  let rest = total / 2;
  let i = 0;
  while (i < lens.length - 1 && rest > (lens[i] as number)) rest -= lens[i++] as number;
  const [a, b] = [at(i), at(i + 1)];
  const len = lens[i] || 1;
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  return { at: { x: a.x + d.x * rest, y: a.y + d.y * rest }, d, total };
}

function markOf(s: Session, slab: Slab, pts: Vec2[], edge: number): SlabEdgeMark | null {
  const e = slab.edges?.[edge];
  if (!e?.link && !e?.detached) return null;
  const { at, d, total } = middle(pts);
  if (total < s.viewport.px(MIN_EDGE)) return null;
  // Obrys jde proti směru hodin: dovnitř desky je vlevo od směru hrany.
  const off = s.viewport.px(INSET);
  const screen = s.viewport.toScreen({ x: at.x - d.y * off, y: at.y + d.x * off });
  return { slabId: slab.id, edge, detached: !e.link, at: screen, dir: { x: d.x, y: -d.y } };
}

/** Značky hran jediné vybrané desky (nástroj Výběr); deska podle místnosti hrany nemá. */
export function slabEdgeMarks(s: Session): SlabEdgeMark[] {
  const slab = findSlab(s.model, s.selection.singleSlab);
  if (!slab || slab.link || s.tool.id !== 'select') return [];
  return edgePolylines(slab).flatMap((pts, i) => markOf(s, slab, pts, i) ?? []);
}

/** Hrana desky vybraná do info boxu v px (prázdné = žádná). */
export function pickedSlabEdge(s: Session): Vec2[] {
  const slab = findSlab(s.model, s.selection.singleSlab);
  const edge = slab ? slabEdgeOf(s, slab.id) : null;
  if (!slab || edge === null) return [];
  return (edgePolylines(slab)[edge] ?? []).map((p) => s.viewport.toScreen(p));
}

export const slabEdgeMarkAt = (s: Session, p: Vec2): SlabEdgeMark | null =>
  slabEdgeMarks(s).find((m) => Math.hypot(m.at.x - p.x, m.at.y - p.y) <= 9) ?? null;
