// Čáry řezaných konstrukcí (základy 5, 11; plán stěn Z2, Z6; NZ4): obrys sjednocený přes sousední prvky,
// hranice vrstev mezi různými materiály, hranice nosného jádra, dělicí čára stejného materiálu. Společné pro
// půdorys stěn i řez (stěny, desky, střechy po vrstvách). Čáry dodají položky kresby prvku (layered/look.ts),
// vypnutá položka = nic; co se při které podrobnosti kreslí, je v katalogu položek.
import { setEdgeOwners } from '../drawing/edge-owners.ts';
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import { chain } from '../junction/chain.ts';
import { neighbours, subEdges, type SubEdge } from '../junction/edges.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { CutLook } from '../layered/look.ts';
import { onCap } from './draw-extras.ts';

/** Prvek s čarami řezu; `hiddenCaps` = úsečky obrysu, které se nekreslí (čela bez endLines). */
export interface CutLineItem {
  readonly elementId: Id;
  readonly look: Pick<CutLook, 'outline' | 'layer' | 'core' | 'seam'>;
  readonly hiddenCaps: readonly [Vec2, Vec2][];
}

/** Jeden mnohoúhelník vrstvy: ke kterému prvku a vrstvě patří. */
export interface CutLinePiece {
  readonly polygon: readonly Vec2[];
  readonly item: number;
  readonly layer: number;
  readonly materialId: Id;
  readonly core: boolean;
  /**
   * Vlastní obrys i proti jinému prvku (trám v řezu konstrukce), číslo = pořadí přednosti: sdílenou hranu
   * dvou trámů kreslí ten s předností (ořezávající), takže jeho obrys zůstane celý.
   */
  readonly outline?: number;
}

type Role = 'obrys' | 'hranice vrstvy' | 'hranice jádra' | 'dělicí čára';
interface EdgeLine {
  readonly role: Role;
  readonly stroke: Stroke;
}

const edge = (role: Role, stroke: Stroke | null | undefined): EdgeLine | null =>
  stroke ? { role, stroke } : null;

/**
 * Co se kreslí na dílčí hraně kusu `p` proti sousedovi `q`: obrys (za ní nic), dělicí čára, hranice jádra nebo
 * vrstvy. Mezi dvěma prvky stačí čára jednoho z nich – hrubá stěna u desky hranici nezruší.
 */
function lineOf(items: readonly CutLineItem[], p: CutLinePiece, q: CutLinePiece | null, emitter: boolean) {
  const a = (items[p.item] as CutLineItem).look;
  if (!q) return edge('obrys', a.outline);
  if (q.item !== p.item && (p.outline || q.outline)) {
    const [i, j] = [p.outline ?? 0, q.outline ?? 0];
    return i > j || (i === j && emitter) ? edge('obrys', a.outline) : null;
  }
  if (!emitter || (q.item === p.item && q.layer === p.layer)) return null;
  const b = (items[q.item] as CutLineItem).look;
  if (q.item !== p.item && q.materialId === p.materialId) return edge('dělicí čára', a.seam ?? b.seam);
  const core = p.core !== q.core ? (a.core ?? b.core) : null;
  return core ? edge('hranice jádra', core) : edge('hranice vrstvy', a.layer ?? b.layer);
}

/** Hrana ke kreslení; `beside` = prvek z druhé strany (spára patří oběma). */
type SharedEdge = SubEdge & { readonly beside: number | null };

/** Čáry všech prvků najednou; `weld` = jak daleko od sebe smí být společné body (mm), výchozí jako napojení stěn. */
export function drawCutLines(
  items: readonly CutLineItem[],
  pieces: readonly CutLinePiece[],
  weld?: number,
): Primitive[] {
  const set = subEdges(
    pieces.map((p) => p.polygon),
    weld,
  );
  const nb = neighbours(set);
  const isHiddenCap = (e: SubEdge) =>
    ((items[(pieces[e.owner] as CutLinePiece).item] as CutLineItem).hiddenCaps ?? []).some((c) =>
      onCap(set.points[e.ia] as Vec2, set.points[e.ib] as Vec2, c),
    );
  // Čáry se stejným perem, barvou a typem se skládají přes prvky: roh je jedna souvislá čára.
  const groups = new Map<string, { stroke: Stroke; role: Role; edges: SharedEdge[] }>();
  set.edges.forEach((e, i) => {
    const j = nb[i] ?? -1;
    const other = j >= 0 ? (set.edges[j] as SubEdge).owner : -1;
    const p = pieces[e.owner] as CutLinePiece;
    const q = other >= 0 ? (pieces[other] as CutLinePiece) : null;
    const line = lineOf(items, p, q, e.owner < other);
    if (!line || (line.role === 'obrys' && isHiddenCap(e))) return;
    const { role, stroke } = line;
    const k = `${role}|${stroke.pen}|${stroke.color}|${stroke.lineType}`;
    const grp = groups.get(k) ?? { stroke, role, edges: [] };
    grp.edges.push({ ...e, beside: q?.item ?? null });
    groups.set(k, grp);
  });
  const out: Primitive[] = [];
  for (const { stroke, role, edges } of groups.values()) {
    for (const run of chain(set, edges)) {
      const idOf = (item: number) => (items[item] as CutLineItem).elementId;
      const mine = (e: SharedEdge) => idOf((pieces[e.owner] as CutLinePiece).item);
      const source: PrimitiveSource = { elementId: mine(edges[run.first] as SharedEdge), role };
      setEdgeOwners(
        source,
        run.edges.map((i) => {
          const e = edges[i] as SharedEdge;
          const ids = [mine(e), ...(e.beside === null ? [] : [idOf(e.beside)])];
          return { a: set.points[e.ia] as Vec2, b: set.points[e.ib] as Vec2, elementIds: [...new Set(ids)] };
        }),
      );
      out.push({ kind: 'line', points: run.points, closed: run.closed, stroke, source });
    }
  }
  return out;
}
