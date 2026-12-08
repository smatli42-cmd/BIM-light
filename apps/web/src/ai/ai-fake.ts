// Náhrada API Claude pro testy okna AI (K6): žádné klíče ani síť. Skript = seznam odpovědí; každá je text
// a / nebo volání nástrojů. Stejný tvar odpovědí jako Messages API, aby smyčka prošla jako naostro.
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AiRequest, AiSend } from './ai-client.ts';

export interface FakeTurn {
  readonly text?: string;
  readonly tools?: readonly { readonly name: string; readonly input: unknown }[];
  readonly stop?: BetaMessage['stop_reason'];
}

/** Odpověď ve tvaru Messages API. */
export function fakeMessage(turn: FakeTurn, n: number): BetaMessage {
  const content = [
    ...(turn.text ? [{ type: 'text', text: turn.text, citations: null }] : []),
    ...(turn.tools ?? []).map((t, i) => ({
      type: 'tool_use',
      id: `toolu_${n}_${i}`,
      name: t.name,
      input: t.input,
    })),
  ];
  return {
    id: `msg_${n}`,
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content,
    stop_reason: turn.stop ?? (turn.tools?.length ? 'tool_use' : 'end_turn'),
    stop_sequence: null,
    usage: {
      input_tokens: 1000,
      output_tokens: 100,
      cache_read_input_tokens: n > 1 ? 9000 : 0,
      cache_creation_input_tokens: n > 1 ? 0 : 9000,
    },
  } as unknown as BetaMessage;
}

/** Skriptovaná náhrada: vrací odpovědi popořadě a pamatuje si požadavky. */
export function fakeSend(script: readonly FakeTurn[]): AiSend & { requests: AiRequest[] } {
  const requests: AiRequest[] = [];
  const send = async (req: AiRequest, signal: AbortSignal) => {
    requests.push({ ...req, messages: [...req.messages] });
    if (signal.aborted) throw Object.assign(new Error('Přerušeno'), { name: 'AbortError' });
    const turn = script[requests.length - 1] ?? { text: 'Hotovo.' };
    return fakeMessage(turn, requests.length);
  };
  return Object.assign(send, { requests });
}
