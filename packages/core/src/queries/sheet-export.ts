// Dotaz sheet.exportPdf: export výkresů do PDF jedním příkazem se stejnými volbami jako okno exportu. Jádro vrátí
// plán (soubory, výkresy, volby); bajty sestaví @bim-light/core/pdf a uloží hostitel – web stažením, most k AI
// do složky (základy 6, 13, 15).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import {
  PDF_DEFAULTS,
  pdfExportPlan,
  sheetLabel,
  type PdfColors,
  type PdfFiles,
} from '../sheet/export-plan.ts';
import { defineQuery } from './types.ts';

export const EXPORT_PDF = 'sheet.exportPdf';

/** Hodnota folderId pro výkresy bez složky. */
const UNFILED = 'none';

interface Params {
  sheetIds?: Id[];
  folderId?: Id;
  files?: PdfFiles;
  colors?: PdfColors;
  layers?: boolean;
  path?: string;
  overwrite?: boolean;
}

function check(m: Model, p: Params): void {
  const lost = p.sheetIds?.find((id) => !m.sheets[id]);
  if (lost !== undefined) fail('not-found', `Výkres ${lost} neexistuje (seznam: sheet.list)`);
  if (p.folderId !== undefined && p.folderId !== UNFILED && !m.sheetFolders[p.folderId])
    fail('not-found', `Složka výkresů ${p.folderId} neexistuje (seznam: sheet.list)`);
}

export const sheetExportPdf = defineQuery<Params, unknown>({
  name: EXPORT_PDF,
  label: 'Export výkresů do PDF',
  description:
    'Exportuje výkresy do vektorového PDF ve skutečné velikosti listu, v pořadí Organizátoru, se záložkami podle ' +
    'složek. Výběr: sheetIds, nebo folderId (složka; none = výkresy bez složky), bez obou všechny výkresy. ' +
    `files one = jeden soubor (výchozí), each = každý výkres zvlášť. colors color = barevně (výchozí), mono = ` +
    'čáry černě a výplně šedě. layers = vrstvy PDF podle vrstev programu (výchozí true). path = úplná cesta ' +
    'existující složky, kam most MCP soubory uloží (v otevřeném programu bez path je stáhne prohlížeč); ' +
    'existující soubor přepíše jen s overwrite: true. Názvy souborů vzniknou z čísla a názvu výkresu. Vrátí ' +
    'title, colors, layers a files (název, výkresy; po exportu i stránky, vrstvy, velikost a notes = co se nepovedlo).',
  group: 'Výkresy',
  params: S.object(
    {
      sheetIds: { type: 'array', items: S.id, description: 'výkresy k exportu (sheet.list)' },
      folderId: {
        type: 'string',
        description: 'složka výkresů (sheet.list), nebo none = výkresy bez složky',
      },
      files: S.enumOf(['one', 'each'], 'one = jeden soubor (výchozí), each = každý výkres zvlášť'),
      colors: S.enumOf(['color', 'mono'], 'color = barevně (výchozí), mono = černobíle'),
      layers: { type: 'boolean', description: 'vrstvy PDF (výchozí true)' },
      path: { type: 'string', description: 'jen most MCP: úplná cesta složky pro soubory' },
      overwrite: { type: 'boolean', description: 'jen most MCP: přepsat existující soubory (výchozí false)' },
    },
    [],
  ),
  examples: [
    { path: 'D:/projekty/dum/pdf' },
    { sheetIds: ['SHEET_ID'], colors: 'mono', path: 'D:/projekty/dum/pdf' },
    { folderId: 'FOLDER_ID', files: 'each', layers: false, path: 'D:/projekty/dum/pdf', overwrite: true },
  ],
  run(m, p) {
    check(m, p);
    const plan = pdfExportPlan(m, {
      ...(p.sheetIds && { sheetIds: p.sheetIds }),
      ...(p.folderId !== undefined && { folderId: p.folderId === UNFILED ? null : p.folderId }),
      files: p.files ?? PDF_DEFAULTS.files,
      colors: p.colors ?? PDF_DEFAULTS.colors,
      layers: p.layers ?? PDF_DEFAULTS.layers,
    });
    if (!plan.files.length) fail('invalid', 'Není co exportovat: výběr neobsahuje žádný výkres');
    const label = (id: Id) => {
      const s = m.sheets[id];
      return s ? sheetLabel(m, s) : id;
    };
    return { ...plan, files: plan.files.map((f) => ({ ...f, sheets: f.sheetIds.map(label) })) };
  },
});
