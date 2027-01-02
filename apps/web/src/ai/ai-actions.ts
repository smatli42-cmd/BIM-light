// Akce okna AI (K6): zeptat se, přerušit, Potvrdit (dávka do modelu jako jeden krok Zpět), Zahodit.
// AI pracuje na kopii modelu v sezení jádra; projekt se změní jen tlačítkem Potvrdit, a to přehráním stejných
// příkazů registru (základ 6). Chyba sítě, klíče nebo limitu = hláška v okně a model beze změny.
import { AiSession, APP_INSTRUCTIONS, apiToolDefs, batchPreview, replayWrites } from '@bim-light/core';
import type { BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { Session } from '../session/session.ts';
import { createSend, describeApiError, isAbort, type AiSend } from './ai-client.ts';
import { ToolRunner, type ToPng } from './ai-exec.ts';
import { runLoop, type LoopStop } from './ai-loop.ts';
import { emptyUsage, modelById, addUsage } from './ai-models.ts';
import { aiState, appContext, type AiState, type ChatLine } from './ai-state.ts';
import { blockedByLock } from '../session/edit-lock.ts';
import { historyChanged } from '../session/history.ts';
import { stepWatch } from '../session/step-log/types.ts';
import { userEditing } from '../session/user-editing.ts';
import { liveBatch } from './live/live-runner.ts';

export interface AskDeps {
  /** Náhrada volání API (testy); jinak SDK s klíčem uživatele. */
  readonly send?: AiSend;
  readonly toPng?: ToPng | null;
}

const STOP_NOTE: Record<Exclude<LoopStop, 'done'>, string> = {
  rounds: 'AI došel povolený počet kol (ochrana tokenů) – zkontroluj náhled, případně napiš „pokračuj“.',
  aborted: 'Přerušeno. Co AI stihla, je v náhledu; model projektu se nezměnil.',
  refusal: 'AI požadavek odmítla.',
  max_tokens: 'Odpověď AI byla příliš dlouhá a useknutá – zkus zadání rozdělit.',
};

const say = (st: AiState, role: ChatLine['role'], text: string) => st.lines.push({ role, text });

/** Sezení AI nad kopií současného modelu (vznikne s první zprávou a po každém Potvrdit). */
function ensureSession(s: Session, st: AiState): AiSession {
  if (!st.ai) {
    st.base = s.editor.model;
    st.ai = new AiSession(st.base, {
      ...{ registry: s.registry, sessionTools: [], variant: s.editor.variant, watch: stepWatch(s) },
    });
  }
  return st.ai;
}

export async function askAi(s: Session, prompt: string, deps: AskDeps = {}) {
  const st = aiState(s);
  const text = prompt.trim();
  if (!text || st.status === 'running') return;
  if (!st.key && !deps.send) {
    st.setup = true;
    say(st, 'error', 'Nejdřív zadej svůj klíč k API Claude (Nastavení AI).');
    s.changed();
    return;
  }
  if (liveBusy(s, st)) return;
  const ai = ensureSession(s, st);
  if (!st.label) st.label = text.length > 48 ? `${text.slice(0, 47)}…` : text;
  say(st, 'user', text);
  const note = st.pendingNote ? `${st.pendingNote}\n` : '';
  st.pendingNote = '';
  pushUser(st, `${note}${text}\n\n${appContext(s)}`);
  st.status = 'running';
  st.round = 0;
  st.startedAt = Date.now();
  st.usage = emptyUsage();
  st.abort = new AbortController();
  s.changed();
  const model = modelById(st.settings.model);
  const tools = ai.tools();
  const runner = new ToolRunner(ai, tools, deps.toPng ?? null);
  try {
    const r = await runLoop(st.messages, deps.send ?? createSend(st.key, model), runner, {
      system: APP_INSTRUCTIONS,
      tools: apiToolDefs(tools) as unknown as BetaTool[],
      maxRounds: st.settings.maxRounds,
      signal: st.abort.signal,
      usage: st.usage,
      onRound: (n) => {
        st.round = n;
        s.changed();
      },
      onEvent: (e) => {
        const text = e.kind === 'tool' ? toolLabel(s, e.text) : e.text;
        say(st, e.kind === 'text' ? 'ai' : 'tool', e.error ? `${text} – chyba, AI opraví` : text);
        s.changed();
      },
    });
    if (r.stop !== 'done') say(st, 'note', STOP_NOTE[r.stop]);
  } catch (e) {
    say(st, isAbort(e) ? 'note' : 'error', isAbort(e) ? STOP_NOTE.aborted : describeApiError(e));
  }
  finish(s, st);
}

/** Most naživo a okno AI nepracují současně (navrh-most-nazivo RC 3). */
function liveBusy(s: Session, st: AiState): boolean {
  if (!liveBatch(s)) return false;
  say(st, 'error', 'Projekt právě upravuje AI přes most (Claude Code) – počkej na konec úpravy.');
  s.changed();
  return true;
}

function finish(s: Session, st: AiState) {
  addUsage(st.total, {
    input_tokens: st.usage.input,
    output_tokens: st.usage.output,
    cache_read_input_tokens: st.usage.cacheRead,
    cache_creation_input_tokens: st.usage.cacheWrite,
  });
  st.abort = null;
  st.preview = st.ai && st.base ? batchPreview(st.ai, st.base, s.registry) : null;
  st.status = st.preview && !st.preview.empty ? 'preview' : 'idle';
  s.changed();
}

/** Přerušit běh (tlačítko Přerušit); co AI stihla, zůstane v náhledu. */
export function stopAi(s: Session) {
  aiState(s).abort?.abort();
}

/** Potvrdit: zápisy AI se přehrají do projektu jako jeden krok Zpět. */
export function confirmAi(s: Session) {
  const st = aiState(s);
  if (st.status !== 'preview' || !st.ai || blockedByLock(s)) return;
  // Zrušit v úpravách skupiny nebo Editoru 2D by návrh zahodilo s nimi (RD-28); náhled zatím počká.
  if (userEditing(s)) return s.toast('Nejdřív dokonči úpravy (Hotovo / Zrušit), pak návrh AI potvrď.', 'bad');
  // Projekt se během návrhu změnil (ruční úprava): zapíše se nad současný stav, když to příkazy dovolí, a okno
  // to řekne – výsledek se může od náhledu lišit, Zpět vrátí celou dávku.
  const moved = s.editor.model !== st.base;
  let r: ReturnType<typeof replayWrites>;
  try {
    r = replayWrites(s.editor, st.ai.writes, `AI: ${st.label}`);
  } catch (e) {
    // Neočekávaná chyba příkazu: editor je už vrácený před dávku (replayWrites), okno to řekne.
    say(st, 'error', `Dávku nejde zapsat – chyba programu (${e instanceof Error ? e.message : String(e)}).`);
    s.changed();
    return;
  }
  if (!r.ok) {
    say(
      st,
      'error',
      `Dávku nejde zapsat – model se mezitím změnil (${r.name}: ${r.error.message}). Zahoď ji a zadej znovu.`,
    );
    s.changed();
    return;
  }
  say(st, 'note', `Zapsáno do projektu jako jeden krok Zpět „AI: ${st.label}“.`);
  if (moved)
    say(st, 'note', 'Projekt se během návrhu změnil – výsledek se může od náhledu lišit, zkontroluj ho.');
  Object.assign(st, { ai: null, base: null, preview: null, label: '', status: 'idle' });
  // Rozdělaný nástroj a otevřené nabídky nad starým stavem končí jako po zápisu přes most (STAV-ai 30, RD-20).
  historyChanged(s);
}

/** Zahodit: kopie modelu zmizí, projekt se nezměnil; AI se to dozví s další zprávou. */
export function discardAi(s: Session) {
  const st = aiState(s);
  if (st.status === 'running') return;
  if (st.ai?.writes.length) {
    say(st, 'note', 'Návrh zahozen, projekt je beze změny.');
    st.pendingNote = '(Uživatel předchozí návrh zahodil – projekt je ve stavu před ním.)';
  }
  Object.assign(st, { ai: null, base: null, preview: null, label: '', status: 'idle' });
  s.changed();
}

/** Nástroj v okně česky s kódem v závorce („Schodiště (stair.create)“), aby šel dohledat v nápovědě. */
function toolLabel(s: Session, name: string): string {
  const label = s.registry.get(name)?.label ?? s.registry.getQuery(name)?.label;
  return label ? `${label} (${name})` : name;
}

/** Zpráva uživatele; po chybě API nebo přerušení před odpovědí se spojí s předchozí (žádné dvě za sebou). */
function pushUser(st: AiState, text: string) {
  const last = st.messages.at(-1);
  if (last?.role === 'user' && typeof last.content === 'string') last.content = `${last.content}\n\n${text}`;
  else st.messages.push({ role: 'user', content: text });
}
