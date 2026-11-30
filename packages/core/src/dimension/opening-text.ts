// Kóta otvoru podle ČSN 01 3420: nad kótovací čarou šířka, pod ní výška otvoru (zlomkový zápis);
// volitelně výška parapetu „P 900“ (od úrovně podlaží) a u dveří průchod „průchod 800/1970“. Co se pod
// čarou ukazuje, řídí styl – položky katalogu kresby (style/parts.ts, základ 27; Rozhodl Code okna 20–23).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { partVisible } from '../style/parts.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { GraphicView } from '../view/types.ts';
import { getWall } from '../wall/queries.ts';
import { rebateNarrowing } from '../window/narrow.ts';
import { formatLength } from './format.ts';
import { isOutlineRef, type Dimension } from './types.ts';

/** Co se u kóty otvoru ukazuje (položky stylu). */
export interface OpeningDimOptions {
  /** Výška otvoru pod kótovací čarou. */
  readonly height: boolean;
  /** Výška parapetu pod výškou otvoru („P 900“). */
  readonly sill: boolean;
  /** U dveří průchod (světlost mezi zárubní). */
  readonly passage: boolean;
  /** Výškové kóty parapetu a nadpraží v řezu a pohledu. */
  readonly levels: boolean;
}

/** Položky katalogu kresby stylu (style/parts.ts) pro kóty otvorů. */
export const OPENING_DIM_PARTS = {
  height: 'dimension.openingHeight',
  sill: 'dimension.openingSill',
  passage: 'dimension.openingPassage',
  levels: 'dimension.openingLevels',
} as const satisfies Record<keyof OpeningDimOptions, string>;

/** Vše zapnuto (dotaz bez pohledu, náhled kóty). */
export const ALL_OPENING_DIMS: OpeningDimOptions = { height: true, sill: true, passage: true, levels: true };

/** Položky kót otvorů v pohledu: místní úprava > styl > výchozí podle podrobnosti (Studie jen výška). */
export function openingDimOptions(display: DisplaySettings, view: GraphicView): OpeningDimOptions {
  const on = (k: keyof OpeningDimOptions) => partVisible(display, view, OPENING_DIM_PARTS[k]);
  return { height: on('height'), sill: on('sill'), passage: on('passage'), levels: on('levels') };
}

/** Otvor, jehož šířku kóta měří (oba odkazy = počátek a konec téhož otvoru), nebo null. */
export function dimensionOpening(model: Model, d: Dimension): Opening | null {
  if (d.kind !== 'linear') return null;
  const [a, b] = d.refs;
  if (isOutlineRef(a) || isOutlineRef(b) || !a.openingId || a.openingId !== b.openingId) return null;
  if (a.face === b.face) return null;
  return model.openings[a.openingId] ?? null;
}

/** Výška otvoru v nejužším místě (u polodrážky nahoře světlost v ozubu). */
export const openingClearHeight = (model: Model, o: Opening): number =>
  o.height - rebateNarrowing(model, o).top;

/** Parapet od úrovně podlaží (čistá podlaha = ±0 podlaží, ČSN 01 3420). */
export function openingSillHeight(model: Model, o: Opening): number {
  const bottom = openingLevels(model, o, getWall(model, o.hostId)).bottom;
  return bottom - (model.storeys[o.storeyId]?.elevation ?? 0);
}

/** Průchod dveří: světlost mezi zárubní (šířka, výška nad prahem); null = otvor není dveře. */
export function doorPassage(model: Model, o: Opening, width: number): { w: number; h: number } | null {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  if (!t || t.kind !== 'door') return null;
  const side = t.joint + t.frame.width;
  return { w: width - 2 * side, h: openingClearHeight(model, o) - side - t.door.threshold };
}

/** Řádky pod kótovací čarou u kóty otvoru (prázdné = obyčejná kóta). */
export function openingDimBelow(
  model: Model,
  d: Dimension,
  width: number,
  opts: OpeningDimOptions,
): string[] {
  const o = d.textOverride === null ? dimensionOpening(model, d) : null;
  if (!o) return [];
  const out: string[] = [];
  if (opts.height) out.push(formatLength(openingClearHeight(model, o)));
  const sill = openingSillHeight(model, o);
  if (opts.sill && o.kind === 'through' && Math.round(sill) > 0) out.push(`P ${formatLength(sill)}`);
  const pass = opts.passage ? doorPassage(model, o, width) : null;
  if (pass) out.push(`průchod ${formatLength(pass.w)}/${formatLength(pass.h)}`);
  return out;
}

/** Id otvorů s kótou šířky na podlaží (pro dotaz a test). */
export const dimensionedOpenings = (model: Model, storeyId: Id): Id[] =>
  Object.values(model.dimensions)
    .filter((d) => d.storeyId === storeyId)
    .flatMap((d) => dimensionOpening(model, d)?.id ?? []);
