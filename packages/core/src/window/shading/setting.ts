// Které stínění platí u okna: úprava kusu přes typ (jako míry zateplení). Kus smí mít jen některé hodnoty,
// ostatní dědí z typu; `null` u kusu = tento kus stínění nemá, i když ho typ má.
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import type { WindowType } from '../types.ts';
import { SHADING_DEFAULTS, type ShadingOptions, type WindowShading } from './types.ts';

/** Nastavení stínění okna, nebo null (bez stínění). */
export function shadingSetting(model: Model, o: Pick<Opening, 'fill'>): WindowShading | null {
  const own = o.fill?.shading;
  if (!o.fill || own === null) return null;
  const type = model.windowTypes[o.fill.typeId]?.shading;
  if (!own) return type ?? null;
  const kind = own.kind ?? type?.kind;
  return kind ? { ...type, ...own, kind } : null;
}

type Defaults = keyof typeof SHADING_DEFAULTS;
/** Nastavení s doplněnými výchozími hodnotami. */
export type ShadingValues = WindowShading & Required<Pick<ShadingOptions, Defaults>>;

export const shadingValues = (s: WindowShading): ShadingValues => ({ ...SHADING_DEFAULTS, ...s });

/** Proč okno stínění mít nemůže, nebo null (návrh: kulatá, oblouková a šikmá okna, střešní, oblouková stěna). */
export function shadingBar(t: WindowType, arcWall: boolean): string | null {
  if (t.roof) return 'střešní okno';
  if (t.shape.kind !== 'rect') return 'okno není obdélníkové';
  return arcWall ? 'oblouková stěna' : null;
}
