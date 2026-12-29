// Velikosti textů a značek na papíře (základ 29): změna jedné nebo více hodnot najednou, mm na papíře,
// stejné ve všech měřítcích (např. velikost vzorku a mezera řádků rozpisky výkresu obkladu). Model se
// nemění, jen nastavení zobrazení (základ 31).
import { setDisplay } from '../../model/update.ts';
import { PAPER_SIZE_KEYS, type PaperSizes } from '../../style/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Největší velikost textu nebo značky na papíře (mm); víc je překlep. */
const MAX_PAPER_MM = 100;

export const displaySetPaperSizes = defineCommand<{ paperSizes: Partial<Record<keyof PaperSizes, number>> }>({
  name: 'display.setPaperSizes',
  label: 'Velikosti na papíře',
  description:
    'Změní velikosti textů a značek na papíře (mm, stejné ve všech měřítcích): paperSizes = jen měněné ' +
    `hodnoty, klíče ${PAPER_SIZE_KEYS.join(', ')}. Např. legendSwatch = čtvereček vzorku rozpisky ` +
    'výkresu obkladu (výchozí 8), legendRowGap = mezera mezi jejími řádky (výchozí 2), tileOriginMark = ' +
    'křížek počátku spárořezu (výchozí 4).',
  group: 'Zobrazení',
  params: S.object(
    {
      paperSizes: {
        type: 'object',
        additionalProperties: false,
        properties: Object.fromEntries(
          PAPER_SIZE_KEYS.map((k) => [
            k,
            S.number('mm na papíře', { exclusiveMinimum: 0, maximum: MAX_PAPER_MM }),
          ]),
        ),
      },
    },
    ['paperSizes'],
  ),
  run(model, p) {
    if (!Object.keys(p.paperSizes).length) return fail('invalid', 'Žádná velikost ke změně');
    const paperSizes = { ...model.display.paperSizes, ...p.paperSizes };
    return { model: setDisplay(model, { ...model.display, paperSizes }) };
  },
});
