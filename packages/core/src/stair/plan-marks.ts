// Značky výstupní čáry a zlomu v půdorysu schodiště (ČSN 01 3420; navrh-schodiste-2 část 5.1, doplněk E8).
// Výstupní čára každé rameno zvlášť: kroužek na hraně nástupního stupně, šipka na hraně výstupního (u výstupního
// stupně v úrovni podlahy tam, kde se vystoupí na podlahu, E7); volba stylu „i přes podestu“ = jedna čára
// s jedním kroužkem a jednou šipkou. Zlom = jedna tenká čára se zalomením (výchozí), dvojitá / jednoduchá šikmá
// jako volba. Velikosti v mm papíru (základ 29); grafiku (pero, typ čáry) dodá volající.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, angleOf, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { BreakLine, Part, PlanLine } from './plan-lines.ts';
import type { StairSymbol } from './symbol.ts';

const CIRCLE = 1; // poloměr kroužku výstupní čáry (mm papíru)
const ARROW = 3; // délka šipky (mm papíru)
const GAP = 1; // mezera dvojité čáry zlomu (mm papíru)
const ZIG = 1.5; // polovina šířky zalomení a jeho výška (mm papíru)

type Src = (role: string) => { elementId: string; role: string };

export function circle(c: Vec2, r: number): Vec2[] {
  return Array.from({ length: 17 }, (_, i) => {
    const t = (i / 16) * 2 * Math.PI;
    return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
  });
}

function arrow(tip: Vec2, from: Vec2, len: number): Vec2[] {
  const d = norm(sub(tip, from));
  const side = (s: number) => {
    const a = angleOf(d) + Math.PI + s * 0.35;
    return { x: tip.x + len * Math.cos(a), y: tip.y + len * Math.sin(a) };
  };
  return [side(1), tip, side(-1)];
}

/** Čáry zlomu přes celou šířku ramene; `k` = mm papíru → mm modelu. */
export function breakMarks(br: BreakLine, kind: StairSymbol['breakLine'], k: number): Vec2[][] {
  const perp = { x: -br.dir.y, y: br.dir.x };
  const one = (o: number) => {
    const c = add(br.at, mul(perp, o));
    return [add(c, mul(br.dir, -br.half)), add(c, mul(br.dir, br.half))];
  };
  if (kind === 'none') return [];
  if (kind === 'single') return [one(0)];
  if (kind === 'double') return [one((-GAP * k) / 2), one((GAP * k) / 2)];
  // ČSN 01 3420: jedna čára, uprostřed zalomení (dva šikmé kusy ve tvaru Z).
  const z = Math.min(ZIG * k, br.half / 2);
  const at = (t: number, o: number) => add(add(br.at, mul(br.dir, t)), mul(perp, o));
  return [[at(-br.half, 0), at(-z, 0), at(-z / 3, z), at(z / 3, -z), at(z, 0), at(br.half, 0)]];
}

/** Kroužky a šipky výstupní čáry ze zobrazených kusů čáry (`walk` = kusy s rolí výstupní čára). */
export function walkMarks(
  walk: readonly PlanLine[],
  starts: readonly Vec2[],
  sym: StairSymbol,
  stroke: (p: Part) => Stroke,
  k: number,
  src: Src,
): Primitive[] {
  const groups = sym.walkOverLanding
    ? [{ start: starts[0], pieces: walk }]
    : starts.map((start, i) => ({ start, pieces: walk.filter((l) => l.run === i) }));
  const out: Primitive[] = [];
  for (const { start, pieces } of groups) {
    const first = pieces.find((l) => start && near(l.points[0] as Vec2, start));
    if (first && start)
      out.push({
        kind: 'line',
        points: circle(start, CIRCLE * k),
        closed: true,
        stroke: stroke(first.part),
        source: src('kroužek výstupní čáry'),
      });
    const last = pieces[pieces.length - 1];
    if (!last || last.points.length < 2) continue;
    const [p, q] = [last.points[last.points.length - 2] as Vec2, last.points[last.points.length - 1] as Vec2];
    out.push({
      kind: 'line',
      points: arrow(q, p, ARROW * k),
      closed: false,
      stroke: stroke(last.part),
      source: src('šipka výstupní čáry'),
    });
  }
  return out;
}

const near = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 1;
