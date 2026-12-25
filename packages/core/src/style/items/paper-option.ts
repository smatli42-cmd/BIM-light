// Stavebnice voleb a továrních hodnot anotací (návrh nastavení zobrazení 2.4, 2.5; etapa NZ6): velikost textu
// a značky v mm na papíře, jejíž výchozí hodnotu dají velikosti na papíře projektu (základ 29), písmo a tovární
// hodnoty voleb „od střední podrobnosti“.
import { PAPER_SIZES } from '../presets/defaults.ts';
import type { PaperSizes } from '../paper-sizes.ts';
import type { ItemDetail, ItemOption, ItemValue, OptionValue } from './types.ts';

type SizeKey = keyof PaperSizes;

/** Velikost na papíře (mm); `sizes` = velikosti projektu, ze kterých se bere výchozí (první zadaná). */
export const paperSize = <const K extends readonly SizeKey[]>(
  label: string,
  description: string,
  [min, max]: readonly [number, number],
  sizes: K,
  times = 1,
) =>
  ({ label, description, type: 'number', min, max, paper: { sizes, times } }) as const satisfies ItemOption;

/** Tovární velikost pro katalog (projekt bez velikosti na papíře, kresba bez projektu). */
export const factorySize = (key: SizeKey, times = 1): number => (PAPER_SIZES[key] ?? 0) * times;

/** Písmo textu; prázdné = písmo výkresu (typy textu TX na ně navážou volbou typu). */
export const fontOption = (label = 'Písmo') =>
  ({
    label,
    description: 'Jméno rodiny písma (např. Arial); prázdné = písmo výkresu (položka text.drawing).',
    type: 'font',
  }) as const satisfies ItemOption;

type Options = Readonly<Record<string, OptionValue>>;

/** Vidět od střední podrobnosti, volby stejné ve všech. */
export const fromMedium = (options: Options): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: false, options },
  medium: { visible: true, options },
  fine: { visible: true, options },
});
