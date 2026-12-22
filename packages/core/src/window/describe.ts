// Texty o okně / dveřích pro výpis, dotazy AI a info box (katalog okna-dveře 25): otevírání, strana
// (levé / pravé podle ČSN EN 12519), tvar, rozměr rámu.
import type { Model } from '../model/types.ts';
import { describeGrid, panelsOf } from '../panel-grid/edit.ts';
import { turnsSideways } from '../panel-grid/types.ts';
import type { Opening } from '../opening/types.ts';
import { viewedType } from './outline.ts';
import type { OpeningFill, WindowShape, WindowType } from './types.ts';

export const SHAPE_NAMES: Readonly<Record<WindowShape['kind'], string>> = {
  rect: 'obdélník',
  arch: 'půlkruhový oblouk',
  segment: 'segmentový oblouk',
  slope: 'šikmá horní hrana',
  round: 'kruh',
};

export const KIND_NAMES = { window: 'okno', door: 'dveře' } as const;

/** Levé / pravé (L / P) podle prvního otvíravého pole, při pohledu ze strany otvírání; '' = nelze říct. */
export function handOf(type: WindowType, fill: Pick<OpeningFill, 'mirror'>): 'L' | 'P' | '' {
  const panels = panelsOf(viewedType(type, fill.mirror).grid).filter((p) => turnsSideways(p.op));
  if (panels.length !== 1) return '';
  return panels[0]?.hinge === 'left' ? 'L' : 'P';
}

/** Výrobní rozměr rámu (otvor − 2 × spára; u dveří dole bez spáry). */
export function frameSize(type: WindowType): { width: number; height: number } {
  const bottom = type.kind === 'door' ? 0 : type.joint;
  return { width: type.width - 2 * type.joint, height: type.height - type.joint - bottom };
}

/** Průchod dveří mezi zárubní = šířka otvoru − 2 × šířka zárubně (šablona 900 → 800). */
export const doorPassage = (openingWidth: number, type: WindowType): number =>
  openingWidth - 2 * type.frame.width;

/** Otevírání jako text („2 pole: otvíravé, otvíravě-sklopné“). */
export const operationText = (type: WindowType): string => describeGrid(type.grid);

/** Otvory s výplní daného typu. */
export const windowInstancesOf = (m: Model, typeId: string): Opening[] =>
  Object.values(m.openings).filter((o) => o.fill?.typeId === typeId);

/** Id všech instancí typu: okna ve stěně i střešní okna (otvory v desce / střeše s výplní). */
export const windowTypeInstanceIds = (m: Model, typeId: string): string[] => [
  ...windowInstancesOf(m, typeId).map((o) => o.id),
  ...Object.values(m.slabOpenings)
    .filter((o) => o.fill?.typeId === typeId)
    .map((o) => o.id),
];

/** Další volná značka typu (O1, O2… / D1…). */
export function nextMark(m: Model, kind: WindowType['kind']): string {
  const prefix = kind === 'door' ? 'D' : 'O';
  const used = new Set(Object.values(m.windowTypes).map((t) => t.mark));
  let i = 1;
  while (used.has(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}
