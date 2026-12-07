// Jména nástrojů pro MCP: v registru je tečka (stair.setDivision), klienti MCP (Claude) chtějí jen písmena,
// číslice, „_“ a „-“, proto stair_setDivision. Opravy z stair.check nesou jméno příkazu s tečkou; most k nim
// doplní `tool` = jméno nástroje MCP, aby je AI zavolala beze změny.

export const toMcpName = (name: string) => name.replace(/\./g, '_');

/** Doplní `tool` ke každému objektu s `command`, který je nástrojem sady (opravy v nálezech). */
export function withToolNames(value: unknown, known: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((v) => withToolNames(v, known));
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = withToolNames(v, known);
  const command = out['command'];
  if (typeof command === 'string' && known.has(command)) out['tool'] = toMcpName(command);
  return out;
}
