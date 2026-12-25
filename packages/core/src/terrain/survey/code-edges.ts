// Terénní hrany z kódů bodů (navrh-teren 3.2, T2): body se stejným kódem, které jdou po sobě.
import type { BreaklineKind } from '../breakline-types.ts';
import type { SurveyPoint } from '../survey-types.ts';
import { kindOf, split, type DrawnEdge } from './edge-lines.ts';

/** Dál od sebe už body téhož kódu jednu hranu netvoří (m). */
const NEXT = 30;

/** Body s kódem hrany, které jdou v seznamu po sobě. */
export function codeEdges(points: readonly (SurveyPoint | null)[], codes: readonly string[]): DrawnEdge[] {
  const out: { name: string; kind: BreaklineKind; vertices: { e: number; n: number; z: null }[] }[] = [];
  let last: SurveyPoint | null = null;
  for (const p of points) {
    const on = p?.code !== undefined && codes.includes(p.code) && p.state !== 'excluded';
    if (on) {
      const v = { e: p.e, n: p.n, z: null };
      const near = last?.code === p.code && Math.hypot(last.e - p.e, last.n - p.n) <= NEXT;
      if (near) out.at(-1)?.vertices.push(v);
      else out.push({ name: p.code as string, kind: kindOf(p.code as string), vertices: [v] });
    }
    last = on ? p : null;
  }
  return out.filter((l) => l.vertices.length > 1).flatMap(split);
}
