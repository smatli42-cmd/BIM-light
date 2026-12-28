// Nástroj mostu query_run (MV1209-5): dotazy registru jen pro čtení. command_run umí i mazat, proto ho klient MCP
// smí nechat potvrdit při každém volání – čtení přes query_run potvrzení nepotřebuje. Most ho převede na
// command.run, takže funguje i se starší stránkou; zápis a export souborů odmítne.
import { COMMAND_TOOLS, isPdfExport, type CommandRegistry, type ToolDescription } from '@bim-light/core';
import { error, type McpResult } from './result.ts';

export const QUERY_TOOL = 'query.run';
/** Čím se dotaz opravdu spustí. */
export const RUN_TOOL = 'command_run';

const RUN = COMMAND_TOOLS.find((t) => t.name === 'command.run') as ToolDescription;
const { dryRun: _dryRun, ...PROPERTIES } = RUN.inputSchema.properties ?? {};

export const QUERY_TOOLS: readonly ToolDescription[] = [
  {
    name: QUERY_TOOL,
    description:
      'Spustí dotaz registru podle jména z command_find (readOnly: true) – jen čte, model ani soubory nemění, ' +
      'klient ho nemusí nechat potvrdit. Odpověď zkrátíš: fields = jen tato pole, limit a offset = část seznamu ' +
      '(odpověď {total, items, nextOffset}). Zápis jde přes command_run.',
    inputSchema: { ...RUN.inputSchema, properties: PROPERTIES },
    readOnly: true,
    examples: [{ name: 'project.info' }, { name: 'wall.list', fields: ['id', 'typeName'], limit: 50 }],
  },
];

/** Smí se jméno spustit jako čtení? Jinak chyba s radou. */
export function queryProblem(registry: CommandRegistry, args: Record<string, unknown>): McpResult | null {
  const name = String(args['name'] ?? '');
  if (registry.getQuery(name) && !isPdfExport(name, args)) return null;
  return error('not-a-query', `${name} není dotaz jen pro čtení – spusť ho přes command_run`);
}
