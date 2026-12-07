// Vlastní obrysy stupňů v půdorysu (atyp, etapa K3): obrys stupně nahradí čáry kostry – boky ramene a hrany
// stupňů uvnitř obrysu zmizí (nášlap je jedna plocha), obrys se kreslí jako hrana stupně. Výstupní čára zůstává
// (značka, ne hrana). Pod / nad rovinou řezu podle polohy stupně vůči čáře řezu.
import { add, cross, dist, dot, mid, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { BreakLine, Part, PlanLine } from './plan-lines.ts';

/** Role výstupní čáry v půdorysu (plan-lines ji kreslí, atyp ji nechá i uvnitř obrysu stupně). */
export const WALKLINE = 'výstupní čára';
import type { SkeletonStep } from './skeleton-types.ts';

/** Leží bod uvnitř mnohoúhelníku (ne na hraně – tolerance 0,5 mm)? */
export function strictlyInside(p: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i] as Vec2, poly[j] as Vec2];
    const ab = sub(b, a);
    const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(dot(ab, ab), 1e-12)));
    if (dist(p, add(a, mul(ab, t))) < 0.5) return false;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Parametry t (0…1) průsečíků úsečky p → q s hranami mnohoúhelníku. */
function cuts(p: Vec2, q: Vec2, poly: readonly Vec2[]): number[] {
  const d = sub(q, p);
  const out: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = [poly[i] as Vec2, poly[(i + 1) % poly.length] as Vec2];
    const e = sub(b, a);
    const den = cross(d, e);
    if (Math.abs(den) < 1e-9) continue;
    const t = cross(sub(a, p), e) / den;
    const u = cross(sub(a, p), d) / den;
    if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) out.push(t);
  }
  return out;
}

/** Části úsečky mimo všechny obrysy. */
export function outsideParts(p: Vec2, q: Vec2, polys: readonly (readonly Vec2[])[]): [Vec2, Vec2][] {
  const ts = [0, ...polys.flatMap((poly) => cuts(p, q, poly)), 1].sort((a, b) => a - b);
  const at = (t: number) => add(p, mul(sub(q, p), t));
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
    if (t1 - t0 < 1e-9) continue;
    if (polys.some((poly) => strictlyInside(at((t0 + t1) / 2), poly))) continue;
    const last = out[out.length - 1];
    if (last && dist(last[1], at(t0)) < 1e-6) last[1] = at(t1);
    else out.push([at(t0), at(t1)]);
  }
  return out;
}

/** Stupeň pod / nad rovinou řezu (podle ramene čáry řezu a polohy přední hrany vůči ní). */
function stepPart(g: StairGeometry, x: SkeletonStep, br: BreakLine | null): Part {
  if (!br || x.flight < br.run) return 'below';
  if (x.flight > br.run) return 'above';
  const r = g.layout.runs[x.flight];
  if (!r || r.winders) return x.z <= (r?.zStart ?? 0) + (r?.rise ?? 0) * 2 ? 'below' : 'above';
  const u = (v: Vec2) => dot(sub(v, r.start), r.dir);
  return u(mid(x.front[0], x.front[1])) < u(br.at) ? 'below' : 'above';
}

/** Čáry půdorysu s vlastními obrysy stupňů (bez vlastních obrysů beze změny). */
export function withCustomSteps(g: StairGeometry, br: BreakLine | null, lines: PlanLine[]): PlanLine[] {
  const custom = g.skeleton.steps.filter((x) => x.custom && x.outline);
  if (!custom.length) return lines;
  const polys = custom.map((x) => x.outline as readonly Vec2[]);
  const out: PlanLine[] = [];
  for (const l of lines) {
    if (l.role === WALKLINE) {
      out.push(l);
      continue;
    }
    for (let i = 0; i < l.points.length - 1; i++)
      for (const seg of outsideParts(l.points[i] as Vec2, l.points[i + 1] as Vec2, polys))
        out.push({ ...l, points: seg });
  }
  for (const x of custom) {
    const pts = x.outline as readonly Vec2[];
    out.push({ points: [...pts, pts[0] as Vec2], part: stepPart(g, x, br), role: 'obrys stupně' });
  }
  return out;
}
