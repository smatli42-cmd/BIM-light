// Nová úroveň podhledu: název a výchozí výška podle druhu (návrh podhledů, Rozhodl Code 3 a maketa) – pás o 150 mm
// níž než základní, sníženina a ostrůvek o 200 mm níž, zvýšený střed o 100 mm výš, nejvýš co dovolí rošt.
import type { CeilingSolved } from './solve.ts';
import { heightLimits } from './summary.ts';
import type { CeilingHeight, CeilingLevelKind } from './types.ts';

export const LEVEL_KIND_NAMES: Readonly<Record<CeilingLevelKind, string>> = {
  band: 'Pás po obvodu',
  drop: 'Sníženina',
  island: 'Ostrůvek',
  raise: 'Zvýšený střed',
};

/** O kolik je nová úroveň níž než základní (mm). */
const LOWER: Readonly<Record<CeilingLevelKind, number>> = { band: 150, drop: 200, island: 200, raise: -100 };

/** Výchozí výška nové úrovně zadaná stejně jako základní (od podlahy, nebo pod stropem). */
export function levelDefaultHeight(s: CeilingSolved, kind: CeilingLevelKind): CeilingHeight {
  const { from } = s.ceiling.height;
  const structure = (from === 'floor' ? s.top : s.structure) - s.floor;
  const { clear, drop } = heightLimits(structure);
  const lowest = Math.max(clear.min, s.structure - s.floor - drop.max);
  const wanted = Math.min(s.bottom - s.floor - LOWER[kind], structure - Math.max(drop.min, s.type.minDrop));
  const value = Math.round(Math.max(lowest, wanted));
  return { from, value: from === 'floor' ? value : Math.round(structure - value) };
}
