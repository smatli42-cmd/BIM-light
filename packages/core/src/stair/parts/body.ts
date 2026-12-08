// Těleso pod stupni (`body`, K2): ŽB deska ramene se stupni. Každý stupeň je konvexní průřez protažený přes
// šířku ramene. Obklad (stupnice, podstupnice) těleso sníží o tloušťku stupnice a posune o tloušťku
// podstupnice dozadu – hotové hrany stupňů zůstávají na kostře. Spodek: rovnoběžně se sklonem (tloušťka kolmo),
// zubatý (lomenice – tloušťka svisle i vodorovně) nebo vodorovně (plné stupně) na nosnou úroveň.
import type { StairSolid } from '../solids.ts';
import { landingJoins, landingSoffit, soffitAt } from './body-landing.ts';
import { bearingLevel, clipFoot, endExtra } from './ends.ts';
import { box, clipZ, extrude, type RunCtx, type Sec } from './frame.ts';
import type { StairBodyPart } from './types.ts';

/**
 * Průřez stupně k pro rovnoběžný spodek: podhled = čára kořenů stupňů (vnitřní rohy, kde podstupnice potká
 * stupnici) posunutá o tloušťku kolmo ke sklonu (Revit *Structural depth*, Archicad tloušťka konstrukce).
 */
function parallel(c: RunCtx, p: StairBodyPart, k: number, floor: number): Sec {
  const u0 = c.edge(k - 1) + c.riser;
  const u1 = c.edge(k) + c.riser;
  const top = c.top(k) - c.tread;
  const soffit = soffitAt(c, p);
  const bot = (u: number) => Math.min(top - 10, Math.max(soffit(u), floor));
  const sec: Sec = [[u0, bot(u0)]];
  const [s0, s1] = [soffit(u0), soffit(u1)];
  if (s0 < floor && s1 > floor) sec.push([u0 + ((floor - s0) / (s1 - s0)) * (u1 - u0), floor]);
  sec.push([u1, bot(u1)], [u1, top], [u0, top]);
  return sec;
}

/** Zubatý spodek (lomenice): sloupek pod podstupnicí a deska pod stupnicí, obojí tloušťky t. */
function stepped(c: RunCtx, p: StairBodyPart, k: number, floor: number): Sec[] {
  const t = p.thickness;
  const u0 = c.edge(k - 1) + c.riser;
  const u1 = c.edge(k) + c.riser;
  const top = c.top(k) - c.tread;
  const prev = c.top(k - 1) - (k > 1 ? c.tread : 0);
  const split = Math.min(u1, u0 + t);
  return [box(u0, split, Math.max(floor, prev - t), top), box(split, u1, Math.max(floor, top - t), top)];
}

/** Úroveň, pod kterou těleso ramene nejde: dole nosná úroveň zakončení, nad podestou spodek její desky. */
const floorOf = (c: RunCtx, p: StairBodyPart): number =>
  c.foot
    ? bearingLevel(c.g.bottom, p.foot, c.g.floors?.foot)
    : p.landings
      ? landingSoffit(c, p, c.run.zStart)
      : c.run.zStart - c.tread - p.thickness;

/** Tělesa dílu `body` na rovném rameni. */
export function bodyRun(c: RunCtx, p: StairBodyPart, materialId: string | null): StairSolid[] {
  const floor = floorOf(c, p);
  const n = c.run.index + 1;
  const out: StairSolid[] = [];
  const [l0, l1] = [-c.run.width / 2, c.run.width / 2];
  const raw = (s: Sec, key: string) => {
    if (s.length) out.push({ faces: extrude(c.run, s, l0, l1), key, materialId, partId: p.id });
  };
  const push = (sec: Sec, key: string) => raw(c.foot ? clipFoot(sec, floor) : clipZ(sec, floor), key);
  for (let k = 1; k <= c.run.treads; k++) {
    const key = `run:${n}:body:${k}`;
    if (p.bottom === 'parallel') push(parallel(c, p, k, floor), key);
    else if (p.bottom === 'stepped') stepped(c, p, k, floor).forEach((s, i) => push(s, i ? `${key}:2` : key));
    else push(box(c.edge(k - 1) + c.riser, c.edge(k) + c.riser, floor, c.top(k) - c.tread), key);
  }
  if (c.foot) {
    // Dosedací plocha sahá až ke spodnímu líci ramene (jedno těleso, žádná dutina nad blokem).
    const reach = p.bottom === 'parallel' ? soffitAt(c, p)(c.riser + p.foot.length) - floor : 0;
    const height = Math.max(p.thickness, reach);
    const at = { u: c.riser, level: floor, height, topLimit: c.top(1) - c.tread };
    endExtra(p.foot, at, 'foot').forEach((s, i) => raw(s, `run:${n}:body:foot:${i + 1}`));
  }
  if (c.head) {
    const level = bearingLevel(c.g.top, p.head, c.g.floors?.head);
    const at = { u: c.edge(c.run.treads) + c.riser, level, height: p.thickness, topLimit: c.g.top - c.tread };
    endExtra(p.head, at, 'head').forEach((s, i) => raw(s, `run:${n}:body:head:${i + 1}`));
  }
  landingJoins(c, p).forEach((s, i) => raw(s, `run:${n}:body:landing:${i + 1}`));
  return out;
}
