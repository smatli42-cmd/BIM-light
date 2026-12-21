// Volby druhu spoje pracovní desky (maketa menu skupiny A, DeskaSpoj); značky spojů v editoru sestavy. Volba = jeden příkaz
// worktop.setJunction (jeden krok Zpět); „končí druhá řada“ = na tupo na druhém konci rohu.
import type { JunctionMark, Worktop } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export interface Choice {
  label: string;
  kind: 'none' | 'miter' | 'butt';
  other?: boolean;
  on: (m: JunctionMark) => boolean;
}

const CHOICES: readonly Choice[] = [
  { label: 'Bez spoje – jeden kus', kind: 'none', on: (m) => m.kind === 'none' },
  { label: 'Na pokos', kind: 'miter', on: (m) => m.kind === 'miter' },
  { label: 'Na tupo – končí tahle řada', kind: 'butt', on: (m) => m.kind === 'butt' },
  { label: 'Na tupo – končí druhá řada', kind: 'butt', other: true, on: (m) => m.kind === 'through' },
];

export const cabinetMark = (s: Session, id: string) => s.model.cabinets[id]?.mark ?? '';

/** Volba druhu spoje = jeden příkaz worktop.setJunction (jeden krok Zpět). */
export function setChoice(s: Session, w: Worktop, m: JunctionMark, c: Choice) {
  const end = c.other && m.other ? m.other : { cabinetId: m.cabinetId, end: m.end };
  s.run('worktop.setJunction', { worktopId: w.id, ...end, kind: c.kind });
}

/** Pokos a „druhá řada“ mají smysl jen v rohu (T má jen jednu řadu, která končí). */
export const choicesFor = (m: JunctionMark) =>
  CHOICES.filter((c) => m.shape === 'L' || (c.kind !== 'miter' && !c.other));
