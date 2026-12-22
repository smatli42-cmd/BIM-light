// Vnitřní roh soklu dvou sestav na pokos (navrh-nozky S7, etapa 1): sokly dvou kolmých linek se protnou v rohu
// líců a oba skončí pokosem 45°. Roh se počítá z kusů obou sestav (ne z jejich soklů), takže nezáleží na pořadí
// přepočtu. Ručně odsazený konec (odsazení ≠ 0) se do rohu netáhne. Vnější roh a ostrůvek jsou etapa 2.
import { toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Model } from '../model/types.ts';
import { paramsOf, plinthOverhang } from './shared-boards.ts';
import { assemblyAxis, rangeBox, rangeMembers, type SharedBox } from './shared-range.ts';
import type { SharedBinding } from './types.ts';

/** O kolik smí sokl za konec linky dosáhnout do rohu a o kolik ho roh smí zkrátit (mm). */
const REACH_OUT = 200;
const REACH_IN = 1000;

type End = 'left' | 'right';

/** Konce soklu v rohu: poloha rohu líců po ose sestavy (chybí = konec v rohu není). */
export type PlinthCorners = Partial<Record<End, number>>;

interface Line {
  readonly s: SharedBinding;
  readonly axis: CabinetFrame;
  readonly box: SharedBox;
  /** Líc soklu (y v soustavě sestavy) a tloušťka. */
  readonly y: number;
  readonly t: number;
}

function lineOf(m: Model, s: SharedBinding): Line | null {
  const a = m.furnitureAssemblies?.[s.assemblyId];
  const axis = a && assemblyAxis(m, a);
  const box = axis && rangeBox(m, axis, rangeMembers(m, a, s));
  if (!axis || !box) return null;
  return { s, axis, box, y: box.yc + plinthOverhang(s, box), t: paramsOf(s).thickness };
}

/** Konec linky `p`, ke kterému se kolmá linka `q` obrací čelem, a poloha jejího líce po ose `p`. */
function meet(p: Line, q: Line): { end: End; x: number } | null {
  // Směr čela linky q po ose p: −1 = dívá se doleva, stojí tedy na pravém konci.
  const d = -(q.axis.ey.x * p.axis.ex.x + q.axis.ey.y * p.axis.ex.y);
  if (Math.abs(Math.abs(d) - 1) > 1e-3) return null;
  const x = Math.round(toLocal(p.axis, toPlan(q.axis, 0, q.y)).x * 1000) / 1000;
  const end: End = d < 0 ? 'right' : 'left';
  const out = end === 'right' ? x - p.box.x1 : p.box.x0 - x;
  const offset = end === 'right' ? p.s.endOffset : p.s.startOffset;
  return !offset && out <= REACH_OUT && out >= -REACH_IN ? { end, x } : null;
}

/** Rohy soklu `s` s kolmými sokly jiných sestav téhož podlaží. */
export function plinthCorners(m: Model, s: SharedBinding): PlinthCorners {
  const own = s.kind === 'plinth' ? lineOf(m, s) : null;
  const storey = m.furnitureAssemblies?.[s.assemblyId]?.storeyId;
  const out: PlinthCorners = {};
  if (!own) return out;
  for (const { shared: o } of Object.values(m.cabinets)) {
    if (o?.kind !== 'plinth' || o.assemblyId === s.assemblyId) continue;
    if (m.furnitureAssemblies?.[o.assemblyId]?.storeyId !== storey) continue;
    const other = lineOf(m, o);
    const hit = other && meet(own, other);
    if (hit && meet(other, own)) out[hit.end] = hit.x;
  }
  return out;
}
