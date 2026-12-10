// Nejužší místo otvoru pro kóty (ČSN 01 3420, Rozhodl Code okna 18, 37): u bezrámového okna (stěna přes
// rám) se kótuje světlost mezi stěnou, ne šířka za ní, kde sedí rám. Zalomené i šikmé ostění otvor
// rozšiřuje, nejužší místo je pak stavební otvor.
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { revealsOf } from './cut.ts';
import { fillPlace } from './place.ts';
import type { Reveal } from './types.ts';

export interface Narrowing {
  /** Zúžení u počátku otvoru (s0), u konce (s1) a nahoře (mm). */
  readonly start: number;
  readonly end: number;
  readonly top: number;
}

const NONE: Narrowing = { start: 0, end: 0, top: 0 };

const rebates = (rs: readonly Reveal[], side: 'left' | 'right' | 'top'): number =>
  Math.max(0, ...rs.filter((r) => r[side]).map((r) => r.width));

/** O kolik je otvor v nejužším místě užší než stavební otvor (jen stěna přes rám). */
export function rebateNarrowing(model: Model, o: Opening): Narrowing {
  const p = fillPlace(model, o);
  if (!p) return NONE;
  const { exterior, interior } = revealsOf(p.type);
  // Zúžení jen u bezrámového okna (záporný ozub, stěna přes rám); zalomené ostění otvor rozšiřuje.
  const rs = [exterior, interior]
    .filter((r) => r.kind === 'rebate' && r.width < 0)
    .map((r) => ({ ...r, width: -r.width }));
  if (!rs.length) return NONE;
  // Vlevo / vpravo v pohledu ze strany otvírání; zrcadlení je prohodí (jako výřez, window/cut.ts).
  const l = rebates(rs, p.fill.mirror ? 'right' : 'left');
  const r = rebates(rs, p.fill.mirror ? 'left' : 'right');
  const top = rebates(rs, 'top');
  return p.xAlongS ? { start: l, end: r, top } : { start: r, end: l, top };
}
