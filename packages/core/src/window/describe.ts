// Texty o okně / dveřích pro výpis, dotazy AI a info box (katalog okna-dveře 25): otevírání, strana
// (levé / pravé podle ČSN EN 12519), tvar, rozměr rámu.
import type { Model } from '../model/types.ts';
import { describeGrid, panelsOf } from '../panel-grid/edit.ts';
import { hasSash, slides, turnsSideways, type Operation } from '../panel-grid/types.ts';
import type { Opening } from '../opening/types.ts';
import { shapedGrid, viewedType } from './outline.ts';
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

/** Projde se tudy: dveřní křídla; bez nich (balkonové dveře) křídla otevíravá do strany a posuvná. */
function isPassage(type: WindowType): (op: Operation) => boolean {
  const isLeaf = (op: Operation) => op === 'door' || op === 'door-slide';
  return panelsOf(type.grid).some((p) => isLeaf(p.op)) ? isLeaf : (op) => turnsSideways(op) || slides(op);
}

/**
 * Průchod dveří = šířka průchozích křídel mezi zárubní (šablona 900 → 800); boční díl a nadsvětlík se nepočítá.
 * Bez průchozího křídla celá šířka mezi zárubní.
 */
export function doorPassage(openingWidth: number, type: WindowType): number {
  const passes = isPassage(type);
  const leaves = shapedGrid(viewedType(type, false, openingWidth)).panels.filter((p) => passes(p.panel.op));
  const xs = leaves.flatMap((p) => p.polygon.map((q) => q.x));
  return xs.length ? Math.max(...xs) - Math.min(...xs) : openingWidth - 2 * type.frame.width;
}

/** Otevírání jako text („2 pole: otvíravé, otvíravě-sklopné“). */
export const operationText = (type: WindowType): string => describeGrid(type.grid);

/** Otevírání do výpisu: u jednoho pole jen způsob, bez „1 pole:“. */
export const operationCell = (type: WindowType): string => operationText(type).replace(/^1 pole: /, '');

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

/**
 * Balkonové dveře a HS portál: dveře s okenním křídlem (žádné dveřní křídlo). V českých výpisech patří mezi okna –
 * vyrábí a dodává je výrobce oken; v modelu a v IFC zůstávají dveřmi.
 */
export function isBalconyDoor(type: WindowType): boolean {
  const ops = panelsOf(type.grid).map((p) => p.op);
  return type.kind === 'door' && ops.some(hasSash) && !ops.some((o) => o === 'door' || o === 'door-slide');
}

/** Zárubeň dveří pro výpis: materiál a šířka × hloubka profilu. */
export function doorFrameText({ frame }: WindowType): string {
  const size = `${Math.round(frame.width)} × ${Math.round(frame.depth)}`;
  return frame.materialName ? `${frame.materialName}, ${size}` : size;
}

/** Práh dveří pro výpis. */
export const thresholdText = (type: WindowType): string =>
  type.door.threshold > 0 ? `${Math.round(type.door.threshold)} mm` : 'bez prahu';
