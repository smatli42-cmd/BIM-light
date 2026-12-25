// Hrany v souboru geodeta (navrh-teren 3.2, T2) a body, které na nich leží.
import type { SurveyPoint, SurveyReading } from '../survey-types.ts';
import { LOWEST, type Based } from './base.ts';
import { byNumber, codeEdges } from './code-edges.ts';
import { placed, type Placing } from './coords.ts';
import { drawingEdges, type DrawnEdge } from './edge-lines.ts';
import { EdgeReader } from './edges.ts';
import type { SurveyFile } from './read.ts';

const round2 = (v: number) => Math.round(v * 1000) / 1000;

/** Hrany ze souboru: čáry výkresu a body s kódem hrany (ve výkresu podle čísel bodů). */
export function edgesIn(
  file: SurveyFile,
  reading: SurveyReading,
  placing: Placing,
  based: Based,
  raw: readonly (SurveyPoint | null)[],
): DrawnEdge[] {
  const codes = reading.edgeCodes ?? [];
  if (file.format === 'txt') return codeEdges(raw, codes);
  const up = (z: number, e: number, n: number) => round2(z + (z < LOWEST ? based.add(z, e, n) : 0));
  const lines = drawingEdges(file.drawing, reading, { at: (x, y) => placed(placing, x, y), up });
  return codes.length ? [...lines, ...codeEdges(byNumber(raw), codes)] : lines;
}

/** Body ležící na hranách: zředit se nesmí. */
export function onEdges(drawn: readonly DrawnEdge[], points: readonly SurveyPoint[]): Set<SurveyPoint> {
  const list = points.flatMap((p) => (p.z === null ? [] : [{ e: p.e, n: p.n, z: p.z, p }]));
  const reader = new EdgeReader(list, null);
  const at = new Map(list.map((x) => [`${x.e} ${x.n}`, x.p]));
  const lines = drawn.map((l) => reader.resolve({ id: '', kind: 'slope', name: '', vertices: l.vertices.map(({ e, n }) => ({ e, n })) })); // prettier-ignore
  return new Set(lines.flatMap((r) => r.vertices.flatMap((v) => (v.from === 'point' ? (at.get(`${v.e} ${v.n}`) ?? []) : [])))); // prettier-ignore
}
