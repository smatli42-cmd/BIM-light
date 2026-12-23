// Smyčka rozhovoru s AI (K6): volání API → AI chce nástroje → provést na kopii modelu → výsledky zpět → znovu,
// dokud AI neskončí. Vlastní smyčka (ne Tool Runner SDK), protože potřebuje přerušení, strop počtu kol
// (ochrana tokenů) a průběžné hlášení do okna. Bez DOM a bez sítě – volání API je předané (AiSend).
import type {
  BetaContentBlock,
  BetaMessageParam,
  BetaTool,
  BetaToolResultBlockParam,
  BetaToolUseBlock,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AiSend } from './ai-client.ts';
import type { ToolRunner } from './ai-exec.ts';
import { addUsage, type AiUsage } from './ai-models.ts';

export type LoopStop = 'done' | 'rounds' | 'aborted' | 'refusal' | 'max_tokens';

export interface LoopEvent {
  readonly kind: 'text' | 'tool';
  /** Text AI, nebo jméno nástroje sady. */
  readonly text: string;
  readonly error?: boolean;
}

export interface LoopOptions {
  readonly system: string;
  readonly tools: readonly BetaTool[];
  readonly maxRounds: number;
  readonly signal: AbortSignal;
  /** Spotřeba se sčítá sem průběžně (zůstane i po chybě uprostřed). */
  readonly usage: AiUsage;
  readonly onEvent: (e: LoopEvent) => void;
  /** Začíná kolo č. (pro „kolo 3 / 12“ v okně). */
  readonly onRound?: (round: number) => void;
}

export interface LoopResult {
  readonly stop: LoopStop;
  readonly rounds: number;
}

const isToolUse = (b: BetaContentBlock): b is BetaToolUseBlock => b.type === 'tool_use';

/**
 * Projde kola rozhovoru; `messages` doplňuje na místě (odpovědi AI i výsledky nástrojů), takže rozhovor
 * jde po skončení nebo přerušení navázat další zprávou uživatele. Chyba API se vyhodí volajícímu.
 */
export async function runLoop(
  messages: BetaMessageParam[],
  send: AiSend,
  runner: ToolRunner,
  o: LoopOptions,
): Promise<LoopResult> {
  for (let round = 1; round <= o.maxRounds; round++) {
    if (o.signal.aborted) return { stop: 'aborted', rounds: round - 1 };
    o.onRound?.(round);
    const msg = await send({ system: o.system, tools: o.tools, messages }, o.signal);
    addUsage(o.usage, msg.usage);
    for (const b of msg.content)
      if (b.type === 'text' && b.text.trim()) o.onEvent({ kind: 'text', text: b.text });
    const calls = msg.content.filter(isToolUse);
    // Odmítnutí nebo useknutý výstup: nástroje z tohoto kola se nespouštějí (vstup může být neúplný).
    if (msg.stop_reason === 'refusal') return { stop: 'refusal', rounds: round };
    if (msg.stop_reason === 'max_tokens' || msg.stop_reason === 'model_context_window_exceeded')
      return { stop: 'max_tokens', rounds: round };
    // Prázdnou odpověď by API v dalším dotazu odmítlo a rozhovor by nešel dál (RD-22).
    if (msg.content.length) messages.push({ role: 'assistant', content: msg.content });
    if (msg.stop_reason === 'pause_turn') continue;
    if (!calls.length) return { stop: 'done', rounds: round };
    const results: BetaToolResultBlockParam[] = [];
    for (const c of calls) {
      const r = await runner.run(c);
      o.onEvent({ kind: 'tool', text: runner.nameOf(c.name), ...(r.is_error ? { error: true } : {}) });
      results.push(r);
    }
    // Všechny výsledky jedním blokem (jinak by AI přestala volat nástroje souběžně).
    messages.push({ role: 'user', content: results });
  }
  return { stop: 'rounds', rounds: o.maxRounds };
}
