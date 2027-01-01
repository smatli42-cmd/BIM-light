// Čáry řezaných konstrukcí (základy 5, 11; plán stěn Z2, Z6; NZ4): obrys sjednocený přes sousední prvky,
// hranice vrstev mezi různými materiály, hranice nosného jádra, dělicí čára stejného materiálu. Společné pro
// půdorys stěn i řez (stěny, desky, střechy po vrstvách). Čáry dodají položky kresby prvku (layered/look.ts),
// vypnutá položka = nic; co se při které podrobnosti kreslí, je v katalogu položek. Čáru vrstvy zvolenou ve
// skladbě (WallLayer.line) přidá marked-lines.ts.
import { setEdgeOwners } from '../drawing/edge-owners.ts';
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import { chain } from '../junction/chain.ts';
import { neighbours, subEdges, type EdgeSet, type SubEdge } from '../junction/edges.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { CutLook } from '../layered/look.ts';
import type { LayerMark } from '../layered/marks.ts';
import { onCap } from './draw-extras.ts';
import { clearOfOutline, markedLine, sheetEdge } from './marked-lines.ts';

/** Prvek s čarami řezu; `hiddenCaps` = úsečky obrysu, které se nekreslí (čela bez endLines). */
export interface CutLineItem {
  readonly elementId: Id;
  readonly look: Pick<CutLook, 'outline' | 'layer' | 'core' | 'seam' | 'mark'>;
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
  /** Čára vrstvy zvolená ve skladbě (layered/marks.ts). */
  readonly mark?: LayerMark;
}

type Role = 'obrys' | 'hranice vrstvy' | 'čára vrstvy' | 'hranice jádra' | 'dělicí čára';
export interface EdgeLine {
  readonly role: Role;
  readonly stroke: Stroke;
  /** Čára tenké vrstvy: její tloušťka (mm); u obrysu by se zdvojila. */
  readonly sheet?: number;
}

const edge = (role: Role, stroke: Stroke | null | undefined): EdgeLine | null =>
  stroke ? { role, stroke } : null;

/**
 * Co se kreslí na dílčí hraně kusu `p` proti sousedovi `q`: obrys (za ní nic), dělicí čára, hranice jádra nebo
 * vrstvy. Mezi dvěma prvky stačí čára jednoho z nich – hrubá stěna u desky hranici nezruší.
 */
function lineOf(
  items: readonly CutLineItem[],
  p: CutLinePiece,
  q: CutLinePiece | null,
  emitter: boolean,
  ends: () => readonly [Vec2, Vec2],
): EdgeLine | null {
  const a = (items[p.item] as CutLineItem).look;
  if (!q) return edge('obrys', a.outline);
  if (q.item !== p.item && (p.outline || q.outline)) {
    const [i, j] = [p.outline ?? 0, q.outline ?? 0];
    return i > j || (i === j && emitter) ? edge('obrys', a.outline) : null;
  }
  if (q.item === p.item && q.layer === p.layer) return null;
  const b = (items[q.item] as CutLineItem).look;
  if (q.item !== p.item && q.materialId === p.materialId)
    return emitter ? edge('dělicí čára', a.seam ?? b.seam) : null;
  const core = p.core !== q.core ? (a.core ?? b.core) : null;
  if (core) return emitter ? edge('hranice jádra', core) : null;
  const marked = p.mark || q.mark ? markedLine([p, a.mark], [q, b.mark], ends(), emitter) : undefined;
  if (marked !== undefined) return marked;
  const layer = emitter ? (a.layer ?? b.layer) : null;
  return layer && sheetEdge([p, a.mark], [q, b.mark], ends) ? null : edge('hranice vrstvy', layer);
}

/** Hrana ke kreslení; `beside` = prvek z druhé strany (spára patří oběma). */
type SharedEdge = SubEdge & { readonly beside: number | null };

interface Group {
  readonly stroke: Stroke;
  readonly role: Role;
  readonly sheet: number;
  readonly edges: SharedEdge[];
}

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
  const groups = new Map<string, Group>();
  set.edges.forEach((e, i) => {
    const j = nb[i] ?? -1;
    const other = j >= 0 ? (set.edges[j] as SubEdge).owner : -1;
    const p = pieces[e.owner] as CutLinePiece;
    const q = other >= 0 ? (pieces[other] as CutLinePiece) : null;
    const ends = () => [set.points[e.ia] as Vec2, set.points[e.ib] as Vec2] as const;
    const line = lineOf(items, p, q, e.owner < other, ends);
    if (!line || (line.role === 'obrys' && isHiddenCap(e))) return;
    const { role, stroke, sheet = 0 } = line;
    const k = `${role}|${stroke.pen}|${stroke.color}|${stroke.lineType}|${sheet}`;
    const grp = groups.get(k) ?? { stroke, role, sheet, edges: [] };
    grp.edges.push({ ...e, beside: q?.item ?? null });
    groups.set(k, grp);
  });
  return [...groups.values()].flatMap((g) => lines(items, pieces, set, g, groups));
}

/** Lomené čáry jedné skupiny hran. */
function lines(
  items: readonly CutLineItem[],
  pieces: readonly CutLinePiece[],
  all: EdgeSet,
  g: Group,
  groups: ReadonlyMap<string, Group>,
): Primitive[] {
  const { stroke, role, sheet } = g;
  const strong = () => [...groups.values()].filter((x) => x.role === 'obrys' || x.role === 'hranice jádra');
  const { set, edges } = sheet
    ? clearOfOutline(
        all,
        g.edges,
        strong().flatMap((x) => x.edges),
        sheet,
      )
    : { set: all, edges: g.edges };
  const out: Primitive[] = [];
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
  return out;
}
