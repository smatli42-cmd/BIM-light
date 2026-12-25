// Terénní hrany z kódů bodů (navrh-teren 3.2, T2): body se stejným kódem, které jdou po sobě v seznamu nebo podle čísla.
import type { BreaklineKind } from '../breakline-types.ts';
import type { SurveyPoint } from '../survey-types.ts';
import { codeMeaning } from './codes.ts';
import { kindOf, split, type DrawnEdge } from './edge-lines.ts';

/** Dál od sebe už body téhož kódu jednu hranu netvoří (m). */
const NEXT = 30;
/** Zlom ostřejší než 30° je návrat zpátky, ne hrana. */
const BACK = Math.cos((150 * Math.PI) / 180);

interface Vertex {
  readonly e: number;
  readonly n: number;
  readonly z: null;
}
const far = (a: Vertex, b: Vertex) => Math.hypot(a.e - b.e, a.n - b.n);

/** Vrací se čára ve vrcholu `i` zpátky? */
function turnsBack(l: readonly Vertex[], i: number): boolean {
  const [a, b, c] = [l[i - 1], l[i], l[i + 1]];
  if (!a || !b || !c) return false;
  const size = far(a, b) * far(b, c);
  return size > 0 && ((b.e - a.e) * (c.e - b.e) + (b.n - a.n) * (c.n - b.n)) / size < BACK;
}

/** Geodet občas vezme první dva body opačně: srovná se jen začátek nebo konec, jinde se čára v návratu rozdělí. */
function unfolded(l: readonly Vertex[]): Vertex[][] {
  const v = [...l];
  const n = v.length;
  if (n > 2 && turnsBack(v, 1)) v.splice(0, 2, v[1] as Vertex, v[0] as Vertex);
  if (n > 3 && turnsBack(v, n - 2)) v.splice(n - 2, 2, v[n - 1] as Vertex, v[n - 2] as Vertex);
  const out: Vertex[][] = [[]];
  v.forEach((p, i) => {
    out.at(-1)?.push(p);
    if (turnsBack(v, i)) out.push([p]);
  });
  return out;
}

/** Body výkresu v pořadí jejich čísel; bez čísla nejde poznat, co jde po čem. */
export const byNumber = (points: readonly (SurveyPoint | null)[]): SurveyPoint[] =>
  points
    .filter((p): p is SurveyPoint => !!p?.no && p.issue !== 'orphan')
    .sort((a, b) => a.no.length - b.no.length || (a.no < b.no ? -1 : a.no > b.no ? 1 : 0));

/** Body s kódem hrany, které jdou po sobě. */
export function codeEdges(points: readonly (SurveyPoint | null)[], codes: readonly string[]): DrawnEdge[] {
  const out: { name: string; kind: BreaklineKind; vertices: Vertex[] }[] = [];
  let last: SurveyPoint | null = null;
  for (const p of points) {
    const on = p?.code !== undefined && codes.includes(p.code) && p.state !== 'excluded';
    if (on) {
      const code = p.code as string;
      const v = { e: p.e, n: p.n, z: null };
      const near = last?.code === code && Math.hypot(last.e - p.e, last.n - p.n) <= NEXT;
      if (near) out.at(-1)?.vertices.push(v);
      else out.push({ name: code, kind: codeMeaning(code)?.kind ?? kindOf(code), vertices: [v] });
    }
    last = on ? p : null;
  }
  return out
    .flatMap((l) => unfolded(l.vertices).map((vertices): DrawnEdge => ({ ...l, byCode: true, vertices })))
    .filter((l) => l.vertices.length > 1)
    .flatMap(split);
}
