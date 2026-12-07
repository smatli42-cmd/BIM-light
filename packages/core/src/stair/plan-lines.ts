// Čáry schodiště v půdorysu (ČSN 01 3420, katalog-schodiste 22–24): boky ramen, hrany stupňů (podstupnice),
// obrysy podest a výstupní čára; rozdělené šikmou čarou řezu na část pod rovinou řezu (plně) a nad ní
// (čárkovaně). Čára řezu leží v rameni, kde přední hrany stupňů dosáhnou roviny řezu; `angle` = odklon od
// kolmice k ose ramene (Ardit „Úhel čáry řezu“ 30°). Jen geometrie, grafiku dodá draw.ts.
import { add, cross, dist, dot, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { subPolyline, polyLength } from './polyline.ts';
import { cutStation, splitPolyline, walkBreak, winderPieces } from './plan-winders.ts';
import { WALKLINE, withCustomSteps } from './plan-custom.ts';

export type Part = 'below' | 'above';

export interface PlanLine {
  readonly points: readonly Vec2[];
  readonly part: Part;
  readonly role: string;
  /** Výstupní čára: rameno (celé číslo) nebo kus přes podestu (n + 0,5). */
  readonly run?: number;
}

/** Čára řezu: bod na ose ramene a směr čáry. */
export interface BreakLine {
  readonly run: number;
  readonly at: Vec2;
  readonly dir: Vec2;
  /** Polovina délky čáry přes šířku ramene. */
  readonly half: number;
  /** Rameno se zabíhavými stupni: délka řezu po výstupní čáře a tečna výstupní čáry v řezu. */
  readonly s?: number;
  readonly t?: Vec2;
}

const runEnd = (r: StairRun) => add(r.start, mul(r.dir, r.treads * r.going));

/** Kde rovina řezu (z nad ±0) protne přední hrany stupňů; null = celé schodiště pod rovinou. */
export function breakLine(g: StairGeometry, cutZ: number, width: number, angleDeg: number): BreakLine | null {
  for (const r of g.layout.runs) {
    const { rise: h, going: b } = r;
    if (cutZ >= r.zEnd) continue;
    if (r.winders) {
      const s = cutStation(g, r, cutZ);
      const w = walkBreak(r, s, angleDeg);
      const half = r.width / 2 / Math.max(0.2, Math.cos((angleDeg * Math.PI) / 180));
      return { run: r.index, at: w.at, dir: w.dir, half, s, t: w.t };
    }
    const u = Math.min(r.treads * b, Math.max(0, ((cutZ - r.zStart - h) * b) / h));
    const a = (angleDeg * Math.PI) / 180;
    const n = leftNormal(r.dir);
    const dir = add(mul(n, Math.cos(a)), mul(r.dir, Math.sin(a)));
    return {
      run: r.index,
      at: add(r.start, mul(r.dir, u)),
      dir,
      half: r.width / 2 / Math.max(0.2, Math.cos(a)),
    };
  }
  return null;
}

/** Rozdělí úsečku čarou řezu na část před (pod) a za (nad). */
function splitSeg(p: Vec2, q: Vec2, br: BreakLine, runDir: Vec2): [Vec2[] | null, Vec2[] | null] {
  // Strana: znaménko vzdálenosti od čáry řezu, „před“ = proti směru výstupu.
  const side = (x: Vec2) => cross(br.dir, sub(x, br.at)) * Math.sign(cross(br.dir, runDir));
  const sp = side(p);
  const sq = side(q);
  if (sp <= 0 && sq <= 0) return [[p, q], null];
  if (sp >= 0 && sq >= 0) return [null, [p, q]];
  const t = sp / (sp - sq);
  const x = add(p, mul(sub(q, p), t));
  return sp < 0
    ? [
        [p, x],
        [x, q],
      ]
    : [
        [x, q],
        [p, x],
      ];
}

/** Čáry ramene (boky a hrany stupňů). */
function runSegs(r: StairRun): [Vec2, Vec2, string][] {
  const n = mul(leftNormal(r.dir), r.width / 2);
  const end = runEnd(r);
  const out: [Vec2, Vec2, string][] = [
    [sub(r.start, n), sub(end, n), 'bok ramene'],
    [add(r.start, n), add(end, n), 'bok ramene'],
  ];
  // Hrany z kostry (pravý → levý bod): po úpravě stopy nemusí být po stejném b ani kolmo. Výstupní stupeň
  // v úrovni podlahy (E7, treads = risers): zadní hrana navazuje na podlahu, jako hrana navíc se nekreslí.
  const edges = exitStep(r) ? r.edges.slice(0, -1) : r.edges;
  for (const [l, q] of edges) out.push([q, l, 'hrana stupně']);
  return out;
}

/** Rameno končí výstupním stupněm v úrovni podlahy (division.top = flush, E7). */
export const exitStep = (r: StairRun): boolean => r.treads === r.risers && r.edges.length > r.treads;

const edgeMid = (e: readonly [Vec2, Vec2]) => mul(add(e[0], e[1]), 0.5);

/** Výstupní čára ramene; s výstupním stupněm (E7) končí na jeho přední hraně – tam se vystoupí na podlahu. */
export function runWalk(r: StairRun): readonly Vec2[] {
  if (!exitStep(r) || r.treads < 1) return r.walk;
  const b = dist(edgeMid(r.edges[r.treads - 1] as [Vec2, Vec2]), edgeMid(r.edges[r.treads] as [Vec2, Vec2]));
  return subPolyline(r.walk, 0, Math.max(0, polyLength(r.walk) - b));
}

/** Výstupní čára: osa ramen přes podesty (lomy osy) od první do poslední podstupnice. */
export function walkline(g: StairGeometry): { points: Vec2[]; run: number }[] {
  const out: { points: Vec2[]; run: number }[] = [];
  g.layout.runs.forEach((r, i) => {
    const prev = g.layout.runs[i - 1];
    if (prev) {
      const corners = g.center.slice(prev.segment + 1, r.segment + 1);
      out.push({
        points: [prev.walk.at(-1) ?? runEnd(prev), ...corners, r.walk[0] ?? r.start],
        run: i - 0.5,
      });
    }
    out.push({ points: [...runWalk(r)], run: i });
  });
  return out;
}

/** Všechny čáry půdorysu rozdělené na část pod a nad rovinou řezu (bez řezu = vše pod); `overLanding` =
 * výstupní čára i přes podesty (volba stylu, E8 d), jinak každé rameno zvlášť. */
export function planLines(g: StairGeometry, br: BreakLine | null, overLanding = true): PlanLine[] {
  const partOf = (run: number): Part | 'split' =>
    !br || run < br.run ? 'below' : run > br.run ? 'above' : 'split';
  const out: PlanLine[] = [];
  const push = (p: Vec2, q: Vec2, run: number, role: string, dir: Vec2) => {
    const part = partOf(run);
    const w = role === WALKLINE ? { run } : {};
    if (part !== 'split' || !br)
      return out.push({ points: [p, q], part: part === 'split' ? 'below' : part, role, ...w });
    const [lo, hi] = splitSeg(p, q, br, dir);
    if (lo) out.push({ points: lo, part: 'below', role, ...w });
    if (hi) out.push({ points: hi, part: 'above', role, ...w });
    return out.length;
  };
  for (const r of g.layout.runs)
    if (r.winders) out.push(...winderLines(r, partOf(r.index), br));
    else for (const [p, q, role] of runSegs(r)) push(p, q, r.index, role, r.dir);
  const cutZ = br ? (g.layout.runs[br.run]?.zStart ?? 0) : Infinity;
  for (const l of g.layout.landings)
    out.push({
      points: [...l.outline, l.outline[0] as Vec2],
      part: l.z <= cutZ ? 'below' : 'above',
      role: 'podesta',
    });
  for (const w of walkline(g)) {
    if (!overLanding && !Number.isInteger(w.run)) continue;
    const wr = Number.isInteger(w.run) ? g.layout.runs[w.run] : undefined;
    if (wr?.winders) {
      out.push(...winderWalk(wr, partOf(wr.index), br));
      continue;
    }
    const segs = w.points.slice(1).map((q, i) => [w.points[i] as Vec2, q] as const);
    for (const [p, q] of segs) {
      const run = Math.ceil(w.run);
      const dir = dot(sub(q, p), sub(q, p)) > 0 ? sub(q, p) : { x: 1, y: 0 };
      if (Number.isInteger(w.run)) push(p, q, run, WALKLINE, dir);
      else
        out.push({
          points: [p, q],
          part: partOf(run - 1) === 'below' ? 'below' : 'above',
          role: WALKLINE,
          run: w.run,
        });
    }
  }
  return withCustomSteps(g, br, out);
}

/** Čáry ramene se zabíhavými stupni (okraje po stupních a hrany), rozdělené řezem. */
function winderLines(r: StairRun, part: Part | 'split', br: BreakLine | null): PlanLine[] {
  const b = r.going;
  const { sides, edges } = winderPieces(r);
  const out: PlanLine[] = [];
  const cut = part === 'split' && br?.s !== undefined && br.t ? { s: br.s, t: br.t } : null;
  const add = (pts: readonly Vec2[], at: number, role: string) => {
    if (!cut || !br) return out.push({ points: pts, part: part === 'above' ? 'above' : 'below', role });
    if (at < cut.s - 1.5 * b || at > cut.s + 1.5 * b)
      return out.push({ points: pts, part: at < cut.s ? 'below' : 'above', role });
    const [lo, hi] = splitPolyline(pts, br.at, br.dir, cut.t);
    for (const x of lo) out.push({ points: x, part: 'below', role });
    for (const x of hi) out.push({ points: x, part: 'above', role });
    return out.length;
  };
  // Okraj každé strany souvisle (vzor čáry nezačíná znovu u každého stupně – úzké stupně u zrcadla, K4a).
  for (const side of [0, 1]) {
    const from = out.length;
    sides.forEach((pair, i) => add(pair[side] as Vec2[], (i + 0.5) * b, 'bok ramene'));
    out.splice(from, out.length - from, ...joinRuns(out.slice(from)));
  }
  edges.forEach(([p, q], k) => add([q, p], k * b, 'hrana stupně'));
  return out;
}

/** Navazující úseky téže části (konec = začátek dalšího) spojené do jedné lomené čáry. */
function joinRuns(lines: readonly PlanLine[]): PlanLine[] {
  const out: PlanLine[] = [];
  for (const l of lines) {
    const last = out[out.length - 1];
    const end = last?.points[last.points.length - 1];
    if (last && end && last.part === l.part && dist(end, l.points[0] as Vec2) < 0.01)
      out[out.length - 1] = { ...last, points: [...last.points, ...l.points.slice(1)] };
    else out.push(l);
  }
  return out;
}

/** Výstupní čára ramene se zabíhavými stupni rozdělená v délce řezu. */
function winderWalk(r: StairRun, part: Part | 'split', br: BreakLine | null): PlanLine[] {
  const role = WALKLINE;
  const run = r.index;
  const walk = runWalk(r);
  if (part !== 'split' || br?.s === undefined)
    return [{ points: walk, part: part === 'above' ? 'above' : 'below', role, run }];
  const L = polyLength(walk);
  return [
    { points: subPolyline(walk, 0, br.s), part: 'below', role, run },
    { points: subPolyline(walk, br.s, L), part: 'above', role, run },
  ];
}
