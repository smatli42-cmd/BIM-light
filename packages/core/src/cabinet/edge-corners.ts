// Profil hrany a oblé rohy (průchod nábytkem 3): oblouk, který hladce navazuje na dvě rovné hrany se stejným
// profilem, má tentýž profil – hrana obejde roh. Popis profilů hran do výpisu s celkovou délkou.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boardOutlineEdges, type OutlineEdge } from './board-edges.ts';
import { edgeTangent } from './edge-profile.ts';
import type { Board } from './types.ts';

type Profiles = Readonly<Record<string, string>>;

const smooth = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y > 0.999;

/** Rovné hrany, na které oblouk `e` hladce navazuje z obou stran; jinak null. */
function besideCorner(edges: readonly OutlineEdge[], e: OutlineEdge): [OutlineEdge, OutlineEdge] | null {
  const n = edges.length;
  const [p, q] = [edges[(e.index - 1 + n) % n], edges[(e.index + 1) % n]];
  if (!e.bulge || !p || !q || p.bulge || q.bulge) return null;
  const ok =
    smooth(edgeTangent(p, true), edgeTangent(e, false)) &&
    smooth(edgeTangent(e, true), edgeTangent(q, false));
  return ok ? [p, q] : null;
}

/** Oblé rohy podle svých rovných hran; `only` = jen rohy, kterých se změna týká. */
export function withCorners(
  edges: readonly OutlineEdge[],
  map: Profiles,
  only: (arc: OutlineEdge, beside: readonly OutlineEdge[]) => boolean,
): Record<string, string> {
  const of = (e: OutlineEdge): string | undefined => {
    const pair = besideCorner(edges, e);
    if (!pair || !only(e, pair)) return map[String(e.index)];
    const [a, b] = pair.map((x) => map[String(x.index)]);
    return a === b ? a : undefined;
  };
  return Object.fromEntries(
    edges.flatMap((e) => {
      const id = of(e);
      return id ? [[String(e.index), id]] : [];
    }),
  );
}

/** Popis profilů hran pro výpis: „hrana: R3 (přední) 1200 mm“; profil „Hrana R3“ se píše bez slova Hrana. */
export function edgeProfileNote(m: Model, b: Board): string {
  const map = b.edgeProfiles ?? {};
  const edges = boardOutlineEdges(b);
  const by = new Map<string, OutlineEdge[]>();
  for (const [k, id] of Object.entries(map)) {
    const p = m.profiles[id];
    const e = edges[Number(k)];
    if (!p || !e) continue;
    const name = p.name.replace(/^hrana\s+/i, '');
    by.set(name, [...(by.get(name) ?? []), e]);
  }
  return [...by]
    .map(([name, list]) => {
      const where = [...new Set(list.map((e) => (e.bulge ? 'oblé rohy' : e.name)))];
      const length = Math.round(list.reduce((s, e) => s + e.length, 0));
      return `hrana: ${name} (${where.join(', ')}) ${length} mm`;
    })
    .join('; ');
}
