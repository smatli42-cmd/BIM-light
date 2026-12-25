// Nástroj mostu pro zaměření geodeta z disku (navrh-teren kap. 7, T1c): most soubor přečte a dekóduje, práci udělá
// jádro (dotaz terrain.readSurvey, příkaz terrain.importSurvey) – v souboru i v připojeném programu stejně.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, isAbsolute } from 'node:path';
import { decodeDxf, DXF_LIMITS, DxfError, type ToolDescription } from '@bim-light/core';
import { FileError } from './files.ts';

export const SURVEY_TOOL = 'terrain.importFile';

export const SURVEY_TOOLS: readonly ToolDescription[] = [
  {
    name: SURVEY_TOOL,
    description:
      'Vloží do terénu zaměření geodeta ze souboru .txt, .csv nebo .dxf na disku. Nejdřív inspect: true – řekne, co je ' +
      'v kterém sloupci nebo hladině, které čáry jsou terénní hrany, co není jasné a jak výšky sedí na ČÚZK, nic ' +
      'nezapíše. Výška může být text u bodu, atribut bloku nebo skutečné Z. options = parametry ' +
      'příkazu terrain.importSurvey bez text a file (columns, layers, edges, edgeCodes, keepCodes, base, shift, georef, sourceId…). Soubor se ' +
      'nikam neposílá. DWG převeď na DXF.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'úplná cesta k souboru' },
        inspect: { type: 'boolean', description: 'jen přečíst nanečisto' },
        options: { type: 'object', description: 'parametry příkazu bez text a file' },
        dryRun: { type: 'boolean', description: 'nanečisto: vrátí rozdíl, model nezmění' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { path: 'D:/zamereni/pozemek.dxf', inspect: true },
      { path: 'D:/zamereni/pozemek.txt', options: { fetched: '2026-12-25' } },
    ],
  },
];

function readPath(path: string): string {
  if (!isAbsolute(path)) throw new FileError(`Cesta musí být úplná (např. D:/zamereni/pozemek.txt): ${path}`);
  if (!['.txt', '.csv', '.dxf', '.dwg'].includes(extname(path).toLowerCase()))
    throw new FileError(`Soubor musí mít příponu .txt, .csv nebo .dxf: ${path}`);
  if (!existsSync(path)) throw new FileError(`Soubor neexistuje: ${path}`);
  if (statSync(path).size > DXF_LIMITS.size)
    throw new FileError(`Soubor je moc velký (nejvýš ${DXF_LIMITS.size / 1e6} MB): ${path}`);
  try {
    return decodeDxf(readFileSync(path));
  } catch (e) {
    if (e instanceof DxfError) throw new FileError(e.message);
    throw e;
  }
}

/** Argumenty command_run pro soubor zaměření; den vložení je dnešek, když ho AI nezadá. */
export function surveyRunArgs(args: Record<string, unknown>, today: string): Record<string, unknown> {
  const path = String(args['path'] ?? '');
  const text = readPath(path);
  const options = typeof args['options'] === 'object' && args['options'] ? args['options'] : {};
  if (args['inspect'] === true) {
    const {
      georef: _g,
      sourceId: _s,
      fetched: _f,
      edges: _e,
      ...reading
    } = options as Record<string, unknown>;
    return { name: 'terrain.readSurvey', args: { ...reading, text } };
  }
  return {
    name: 'terrain.importSurvey',
    args: { fetched: today, ...options, file: basename(path), text },
    ...(args['dryRun'] === true && { dryRun: true }),
  };
}
