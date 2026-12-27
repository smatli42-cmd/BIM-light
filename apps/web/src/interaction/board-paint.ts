// Náhled úkonu na desce: zvýrazněná plocha, těleso pod kurzorem, u čalounění prošití a živé míry od levé a horní hrany.
import { faceFrame, spotPoint, type Id, type JobPlan, type Vec2, type Vec3 } from '@bim-light/core';
import { AUX, drawSnapMarker, FLASH, seg, SELECT, type Ctx } from '../render/overlay.ts';
import { placeStateOf } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { boardPlan } from './board-placer.ts';
import { ringPath, seams, type Project } from './item-paint.ts';
import { paintFace, paintSpan } from './place-paint.ts';

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Obrys průmětu konvexního tělesa. */
export function hull(points: readonly Vec2[]): Vec2[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (all: readonly Vec2[]) => {
    const out: Vec2[] = [];
    for (const p of all) {
      while (out.length > 1 && cross(out[out.length - 2] as Vec2, out[out.length - 1] as Vec2, p) <= 0)
        out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return pts.length < 3 ? pts : [...half(pts), ...half([...pts].reverse())];
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
const far = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

const SEAMS: Readonly<Record<string, string>> = {
  'upholstery-piped': 'piped',
  'upholstery-channels-v': 'channelsV',
  'upholstery-channels-h': 'channelsH',
  'upholstery-squares': 'squares',
  'upholstery-diamonds': 'diamonds',
};
/** Rozteč prošití v náhledu, než ji určí typ vzoru (mm). */
const PITCH = 110;

function paintSeams(ctx: Ctx, to: Project, p: JobPlan, template: string) {
  for (const [a, b, c, d] of p.fields) {
    const at = (x: number, y: number) => to(mix(mix(a, b, x), mix(d, c, x), y));
    const size = { width: far(a, b), height: far(a, d), pitch: PITCH };
    for (const [x0, y0, x1, y1] of seams({ ...size, pattern: SEAMS[template] ?? 'plain' }))
      seg(ctx, at(x0, y0), at(x1, y1));
  }
}

function paintMeasures(ctx: Ctx, to: Project, s: Session, id: Id, p: JobPlan) {
  const f = faceFrame(s.model, p.spot.host, p.spot.side);
  const st = placeStateOf(id);
  if (!f || !st) return;
  const at = (q: Vec2) => to(spotPoint(f, p.spot.side, q.x, q.y));
  for (const e of p.spans) {
    const own = st.typed[e.key];
    const write = !!own && st.field === e.key;
    paintSpan(ctx, at(e.a), at(e.b), write ? `${own} ↵` : String(Math.round(e.mm)), write);
  }
  const pts = f.rings.flat();
  const range = (k: 'x' | 'y') =>
    [Math.min(...pts.map((q) => q[k])), Math.max(...pts.map((q) => q[k]))] as const;
  ctx.save();
  ctx.strokeStyle = AUX;
  ctx.setLineDash([6, 4]);
  for (const g of p.guides) {
    const [a, b] = range(g.axis === 'u' ? 'y' : 'x');
    if (g.axis === 'u') seg(ctx, at({ x: g.at, y: a }), at({ x: g.at, y: b }));
    else seg(ctx, at({ x: a, y: g.at }), at({ x: b, y: g.at }));
  }
  ctx.restore();
}

/** Náhled úkonu; vrací příkaz, který by klik spustil (pro testy a data-place). */
export function paintJob(ctx: Ctx, to: Project, s: Session, id: Id): { readonly mount: unknown } | null {
  const job = placeStateOf(id)?.t.job;
  const p = boardPlan(s, id);
  if (!job || !p) return null;
  paintFace(ctx, to, s.model, p.spot);
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.fillStyle = SELECT;
  ctx.lineWidth = 1.5;
  for (const solid of p.solids) {
    ctx.beginPath();
    ringPath(ctx, hull(solid.map(to)));
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  }
  for (const line of p.lines) {
    ctx.beginPath();
    ringPath(ctx, line.map(to));
    ctx.stroke();
  }
  if (job.kind === 'soft') paintSeams(ctx, to, p, job.template);
  ctx.restore();
  paintMeasures(ctx, to, s, id, p);
  const pts = (p.solids.length ? p.solids.flat() : faceMiddle(s, p)).map(to);
  const mid = { x: avg(pts.map((q) => q.x)), y: avg(pts.map((q) => q.y)) };
  // Značka přichycení pod tělesem, ať popisek nezakryje míru ani náhled.
  const low = Math.max(...pts.map((q) => q.y)) + 24;
  ctx.textAlign = 'start';
  if (p.label) drawSnapMarker(ctx, { x: mid.x, y: low }, p.label);
  if (p.problem) paintProblem(ctx, mid, p.problem);
  return { mount: p.problem ? { problem: p.problem } : p.command };
}

const avg = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);

function faceMiddle(s: Session, p: JobPlan): Vec3[] {
  const f = faceFrame(s.model, p.spot.host, p.spot.side);
  return f ? f.rings.flat().map((q) => spotPoint(f, p.spot.side, q.x, q.y)) : [];
}

function paintProblem(ctx: Ctx, at: Vec2, text: string) {
  ctx.fillStyle = FLASH;
  ctx.font = `${uiPx(12)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, at.x, at.y - 10);
  ctx.textAlign = 'start';
}
