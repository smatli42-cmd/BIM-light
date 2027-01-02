// Kdy se stránka odpojila a co v tu chvíli počítala (pád 2. 1. 2027, docs/STAV-odolnost.md). Čte ho AI v app_list,
// app_state a app_log; z volání jen jméno, parametry ne.
import type { CommandRegistry } from '@bim-light/core';
import { createCoreRegistry } from '@bim-light/core';

export interface Waiting {
  readonly tool: string;
  /** Kdy volání odešlo (ms). */
  readonly since: number;
  /** Dokdy ho stránka smí začít počítat (ms); potom ho přeskočí. */
  readonly until: number;
}

export interface Disconnect {
  readonly at: string;
  readonly appId: string;
  /** Volání bez odpovědi v pořadí, jak odešla; první stránka právě počítala. Prázdné = nepracovala pro AI. */
  readonly waiting: readonly { readonly tool: string; readonly waitedMs: number }[];
}

const KEPT = 10;
let registry: CommandRegistry | null = null;

/** Jméno pro záznam: u command.run spouštěný příkaz, je-li v registru. */
export function callName(tool: string, args: Record<string, unknown>): string {
  const inner = args['name'];
  if (tool !== 'command.run' || typeof inner !== 'string') return tool;
  const r = (registry ??= createCoreRegistry());
  return (r.get(inner) ?? r.getQuery(inner)) ? inner : tool;
}

export class Disconnects {
  private list: Disconnect[] = [];

  add(appId: string, waiting: readonly Waiting[], now = Date.now()) {
    const rows = waiting.map((w) => ({ tool: w.tool, waitedMs: now - w.since }));
    this.list = [...this.list, { at: new Date(now).toISOString(), appId, waiting: rows }].slice(-KEPT);
  }

  rows(): readonly Disconnect[] {
    return this.list;
  }
}
