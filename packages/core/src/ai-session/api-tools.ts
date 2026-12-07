// Nástroje sady v podobě pro AI (sdílí most K0 v packages/mcp i okno AI v aplikaci, K6): jméno bez tečky,
// popis s příklady a zásadami odpovědi zápisu, schéma s objektem na vrcholu. Klienti (MCP, API Claude) chtějí
// v jméně jen písmena, číslice, „_“ a „-“, proto stair_setDivision místo stair.setDivision. Opravy ze
// stair.check nesou jméno příkazu s tečkou; withToolNames k nim doplní `tool`, aby je AI zavolala beze změny.
import type { ToolDescription } from '../commands/registry.ts';

export const toToolName = (name: string) => name.replace(/\./g, '_');

/** Doplní `tool` ke každému objektu s `command`, který je nástrojem sady (opravy v nálezech). */
export function withToolNames(value: unknown, known: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((v) => withToolNames(v, known));
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = withToolNames(v, known);
  const command = out['command'];
  if (typeof command === 'string' && known.has(command)) out['tool'] = toToolName(command);
  return out;
}

/** Popis pro AI: text z registru, příklady volání a u zápisu zásady odpovědi. */
export function describeTool(t: ToolDescription): string {
  const examples = (t.examples ?? []).map((e) => `  ${toToolName(t.name)} ${JSON.stringify(e)}`);
  const write = t.readOnly
    ? ''
    : '\nZápis vrací diff (co přibylo / zmizelo / změnilo se) a findings (nálezy kontroly added / removed, ' +
      'open = kolik jich zbývá); dryRun: true = nanečisto.';
  return `${t.description}${write}${examples.length ? `\nPříklady:\n${examples.join('\n')}` : ''}`;
}

/** Schéma pro AI: vrchol musí být objekt (i u schématu s alternativami oneOf). */
export const objectSchema = (s: ToolDescription['inputSchema']): Record<string, unknown> =>
  ({ type: 'object', ...s }) as unknown as Record<string, unknown>;

export interface ApiToolDef {
  readonly name: string;
  readonly description: string;
  readonly input_schema: Record<string, unknown>;
}

/** Definice nástrojů pro Messages API Claude (okno AI v aplikaci); pořadí je stálé kvůli mezipaměti promptu. */
export function apiToolDefs(tools: readonly ToolDescription[]): ApiToolDef[] {
  return tools.map((t) => ({
    name: toToolName(t.name),
    description: describeTool(t),
    input_schema: objectSchema(t.inputSchema),
  }));
}
