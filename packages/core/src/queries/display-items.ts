// Dotazy pro AI (NZ1, návrh nastavení zobrazení 6): katalog položek kresby a významů čar s účinnými hodnotami
// pro styl nebo pohled, příznakem „upraveno“ a důvodem (patro a zdroj), a porovnání stylů. Stejná data
// ukazuje okno Nastavení zobrazení; zápis: display.setItems, display.setLineMeanings.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { COMMON_FONTS } from '../style/drawing-font.ts';
import { DRAW_ITEMS, DRAW_ITEM_GROUPS } from '../style/items/catalog.ts';
import { LINE_MEANING_DEFS } from '../style/items/meanings.ts';
import {
  detailItemRows,
  itemRowData,
  meaningRowData,
  meaningRows,
  styleItemRows,
  viewItemRows,
} from '../style/items/table.ts';
import type { ItemDetail } from '../style/items/types.ts';
import type { Style } from '../style/types.ts';
import { defineQuery } from './types.ts';

const styleOf = (m: Model, id: string): Style =>
  m.display.styles[id] ?? fail('not-found', `Styl ${id} neexistuje`);

/** Katalog bez cíle: popisy, volby a tovární hodnoty pro tři podrobnosti. */
const catalog = () => ({
  groups: DRAW_ITEM_GROUPS,
  meanings: LINE_MEANING_DEFS,
  items: DRAW_ITEMS.map((d) => ({ ...d, hasLine: d.line !== undefined })),
  commonFonts: COMMON_FONTS,
});

export const displayItems = defineQuery<{ styleId?: string; viewId?: string; detail?: ItemDetail }, unknown>({
  name: 'display.items',
  label: 'Položky kresby a významy čar',
  description:
    'Jednotné nastavení zobrazení: významy čar (meanings: pero a typ čáry podle toho, co čára znamená) ' +
    'a položky kresby (items: klíč, skupina, název, popis, hasLine = jde nastavit pero a typ čáry, vidět, ' +
    'pero – číslo nebo pero prvku cut / projection / layer, typ čáry, barva – null = barva prvku, volby) ' +
    'pro styl styleId, nebo pro pohled či řez viewId (styl + místní úprava). modified = upraveno oproti ' +
    'výchozímu, why = patro 1–6 a zdroj. Bez parametrů katalog s továrními hodnotami pro hrubou / střední / ' +
    'jemnou podrobnost a běžná písma (commonFonts); detail = coarse / medium / fine vrátí tovární hodnoty té podrobnosti (sloupce ' +
    '„Podrobnosti“ v okně, bez stylu, jen ke čtení). Zápis: display.setItems, display.setLineMeanings, návrat: display.resetItems.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      viewId: S.id,
      detail: S.enumOf(['coarse', 'medium', 'fine'], 'tovární hodnoty podrobnosti (bez stylu)'),
    },
    [],
  ),
  examples: [{ styleId: 'STYLE_ID' }, { viewId: 'VIEW_ID' }, { detail: 'coarse' }, {}],
  run(m, p) {
    if (p.detail)
      return {
        target: { detail: p.detail },
        groups: DRAW_ITEM_GROUPS,
        meanings: meaningRows(m.display).map(meaningRowData),
        items: detailItemRows(m.display, p.detail).map(itemRowData),
      };
    if (p.viewId) {
      const v =
        m.views[p.viewId] ?? m.sections[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`);
      const style = styleOf(m, v.styleId);
      return {
        target: { viewId: v.id, name: v.name, styleId: style.id, detail: v.local.detail ?? style.detail },
        groups: DRAW_ITEM_GROUPS,
        meanings: meaningRows(m.display, style).map(meaningRowData),
        items: viewItemRows(m.display, v).map(itemRowData),
      };
    }
    if (p.styleId) {
      const style = styleOf(m, p.styleId);
      return {
        target: { styleId: style.id, name: style.name, detail: style.detail },
        groups: DRAW_ITEM_GROUPS,
        meanings: meaningRows(m.display, style).map(meaningRowData),
        items: styleItemRows(m.display, style).map(itemRowData),
      };
    }
    return { ...catalog(), projectMeanings: meaningRows(m.display).map(meaningRowData) };
  },
});

type Cell = Record<string, unknown>;
const same = (cells: readonly Cell[]) => new Set(cells.map((c) => JSON.stringify(c))).size <= 1;

export const displayCompare = defineQuery<{ styleIds?: string[] }, unknown>({
  name: 'display.compare',
  label: 'Porovnání stylů',
  description:
    'Rozdíly nastavení zobrazení mezi styly (všemi, nebo styleIds): jen významy čar a položky kresby, ve ' +
    'kterých se styly liší; u každé hodnota v každém stylu (values podle id stylu: vidět, pero, typ čáry, ' +
    'barva, volby; názvy stylů jsou ve styles). To, co ' +
    'ukazuje tabulka okna Nastavení zobrazení se styly vedle sebe.',
  group: 'Zobrazení',
  params: S.object({ styleIds: { type: 'array', items: S.id, minItems: 2 } }, []),
  examples: [{}, { styleIds: ['STYLE_ID', 'STYLE_ID_2'] }],
  run(m, p) {
    const styles = p.styleIds ? p.styleIds.map((id) => styleOf(m, id)) : Object.values(m.display.styles);
    const perStyle = styles.map((s) => ({
      items: styleItemRows(m.display, s).map(itemRowData),
      meanings: meaningRows(m.display, s).map(meaningRowData),
    }));
    const diff = <T extends { key: string; label: string }>(
      rows: readonly (readonly T[])[],
      cell: (r: T) => Cell,
    ) =>
      (rows[0] ?? []).flatMap((first, i) => {
        const cells = rows.map((r) => cell(r[i] as T));
        if (same(cells)) return [];
        const values = Object.fromEntries(styles.map((s, k) => [s.id, cells[k]]));
        return [{ key: first.key, label: first.label, values }];
      });
    return {
      styles: styles.map((s) => ({ id: s.id, name: s.name, detail: s.detail })),
      meanings: diff(
        perStyle.map((x) => x.meanings),
        (r) => ({ pen: r.pen, lineType: r.lineType }),
      ),
      items: diff(
        perStyle.map((x) => x.items),
        ({ visible, pen, lineType, color, options }: Cell) => ({ visible, pen, lineType, color, options }),
      ),
    };
  },
});
