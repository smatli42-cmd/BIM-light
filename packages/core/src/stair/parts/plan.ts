// Díly skladby v půdorysu (K2, ČSN 01 3420): boční schodnice jsou vidět (oba líce plně), pásy pod stupni zakryté
// (skrytou čarou – ve střední podrobnosti osa pásu, v jemné oba líce), stupnice přesahující do stran svým
// bočním okrajem. Těleso pod stupni a obklad nic navíc (obrys a hrany stupňů kreslí značka z kostry).
import type { Detail } from '../../style/types.ts';
import type { StairRun } from '../layout.ts';
import { stringerLats } from './frame.ts';
import { onFlight, partsOfKind, type StairAssembly } from './types.ts';

/** Podélná čára dílu na rameni: boční poloha (kladně vlevo), zakrytá, role a podrobnosti, ve kterých je. */
export interface PartPlanLine {
  readonly lat: number;
  readonly hidden: boolean;
  readonly role: string;
  /** Podrobnosti, ve kterých se kreslí; chybí = jako ostatní konstrukce (zakrytá ne v hrubé). */
  readonly levels?: readonly Detail[];
  /** Přesah stupnice: čára jen v rozsahu stupně (přední hrana − přesah … zadní hrana). */
  readonly nosing?: number;
}

/** Čáry dílů na rovném rameni. */
export function partPlanLines(asm: StairAssembly, run: StairRun): PartPlanLine[] {
  const on = asm.parts.filter((p) => onFlight(p, run.index));
  const out: PartPlanLine[] = [];
  for (const s of partsOfKind(on, 'stringer')) {
    const lats = stringerLats(s, run.width);
    const faces = lats.flatMap((x) => [x - s.width / 2, x + s.width / 2]);
    if (s.position === 'side') {
      out.push(...faces.map((lat) => ({ lat, hidden: false, role: 'boční schodnice' })));
      continue;
    }
    const role = 'schodnice pod stupni';
    out.push(...lats.map((lat) => ({ lat, hidden: true, role, levels: ['medium'] as const })));
    out.push(...faces.map((lat) => ({ lat, hidden: true, role, levels: ['fine'] as const })));
  }
  const tread = partsOfKind(on, 'tread')[0];
  if (tread && tread.sideOffset < 0) {
    const edge = run.width / 2 - tread.sideOffset;
    for (const lat of [edge, -edge])
      out.push({
        lat,
        hidden: false,
        role: 'přesah stupnice',
        levels: ['medium', 'fine'],
        nosing: tread.nosing,
      });
  }
  return out;
}
