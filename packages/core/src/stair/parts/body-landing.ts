// Napojení tělesa ramene na podestu (C7 bod 5, hlášení uživatele 2026-12-09; Archicad / Revit monolit):
// - konec ramene na podestě: spodní líc ramene pokračuje pod podestu až do průsečíku se spodním lícem její
//   desky (zalomení v jedné čáře), zubatý spodek doplní sloupek pod hranou podesty;
// - pod obkladem poslední podstupnice těleso dosáhne k desce podesty;
// - začátek ramene na podestě: těleso sahá až k hraně podesty i pod obkladem první podstupnice (bez mezery).
// Deska podesty má tloušťku dílu svisle, deska ramene kolmo ke sklonu – v průsečíku se potkají.
import { dot, sub, type Vec2 } from '../../geometry/index.ts';
import { runPoint } from '../run-steps.ts';
import type { StairLanding, StairRun } from '../layout.ts';
import { box, type RunCtx, type Sec } from './frame.ts';
import type { StairBodyPart } from './types.ts';

/** Spodní líc rovnoběžné desky ramene v poloze u (kořeny stupňů posunuté o tloušťku kolmo ke sklonu). */
export function soffitAt(c: RunCtx, p: StairBodyPart): (u: number) => number {
  const h = c.run.rise;
  const b = c.run.going || 1;
  const t = p.thickness / Math.cos(Math.atan2(h, b));
  return (u) => c.run.zStart - c.tread + ((u - c.riser) * h) / b - t;
}

/** Vzdálenost bodu od obrysu podesty (0 = na hraně). */
function gap(o: readonly Vec2[], q: Vec2): number {
  return Math.min(
    ...o.map((a, i) => {
      const b = o[(i + 1) % o.length] as Vec2;
      const d = sub(b, a);
      const t = Math.max(0, Math.min(1, dot(sub(q, a), d) / (dot(d, d) || 1)));
      return Math.hypot(q.x - a.x - d.x * t, q.y - a.y - d.y * t);
    }),
  );
}

/**
 * Podesta u bodu q (střed hrany ramene) ve výšce z: ve stejné výšce a nejblíž hraně ramene (dvě podesty ve
 * stejné výšce se nespletou); dál než 50 mm = žádná.
 */
export function landingAtPoint(landings: readonly StairLanding[], q: Vec2, z: number) {
  const near = landings
    .filter((l) => Math.abs(l.z - z) < 1)
    .map((l) => ({ l, d: gap(l.outline, q) }))
    .sort((a, b) => a.d - b.d)[0];
  return near && near.d < 50 ? near.l : undefined;
}

/** Podesta, na které rovné rameno v poloze u (osa) a výšce z začíná / končí. */
export const landingNear = (landings: readonly StairLanding[], run: StairRun, u: number, z: number) =>
  landingAtPoint(landings, runPoint(run, u, 0), z);

const landingAt = (c: RunCtx, z: number, u: number): StairLanding | undefined =>
  landingNear(c.g.layout.landings, c.run, u, z);

/** Spodní líc desky podesty na úrovni z. */
export const landingSoffit = (c: RunCtx, p: StairBodyPart, z: number) => z - c.landingTread - p.thickness;

/** Průřezy doplňku těla u podest (prázdné, když díl na podesty nepokračuje). */
export function landingJoins(c: RunCtx, p: StairBodyPart): Sec[] {
  if (!p.landings) return [];
  const out: Sec[] = [];
  const start = c.run.index > 0 ? landingAt(c, c.run.zStart, c.edge(0)) : undefined;
  if (start && c.riser > 0) {
    const u = c.edge(0);
    out.push(box(u, u + c.riser, landingSoffit(c, p, c.run.zStart), c.run.zStart - c.landingTread));
  }
  const end = c.head ? undefined : landingAt(c, c.run.zEnd, c.edge(c.run.treads));
  if (end) out.push(...endKnee(c, p, end));
  return out.filter((s) => s.length);
}

function endKnee(c: RunCtx, p: StairBodyPart, l: StairLanding): Sec[] {
  const u0 = c.edge(c.run.treads) + c.riser;
  const zl = landingSoffit(c, p, l.z);
  const last = c.top(c.run.treads) - c.tread;
  // Pod obkladem poslední podstupnice: od posledního stupně k desce podesty (podesta začíná na hraně).
  const under = box(c.edge(c.run.treads), u0, last, zl);
  if (p.bottom === 'stepped') return [under, box(u0, u0 + p.thickness, last - p.thickness, zl)];
  if (p.bottom !== 'parallel') return [under];
  const knee = kneeSec(c.run, l, u0, soffitAt(c, p), zl);
  return knee ? [under, knee] : [under];
}

/**
 * Klín pod podestou na konci ramene (u0 = konec tělesa, soffit = spodní líc ramene, zl = spodní líc podesty):
 * od konce ramene k průsečíku spodních líců; podesta kratší než průsečík klín utne svisle. null = není potřeba.
 */
export function kneeSec(
  run: StairRun,
  l: StairLanding,
  u0: number,
  soffit: (u: number) => number,
  zl: number,
): Sec | null {
  const s0 = soffit(u0);
  if (s0 >= zl - 0.5) return null;
  // Podesta končí nejdál tady (průmět obrysu do osy ramene).
  const uMax = Math.max(...l.outline.map((q) => dot(sub(q, run.start), run.dir)));
  if (uMax <= u0 + 0.5) return null;
  const ux = u0 + ((zl - s0) * (run.going || 1)) / run.rise;
  if (ux <= uMax)
    return [
      [u0, s0],
      [ux, zl],
      [u0, zl],
    ];
  return [
    [u0, s0],
    [uMax, soffit(uMax)],
    [uMax, zl],
    [u0, zl],
  ];
}
