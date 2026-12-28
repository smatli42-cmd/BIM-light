// Obrázek prvku ve výkazu (základ 8: výkazy jsou jeden mechanismus): vlastnost zdroje výkazu. Zdroj řekne, z které
// strany a s jakými kótami umí prvek nakreslit; přepínač, měřítko a volby drží definice výkazu. Teď ho mají okna
// a dveře (window/schedule-picture.ts), stejně se připojí nábytek nebo zábradlí.
import type { Drawing } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleSourceDef } from './fields.ts';
import type { ScheduleDef, SchedulePicture } from './types.ts';

export interface PictureOption {
  readonly key: string;
  readonly label: string;
}

export interface SchedulePictureSource {
  /** Nadpis sloupce. */
  readonly label: string;
  readonly sides: readonly PictureOption[];
  /** Kóty, které jdou zapnout (bez `none`). */
  readonly dims: readonly PictureOption[];
  readonly defaults: SchedulePicture;
  /** Co je na obrázku vidět: prvky s různým klíčem nesmí být na jednom řádku. */
  key(m: Model, id: Id): string;
  /** Kresba prvku v mm modelu a v měřítku výkazu; null = prvek nejde nakreslit. */
  draw(m: Model, id: Id, p: SchedulePicture): Drawing | null;
}

/** Bez kót. */
export const NO_DIMS = 'none';
/** Meze měřítka obrázku (jmenovatel). */
export const PICTURE_SCALE = { min: 5, max: 200 } as const;

/** Nastavení obrázku výkazu; null = zdroj obrázky nemá. */
export function pictureSettings(source: ScheduleSourceDef, def: ScheduleDef): SchedulePicture | null {
  if (!source.picture) return null;
  return def.picture ?? { ...source.picture.defaults, on: false };
}

/** Nadpis sloupce s obrázkem i se stranou pohledu („Schéma (zvenku)“); jediná strana se nepíše. */
export function pictureLabel(source: SchedulePictureSource, p: SchedulePicture): string {
  const side = source.sides.find((s) => s.key === p.side)?.label;
  return side && source.sides.length > 1 ? `${source.label} (${side})` : source.label;
}
