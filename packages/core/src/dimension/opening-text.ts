// Kóta otvoru podle ČSN 01 3420 a vzoru uživatele (2026-11-30): nad kótovací čarou šířka „2 200“, pod ní
// na jednom řádku výška otvoru a v závorce parapet od úrovně podlaží „1 980 (850)“; dveře jen šířka. Co se pod
// čarou ukazuje, řídí styl – položky katalogu kresby (style/parts.ts, základ 27; Rozhodl Code okna 20–23).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { DEFAULT_DIMENSION_FORMAT, type DimensionFormat } from '../style/dimension-settings.ts';
import { partVisible } from '../style/parts.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { GraphicView } from '../view/types.ts';
import { getWall } from '../wall/queries.ts';
import { rebateNarrowing } from '../window/narrow.ts';
import { formatDimension } from './format.ts';
import { isOutlineRef, type Dimension } from './types.ts';

/** Co se u kóty otvoru ukazuje (položky stylu). */
export interface OpeningDimOptions {
  /** Výška otvoru pod kótovací čarou. */
  readonly height: boolean;
  /** Parapet v závorce za výškou („1 980 (850)“). */
  readonly sill: boolean;
  /** Výškové kóty parapetu a nadpraží v řezu a pohledu. */
  readonly levels: boolean;
}

/** Položky katalogu kresby stylu (style/parts.ts) pro kóty otvorů. */
export const OPENING_DIM_PARTS = {
  height: 'dimension.openingHeight',
  sill: 'dimension.openingSill',
  levels: 'dimension.openingLevels',
} as const satisfies Record<keyof OpeningDimOptions, string>;

/** Vše zapnuto (dotaz bez pohledu, náhled kóty). */
export const ALL_OPENING_DIMS: OpeningDimOptions = { height: true, sill: true, levels: true };

/** Položky kót otvorů v pohledu: místní úprava > styl > výchozí podle podrobnosti (Studie jen výška). */
export function openingDimOptions(display: DisplaySettings, view: GraphicView): OpeningDimOptions {
  const on = (k: keyof OpeningDimOptions) => partVisible(display, view, OPENING_DIM_PARTS[k]);
  return { height: on('height'), sill: on('sill'), levels: on('levels') };
}

/** Otvor, jehož šířku kóta měří (oba odkazy = počátek a konec téhož otvoru), nebo null. */
export function dimensionOpening(model: Model, d: Dimension): Opening | null {
  if (d.kind !== 'linear') return null;
  const [a, b] = d.refs;
  if (isOutlineRef(a) || isOutlineRef(b) || !a.openingId || a.openingId !== b.openingId) return null;
  if (a.face === b.face) return null;
  return model.openings[a.openingId] ?? null;
}

/** Výška otvoru v nejužším místě (u bezrámového okna nahoře světlost pod stěnou přes rám). */
export const openingClearHeight = (model: Model, o: Opening): number =>
  o.height - rebateNarrowing(model, o).top;

/** Parapet od úrovně podlaží (čistá podlaha = ±0 podlaží, ČSN 01 3420). */
export function openingSillHeight(model: Model, o: Opening): number {
  const bottom = openingLevels(model, o, getWall(model, o.hostId)).bottom;
  return bottom - (model.storeys[o.storeyId]?.elevation ?? 0);
}

/**
 * Text pod kótovací čarou u kóty otvoru (vzor uživatele 2026-11-30): „1 980 (850)“ = výška otvoru a v závorce
 * parapet (jen > 0 a se zapnutou položkou stylu). Dveře nic – výška a průchod jsou v jejich popisce.
 */
export function openingDimBelow(
  model: Model,
  d: Dimension,
  _width: number,
  opts: OpeningDimOptions,
  f: DimensionFormat = DEFAULT_DIMENSION_FORMAT,
): string[] {
  const o = d.textOverride === null ? dimensionOpening(model, d) : null;
  if (!o || isDoor(model, o)) return [];
  const sill = openingSillHeight(model, o);
  const parts = [
    opts.height ? formatDimension(openingClearHeight(model, o), f) : '',
    opts.sill && o.kind === 'through' && Math.round(sill) > 0 ? `(${formatDimension(sill, f)})` : '',
  ].filter(Boolean);
  return parts.length ? [parts.join(' ')] : [];
}

const isDoor = (model: Model, o: Opening): boolean =>
  !!o.fill && model.windowTypes[o.fill.typeId]?.kind === 'door';

/** Id otvorů s kótou šířky na podlaží (pro dotaz a test). */
export const dimensionedOpenings = (model: Model, storeyId: Id): Id[] =>
  Object.values(model.dimensions)
    .filter((d) => d.storeyId === storeyId)
    .flatMap((d) => dimensionOpening(model, d)?.id ?? []);
