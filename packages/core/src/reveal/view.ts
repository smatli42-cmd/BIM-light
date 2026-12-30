// Otvor stěny v pohledu na líc (O1): díra v líci má tvar okna i s ostěním a je zmenšená o vrstvy zalomené do
// ostění na té straně, odkud se díváme. `clear` = kudy je skrz stěnu vidět až k rámu (za čelem ozubu ne).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Wall } from '../wall/types.ts';
import { planPoint } from '../window/place.ts';
import { EDGE_ON } from '../window/view-clip.ts';
import { openingReveal } from './build.ts';
import { ringAt } from './ring.ts';
import { NO_INSET, reaches } from './stack.ts';

export interface OpeningView {
  readonly hole: Vec2[];
  readonly clear: Vec2[];
}

/** Otvor v pohledu; null = obdélník bez vrstev v ostění, nika nebo otvor bokem k pohledu. */
export function openingInView(model: Model, o: Opening, wall: Wall, f: SectionFrame): OpeningView | null {
  const r = openingReveal(model, o, wall);
  if (!r) return null;
  const { place: p, layers } = r;
  const depth = (v: number) => toFrame(f, planPoint(p, p.width / 2, v)).d;
  // Líce pásu, ve kterém se díváme: ustoupený sokl neleží v hloubce 0 od líce okna.
  const [front, back] = r.faces;
  const v = depth(front) <= depth(back) ? front : back;
  const at = (x: number) => toFrame(f, planPoint(p, x, v)).u;
  if (Math.abs(at(p.width) - at(0)) < EDGE_ON * p.width) return null;
  const face = layers.findIndex((_, i) => {
    const [a, b] = r.range(i);
    return v === back ? b > v - 0.5 : a < v + 0.5;
  });
  const own = r.stack.own[face] ?? NO_INSET;
  if (!r.shaped && !reaches(own)) return null;
  const map = (q: Vec2): Vec2 => ({ x: at(q.x), y: p.bottom + q.y });
  const pr = r.profile(own);
  const hole = ringAt(pr, v);
  // Ozub a šikmina líc rozšiřují; skrz je vidět jen světlost u rámu.
  const wider = pr.delta(v).top > 0 || pr.delta(v).left > 0 || pr.delta(v).right > 0;
  return { hole: hole.map(map), clear: (wider ? pr.outline : hole).map(map) };
}
