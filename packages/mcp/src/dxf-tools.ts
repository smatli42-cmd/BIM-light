// Nástroj mostu pro import DXF z disku (návrh Editor 2D -1, 7.3: most přečte soubor z cesty; Značky 2D Z4).
// Soubor přečte a dekóduje most, práci udělá jádro (dotaz dxf.inspect, příkaz dxf.import) – v souboru
// i v připojeném programu stejně přes command_run.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, isAbsolute } from 'node:path';
import { decodeDxf, DXF_LIMITS, DxfError, type ToolDescription } from '@bim-light/core';
import { FileError } from './files.ts';

export const DXF_TOOL = 'dxf.importFile';

export const DXF_TOOLS: readonly ToolDescription[] = [
  {
    name: DXF_TOOL,
    description:
      'Načte soubor .dxf z disku do značek 2D (každý blok = jedna značka). Nejdřív inspect: true – vrátí bloky ' +
      's rozměry, jednotky, hladiny × barvy a co se přeskočí, nic nezapíše. Pak import s options = parametry ' +
      'příkazu dxf.import bez content (blocks, units, kind, category, name, base, factor / width / height, ' +
      'colors, pen, lineMap; podrobně command_find „dxf.import“). Značky vlož symbol.place. DWG převeď na DXF.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'úplná cesta k souboru .dxf' },
        inspect: { type: 'boolean', description: 'jen vypsat obsah souboru' },
        options: { type: 'object', description: 'parametry příkazu dxf.import bez content' },
        dryRun: { type: 'boolean', description: 'nanečisto: vrátí rozdíl, model nezmění' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { path: 'D:/znacky/wc.dxf', inspect: true },
      { path: 'D:/znacky/wc.dxf', options: { blocks: ['WC_pudorys'], category: 'sc-sanitary-2d' } },
    ],
  },
];

/** Text souboru DXF; špatná cesta nebo soubor = FileError s důvodem. */
export function readDxfPath(path: string): string {
  if (!isAbsolute(path)) throw new FileError(`Cesta musí být úplná (např. D:/znacky/wc.dxf): ${path}`);
  if (!['.dxf', '.dwg'].includes(extname(path).toLowerCase()))
    throw new FileError(`Soubor musí mít příponu .dxf: ${path}`);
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

/** Argumenty command_run pro soubor DXF. */
export function dxfRunArgs(args: Record<string, unknown>): Record<string, unknown> {
  const content = readDxfPath(String(args['path'] ?? ''));
  if (args['inspect'] === true) return { name: 'dxf.inspect', args: { content } };
  const options = typeof args['options'] === 'object' && args['options'] ? args['options'] : {};
  return {
    name: 'dxf.import',
    args: { ...options, content },
    ...(args['dryRun'] === true && { dryRun: true }),
  };
}
