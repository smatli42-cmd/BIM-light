// Rozhodnutí uživatele o hraně (navrh-teren 3.2, T2): stejné pro okno i příkaz terrain.setBreaklineHeights.
import type { Breakline, BreaklineKind, BreakVertex, EndRule } from '../breakline-types.ts';
import type { SurveyPoint } from '../survey-types.ts';
import { changePoints, headAndFoot } from './decide.ts';
import { isWall, wallPoints } from './edges.ts';

/** Zapsaná výška vrcholu (pořadí ve výkresu od 0); null ji zruší. */
export interface VertexHeight {
  readonly vertex: number;
  readonly z: number | null;
  readonly low?: number;
}
/** Změna hrany; neuvedené zůstane, null zruší. Konec s číslem = zapsaná výška konce. */
export interface EdgeChange {
  readonly kind?: BreaklineKind;
  readonly name?: string;
  readonly tolerance?: number;
  readonly height?: number | null;
  readonly lowSide?: 'left' | 'right' | null;
  readonly start?: EndRule | number | null;
  readonly end?: EndRule | number | null;
  readonly heights?: readonly VertexHeight[];
}

/** Zapíše nebo zruší výšku vrcholu; skutečnou výšku z výkresu zrušení nechá. */
function written(v: BreakVertex, h: VertexHeight): BreakVertex {
  const { e, n } = v;
  if (h.z === null) return v.from === 'manual' ? { e, n } : v;
  return { e, n, z: h.z, from: 'manual', ...(h.low !== undefined && { low: h.low }) };
}

function endOf(old: EndRule | undefined, next: EdgeChange['start']): EndRule | undefined {
  return next === undefined ? old : typeof next === 'number' || next === null ? undefined : next;
}

/** Volba konce ruší i výšku, která na něm byla zapsaná. */
const endHeight = (vertex: number, v: EdgeChange['start']): VertexHeight[] =>
  v === undefined ? [] : [{ vertex, z: typeof v === 'number' ? v : null }];

export function changeEdge(l: Breakline, c: EdgeChange): Breakline {
  const { start: s, end: e, height: h, lowSide: side, ...rest } = l;
  const heights = [
    ...endHeight(0, c.start),
    ...endHeight(l.vertices.length - 1, c.end),
    ...(c.heights ?? []),
  ];
  const vertices = l.vertices.map((v, i) => heights.filter((x) => x.vertex === i).reduce(written, v));
  const [start, end] = [endOf(s, c.start), endOf(e, c.end)];
  const height = c.height === undefined ? h : (c.height ?? undefined);
  const lowSide = c.lowSide === undefined ? side : (c.lowSide ?? undefined);
  return {
    ...rest,
    vertices,
    ...(c.kind && { kind: c.kind }),
    ...(c.name !== undefined && { name: c.name }),
    ...(c.tolerance !== undefined && { tolerance: c.tolerance }),
    ...(start && { start }),
    ...(end && { end }),
    ...(height !== undefined && { height }),
    ...(lowSide && { lowSide }),
  };
}

/** Body na zídce, kde čekaly dvě výšky: platí obě, hlava a pata. */
export function settledWalls(
  points: readonly SurveyPoint[],
  lines: readonly Breakline[],
): readonly SurveyPoint[] {
  const at = lines.filter(isWall).flatMap((l) => wallPoints(points, l));
  return at.length ? changePoints(points, at, headAndFoot) : points;
}
