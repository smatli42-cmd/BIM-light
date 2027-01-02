// Složit zpět na vikýř s odchylkami: střecha vikýře nakreslená ručně mívá vztažnou čáru jinde než v líci stěn (obrys až po
// okap, čelo předsazené před ni). Tady se stejná střecha – táž rovina i tytéž kraje – zapíše od líců stěn, jak ji má
// vikýř. Tvar se tím nemění, jen obrys, přesahy a výška vztažné čáry.
import type { Model } from '../model/types.ts';
import type { Roof, RoofEdge } from '../roof/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { extent } from './compare.ts';
import type { DormerPieces } from './recognize.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** O kolik je vztažná čára střechy od líců stěn (mm, kladně = stěna je uvnitř obrysu). */
export interface RefShift {
  readonly front: number;
  readonly left: number;
  readonly right: number;
}

/** Líce čela a bočnic proti obrysu střechy vikýře. */
export function wallShift(m: Model, p: DormerPieces): RefShift {
  const roof = extent(p, p.roof.outline);
  const of = (key: 'front' | 'cheekA' | 'cheekB') => extent(p, wallFootprint(m, p[key]));
  return {
    front: r1(of('front').v0 - roof.v0),
    left: r1(of('cheekA').s0 - roof.s0),
    right: r1(roof.s1 - of('cheekB').s1),
  };
}

/** Střecha vikýře se vztažnou čárou posunutou o `d`; null = obrys není obdélník podél okapu. */
export function shiftedRoof(p: DormerPieces, d: RefShift): Roof | null {
  const { edge: e, roof, eave } = p;
  const x = extent(p, roof.outline);
  const s00 = e.d.x * e.a.x + e.d.y * e.a.y;
  const at = (s: number, v: number) => ({
    x: r1(e.d.x * (s00 + s) + e.n.x * (e.c + v)),
    y: r1(e.d.y * (s00 + s) + e.n.y * (e.c + v)),
  });
  const box = [at(x.s0, x.v0), at(x.s1, x.v0), at(x.s1, x.v1), at(x.s0, x.v1)];
  const same = roof.outline.every((q) => box.some((b) => Math.hypot(b.x - q.x, b.y - q.y) < 1));
  const n = roof.edges.length;
  const own = (i: number) => roof.edges[(eave + i) % n] as RoofEdge;
  if (!same || n !== 4) return null;
  const wider = (i: number, by: number): RoofEdge => ({ ...own(i), overhang: r1(own(i).overhang + by) });
  const [s0, s1, v0] = [x.s0 + d.left, x.s1 - d.right, x.v0 + d.front];
  const edges = [wider(0, d.front), wider(1, d.right), own(2), wider(3, d.left)];
  const outline = [at(s0, v0), at(s1, v0), at(s1, x.v1), at(s0, x.v1)];
  // Hrany zůstanou pod svými čísly: okap `eave` je dál na svém místě obrysu.
  const turn = <T>(list: readonly T[]) => list.map((_, i) => list[(i - eave + n) % n] as T);
  const rise = Math.tan(((own(0).slope || 0) * Math.PI) / 180) * d.front;
  return { ...roof, outline: turn(outline), edges: turn(edges), refOffset: r1(roof.refOffset + rise) };
}
