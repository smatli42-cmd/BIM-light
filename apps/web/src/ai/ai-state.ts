// Stav okna AI (K6) vedle Session, mimo model (jako stav nápovědy): rozhovor, kopie modelu, na které AI pracuje
// (sezení AI z jádra), náhled dávky, spotřeba a hláška. Přepnutí sekce panelu ani zavření panelu ho neztratí.
import type { AiSession, BatchPreview, Model } from '@bim-light/core';
import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { Session } from '../session/session.ts';
import { emptyUsage, type AiUsage } from './ai-models.ts';
import { readAiSettings, readKey, type AiSettings } from './ai-settings.ts';

export type AiStatus = 'idle' | 'running' | 'preview';

/** Řádek rozhovoru v okně. */
export interface ChatLine {
  readonly role: 'user' | 'ai' | 'tool' | 'note' | 'error';
  readonly text: string;
}

export interface AiState {
  status: AiStatus;
  /** Klíč k API (jen v paměti stránky a v úložišti prohlížeče, nikdy v modelu). */
  key: string;
  settings: AiSettings;
  /** Otevřené nastavení (klíč, model). */
  setup: boolean;
  lines: ChatLine[];
  /** Rozhovor pro API (i bloky přemýšlení a výsledky nástrojů – posílají se beze změny). */
  messages: BetaMessageParam[];
  /** Sezení AI nad kopií modelu a model, ze kterého kopie vznikla (null = AI zatím nic nezačala). */
  ai: AiSession | null;
  base: Model | null;
  preview: BatchPreview | null;
  /** Název kroku Zpět po Potvrdit (z první zprávy). */
  label: string;
  /** Spotřeba posledního dotazu a celého rozhovoru. */
  usage: AiUsage;
  total: AiUsage;
  /** Poznámka do další zprávy pro AI (uživatel zahodil návrh). */
  pendingNote: string;
  abort: AbortController | null;
  /** Běžící dotaz: kolo a začátek (ms) pro „kolo 3 / 12 · 25 s“. */
  round: number;
  startedAt: number;
  /** Žádost o otevření okna AI v pravém panelu (pole „Změnit slovy“ v editoru skříně); roste o 1. */
  request: number;
}

const states = new WeakMap<Session, AiState>();

/** `?ai` v adrese otevře panel AI hned po startu (ukázka okna AI). */
export const aiFromUrl = () =>
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('ai');

export function aiState(s: Session): AiState {
  let st = states.get(s);
  if (!st) {
    const key = readKey();
    st = {
      status: 'idle',
      key,
      settings: readAiSettings(),
      setup: !key,
      lines: [],
      messages: [],
      ai: null,
      base: null,
      preview: null,
      label: '',
      usage: emptyUsage(),
      total: emptyUsage(),
      pendingNote: '',
      abort: null,
      round: 0,
      startedAt: 0,
      request: 0,
    };
    states.set(s, st);
  }
  return st;
}

/** Kontext aplikace k zprávě: podlaží a vybrané prvky („tento otvor“ = vybraný otvor). */
export function appContext(s: Session): string {
  const storey = s.editor.model.storeys[s.storeyId];
  const picked = Object.entries(s.selection.byKind())
    .filter(([, ids]) => ids.length)
    .map(([k, ids]) => `${k}: ${ids.slice(0, 20).join(', ')}`);
  // Název je text z projektu: v uvozovkách a na jednom řádku, ať se netváří jako věta uživatele (RD-21).
  const where = storey ? `podlaží ${JSON.stringify(storey.name)} (${storey.id})` : 'podlaží neurčeno';
  return `Kontext aplikace: ${where}; vybráno: ${picked.length ? picked.join('; ') : 'nic'}.`;
}

/** Nový rozhovor: zahodí náhled i historii rozhovoru (šetří tokeny). */
export function newChat(s: Session) {
  const st = aiState(s);
  if (st.status === 'running') return;
  Object.assign(st, {
    status: 'idle',
    lines: [],
    messages: [],
    ai: null,
    base: null,
    preview: null,
    label: '',
    usage: emptyUsage(),
    total: emptyUsage(),
    pendingNote: '',
  });
  s.changed();
}
