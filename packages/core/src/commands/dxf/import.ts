// Příkaz dxf.import (návrh Značky 2D kap. 12, etapa Z4): obsah textového DXF → značky 2D, jeden krok Zpět.
import { DXF_BASES, DXF_UNITS } from '../../dxf/symbols.ts';
import { readDxf } from '../../dxf/drawing.ts';
import { DxfError, type DxfDrawing } from '../../dxf/types.ts';
import { LINE_TYPES } from '../../style/types.ts';
import { UNITS } from '../block/shared.ts';
import { CATEGORY } from '../block/symbol-fields.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { importDxf, skippedText, type DxfImportOptions, type DxfImportResult } from './build.ts';

const COLOR: JsonSchema = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'barva #rrggbb' };
const PEN: JsonSchema = {
  type: 'integer',
  description: 'pero 1–7 (tloušťka ISO 128: 3 = 0,25 mm, 5 = 0,5 mm)',
};
const SIZE = (what: string) => S.number(`cílová ${what} v mm; jen jedna značka`, { exclusiveMinimum: 0 });

const LINE_RULE: JsonSchema = S.object(
  {
    from: S.object(
      {
        layer: { type: 'string', description: 'hladina DXF' },
        color: { ...COLOR, description: 'barva zdroje' },
      },
      [],
    ),
    pen: PEN,
    color: COLOR,
    lineType: S.enumOf(LINE_TYPES, 'typ čáry'),
    skip: { type: 'boolean', description: 'true = tyto čáry nenačítat' },
  },
  ['from'],
);

/** Obsah souboru; chyba souboru = chyba příkazu s hláškou. */
export function openDxf(content: string): DxfDrawing {
  try {
    return readDxf(content);
  } catch (e) {
    if (e instanceof DxfError) return fail('invalid', e.message);
    throw e;
  }
}

function notes(d: DxfDrawing, r: DxfImportResult): string[] {
  const count = r.symbols.reduce((n, s) => n + s.drafts.length, 0);
  const doubles = r.symbols.reduce((n, s) => n + s.duplicates, 0);
  const skipped = skippedText(r.skipped);
  const what = r.symbols.length === 1 ? `značka „${r.symbols[0]?.name ?? ''}“` : `značek ${r.symbols.length}`;
  return [
    `Načteno z DXF: ${what}, čar a textů ${count}${doubles ? `, vynecháno zdvojených ${doubles}` : ''}.`,
    ...(skipped ? [`Přeskočeno z DXF: ${skipped}.`] : []),
    ...(d.truncated ? ['Soubor DXF je neúplný (chybí konec) – načetlo se, co v něm je.'] : []),
  ];
}

export const dxfImport = defineCommand<DxfImportOptions & { content: string; target?: 'symbols' }>({
  name: 'dxf.import',
  label: 'Importovat DXF',
  description:
    'Načte textové DXF (content = obsah souboru) do značek 2D v projektu; každý blok = jedna značka. Nejdřív ' +
    'dxf.inspect (bloky, rozměry, hladiny a barvy). blocks = jména bloků, „*Model_Space“ = celý výkres (výchozí ' +
    'návrh z dxf.inspect); units (výchozí z hlavičky nebo odhad), kind model = skutečná velikost / paper = mm na ' +
    'papíře (výchozí podle velikosti), category, base = bod vložení, velikost factor, nebo width / height (jedna ' +
    'zachová poměr stran), colors source / black, pen = jedno pero pro vše, lineMap = pravidla podle hladiny a ' +
    'barvy zdroje (pen, color, lineType, skip). Vrátí id značek; vložení symbol.place.',
  group: 'Anotace',
  params: S.object(
    {
      content: { type: 'string', description: 'obsah souboru DXF (textové ASCII DXF; DWG ne)' },
      target: S.enumOf(['symbols'], 'kam: symbols = značky 2D'),
      blocks: { type: 'array', minItems: 1, items: { type: 'string' }, description: 'jména bloků' },
      units: S.enumOf(DXF_UNITS, 'jednotky výkresu'),
      kind: UNITS,
      category: CATEGORY,
      name: { type: 'string', description: 'název; jen jedna značka (výchozí jméno bloku)' },
      base: S.enumOf(
        DXF_BASES,
        'bod vložení: origin = počátek DXF / bloku, bottomCenter = dole uprostřed, center = střed, bottomLeft = levý dolní roh',
      ),
      factor: S.number('poměr velikosti (1 = beze změny)', { exclusiveMinimum: 0 }),
      width: SIZE('šířka'),
      height: SIZE('výška'),
      colors: S.enumOf(['source', 'black'], 'barvy čar: podle zdroje, nebo vše černě (výplně zůstanou)'),
      pen: PEN,
      lineMap: { type: 'array', items: LINE_RULE, description: 'čáry a barvy podle hladiny a barvy zdroje' },
    },
    ['content'],
  ),
  run(model, p, ctx) {
    const d = openDxf(p.content);
    const r = importDxf(model, d, p, ctx.newId);
    return {
      model: r.model,
      created: r.symbols.map((s) => s.blockId),
      notes: notes(d, r),
      output: {
        units: r.units,
        kind: r.kind,
        symbols: r.symbols.map((s) => ({
          blockId: s.blockId,
          name: s.name,
          width: Math.round(s.width * 10) / 10,
          height: Math.round(s.height * 10) / 10,
          direction: s.direction ?? null,
          drafts: s.drafts.length,
        })),
        skipped: r.skipped,
      },
    };
  },
});
