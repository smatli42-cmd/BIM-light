// Popis polí výkazu (základ 15b): název, jednotka, počet desetinných míst a zda se sčítá.
// Pole popisuje zdroj; výpočet tabulky je společný pro všechny zdroje.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SchedulePictureSource } from './picture.ts';
import type { CellValue, ScheduleDef, ScheduleRow } from './types.ts';

export interface ScheduleField {
  readonly key: string;
  readonly label: string;
  /** Jednotka v záhlaví (m, m², m³, mm, ks); prázdná u textu. */
  readonly unit: string;
  /** Desetinná místa u čísla. */
  readonly decimals: number;
  /** Sčítá se ve skupině a v celkovém součtu. */
  readonly sum: boolean;
  /** Sečtený řádek ukáže první hodnotu, i když se liší (název stejných skříní); chybí = prázdná buňka. */
  readonly first?: boolean;
  /** Text zarovnaný vpravo (číslo s jednotkou v buňce); číslo s jednotkou v záhlaví je vpravo vždy. */
  readonly right?: boolean;
  /** Na výkrese se delší text zalomí na tuto šířku (mm); chybí = sloupec je široký podle nejdelšího textu. */
  readonly wrapMm?: number;
  /** Hodnoty tučně (označení ve výpisu). */
  readonly bold?: boolean;
}

export interface ScheduleSourceDef {
  readonly label: string;
  readonly fields: readonly ScheduleField[];
  /** Sloupce a řazení nového výkazu; chybí = všechna pole, řazení podle prvního sloupce. */
  readonly defaultFields?: readonly string[];
  /** Sloupec v podobě pro tento výkaz (jiné záhlaví ve výpisu); chybí = všude stejný. */
  column?(def: ScheduleDef, f: ScheduleField): ScheduleField;
  readonly defaultSortBy?: string;
  /** Mez odečtu otvorů nového výkazu (m²) podle jeho sloupců; chybí = 0, odečtou se všechny. */
  defaultMinOpening?(fields: readonly string[]): number;
  /** Seskupení nového výkazu – stejné prvky na jednom řádku se součtem; chybí = každý prvek zvlášť. */
  readonly defaultGroupBy?: readonly string[];
  /** Řádky zdroje po použití filtru definice (hodnoty v jednotkách polí, nezaokrouhlené). */
  rows(model: Model, def: ScheduleDef): ScheduleRow[];
  /** Obrázek prvku ve výkazu; chybí = zdroj obrázky nemá. */
  readonly picture?: SchedulePictureSource;
  /** Texty, které jdou s tabulkou všude (okno, výkres, CSV) a nejdou smazat. */
  notes?(model: Model, def: ScheduleDef): readonly string[];
  /** Hodnoty jednotlivých prvků podle id, bez filtru (popiska prvku); chybí = zdroj je po prvcích nedává. */
  values?(model: Model): Pick<ReadonlyMap<Id, ScheduleRow>, 'get'>;
}

export const text = (key: string, label: string): ScheduleField => ({
  key,
  label,
  unit: '',
  decimals: 0,
  sum: false,
});

/** Text, který se na výkrese zalomí na šířku `wrapMm`. */
export const long = (key: string, label: string, wrapMm: number): ScheduleField => ({
  ...text(key, label),
  wrapMm,
});

export const num = (
  key: string,
  label: string,
  unit: string,
  decimals: number,
  sum = true,
): ScheduleField => ({
  key,
  label,
  unit,
  decimals,
  sum,
});

/** Zaokrouhlení čísla podle pole; půlka vždy od nuly, i když ji počítač drží o kousek menší (1,005 m → 1,01). */
export const roundDecimals = (v: number, decimals: number) => {
  const k = 10 ** decimals;
  return (Math.sign(v) * Math.round(Math.abs(v) * k + 1e-6)) / k + 0;
};

/** Text buňky pro zobrazení a CSV (čárka jako desetinný oddělovač). */
export function formatCell(f: ScheduleField | undefined, v: CellValue | undefined): string {
  if (v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'ano' : 'ne';
  if (typeof v === 'number')
    return roundDecimals(v, f?.decimals ?? 0)
      .toFixed(f?.decimals ?? 0)
      .replace('.', ',');
  return v;
}
