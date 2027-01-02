// Zápisy, na které stránka neodpověděla včas (nález z praxe 2. 1. 2027: ze tří kót v řezu se dvě provedly a jedna ne).
// Most si je pamatuje a dozví se, jak dopadly: stránka odpoví, až doběhne výpočet, a volání, které do vypršení lhůty
// nezačalo, zahodí. Odpovídá v pořadí dotazů, takže odpověď na pozdější volání bez odpovědi na dřívější = neprovedlo se.
// Totéž zopakované volání se proto podruhé nespustí, dokud AI neví, jak první dopadlo.
import { callReadsOnly, createCoreRegistry, type CommandRegistry, type ToolReply } from '@bim-light/core';

export type LateState = 'waiting' | 'done' | 'failed' | 'skipped' | 'unknown';

interface Late {
  readonly appId: string;
  readonly id: number;
  readonly tool: string;
  readonly args: Record<string, unknown>;
  readonly at: string;
  state: LateState;
  reply?: ToolReply;
}

/** Řádek pro AI (app_state, app_list › lateCalls). */
export interface LateRow {
  readonly tool: string;
  readonly args: Record<string, unknown>;
  readonly at: string;
  readonly state: LateState;
  readonly note: string;
  readonly created?: unknown;
  readonly error?: unknown;
}

const NOTES: Record<LateState, string> = {
  waiting: 'Stránka ho ještě počítá nebo na něj nedošla řada – neopakuj ho, zavolej znovu app_state.',
  done: 'Provedl se. Neopakuj ho.',
  failed: 'Stránka ho odmítla, model se nezměnil.',
  skipped: 'Neprovedl se (stránka se k němu do konce lhůty nedostala) – můžeš ho zopakovat.',
  unknown:
    'Stránka se mezitím odpojila nebo se dávka vrátila – ověř dotazem, jestli v modelu je, než ho zopakuješ.',
};

const KEPT = 20;
let registry: CommandRegistry | null = null;

/** Mění volání model? (snímek, pohled a dotazy ne) */
export const writes = (tool: string, args: Record<string, unknown>): boolean =>
  !tool.startsWith('app.') && !callReadsOnly((registry ??= createCoreRegistry()), tool, args);

const createdOf = (r: ToolReply | undefined): unknown =>
  r?.ok && r.data && typeof r.data === 'object' ? (r.data as { created?: unknown }).created : undefined;

const same = (x: Late, tool: string, args: Record<string, unknown>) =>
  x.tool === tool && JSON.stringify(x.args) === JSON.stringify(args);

export class LateCalls {
  private list: Late[] = [];
  /** Odeslaná Zpět a vrácení dávky: až doběhnou, provedený zápis už platit nemusí. */
  private readonly undoes = new Set<string>();

  /** Volání odešlo stránce. */
  sent(appId: string, id: number, tool: string, args: Record<string, unknown>) {
    if (tool === 'history.undo' || (tool === 'ai.batch' && args['action'] === 'rollback'))
      this.undoes.add(`${appId}/${id}`);
  }

  /** Volání vypršelo; dotazy se nepamatují, ty jde zopakovat. */
  timedOut(appId: string, id: number, tool: string, args: Record<string, unknown>) {
    if (!writes(tool, args)) return;
    this.list.push({ appId, id, tool, args, at: new Date().toISOString(), state: 'waiting' });
    this.list = this.list.slice(-KEPT);
  }

  /** Stránka odpověděla na volání `id` (včas i pozdě): dřívější volání bez odpovědi zahodila. */
  replied(appId: string, id: number, reply: ToolReply) {
    for (const x of this.list) {
      if (x.appId !== appId || x.state !== 'waiting' || x.id > id) continue;
      if (x.id < id) x.state = 'skipped';
      else Object.assign(x, { reply, state: reply.ok ? 'done' : 'failed' });
    }
    const undo = this.undoes.delete(`${appId}/${id}`);
    // Uživatel dávku přerušil: co se v ní provedlo, je vrácené.
    if (reply.ok ? undo : reply.error?.code === 'aborted') this.undone(appId, id);
  }

  /** Stránka se odpojila: rozdělaná dávka se vrátila a na zbytek už neodpoví. */
  closed(appId: string) {
    this.undone(appId, Infinity);
  }

  /** Zápisy před voláním `before` už platit nemusí: jestli platí, ukáže jen model. */
  private undone(appId: string, before: number) {
    for (const x of this.list)
      if (x.appId === appId && x.id < before && (x.state === 'done' || x.state === 'waiting'))
        x.state = 'unknown';
  }

  /** Odpověď na zopakovaný zápis, který už proběhl nebo ještě běží; null = pustit. */
  repeated(appId: string, tool: string, args: Record<string, unknown>): ToolReply | null {
    const x = this.list.filter((l) => l.appId === appId && same(l, tool, args)).at(-1);
    if (!x || (x.state !== 'waiting' && x.state !== 'done')) return null;
    if (x.state === 'waiting')
      return {
        ok: false,
        error: {
          code: 'pending',
          message: `Stejný zápis z ${x.at} ještě nemá odpověď, podruhé se nespustil. ${NOTES.waiting}`,
        },
      };
    // Nová dávka se stejným názvem je nová dávka; otevřenou nebo zavřenou podruhé odmítne stránka sama.
    if (tool === 'ai.batch') return null;
    this.list = this.list.filter((l) => l !== x);
    const data = x.reply?.data && typeof x.reply.data === 'object' ? x.reply.data : {};
    const late = `Tento zápis se provedl už při volání z ${x.at}; podruhé se nespustil a tohle je jeho výsledek.`;
    return { ok: true, data: { ...data, late } };
  }

  /** Přehled pro AI; `seen` = AI výsledek dostala, vyřízené se zapomenou a stejný zápis smí proběhnout znovu. */
  rows(seen: boolean): LateRow[] {
    const rows = this.list.map((x): LateRow => {
      const created = createdOf(x.reply);
      return {
        ...{ tool: x.tool, args: x.args, at: x.at, state: x.state, note: NOTES[x.state] },
        ...(created !== undefined && { created }),
        ...(x.state === 'failed' && { error: x.reply?.error }),
      };
    });
    if (seen) this.list = this.list.filter((x) => x.state === 'waiting');
    return rows;
  }
}
