// Popsat slovy (podhledy P11): AI navrhne podhled nad kopií modelu stejnými příkazy, jaké má myš, a hotový návrh se
// zapíše jako jeden krok Zpět. Připojení, klíč, model a počet kol jsou z okna AI; najednou pracuje jen jedna AI.
import {
  AiSession,
  apiToolDefs,
  CEILING_APP_INSTRUCTIONS,
  CEILING_TOOLSET,
  replayWrites,
  solvedCeiling,
  type Id,
} from '@bim-light/core';
import type { BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { isWordsOpen, keepWords, type CeilingWords } from '../session/ceiling-words.ts';
import { showTwoWindows } from '../session/ceiling-view.ts';
import { blockedByLock } from '../session/edit-lock.ts';
import { oneStep } from '../session/history.ts';
import type { Session } from '../session/session.ts';
import { userEditing } from '../session/user-editing.ts';
import { createSend, describeApiError, isAbort, type AiSend } from './ai-client.ts';
import { ToolRunner } from './ai-exec.ts';
import { runLoop, type LoopStop } from './ai-loop.ts';
import { addUsage, emptyUsage, modelById } from './ai-models.ts';
import { aiState } from './ai-state.ts';
import { liveBatch } from './live/live-runner.ts';

const STOPPED: Record<Exclude<LoopStop, 'done'>, string> = {
  rounds: 'AI došel povolený počet kol. Zkontrolujte návrh, nebo popis zkraťte.',
  aborted: 'Přerušeno, podhled se nezměnil.',
  refusal: 'AI požadavek odmítla.',
  max_tokens: 'Odpověď AI byla příliš dlouhá. Zkuste popis zkrátit.',
};

/** Zadání pro AI: který podhled a co má umět. */
export function wordsTask(s: Session, ceilingId: Id, text: string): string {
  const room = solvedCeiling(s.model, ceilingId)?.room;
  // Název je text z projektu: v uvozovkách, ať se netváří jako věta uživatele.
  const where = room ? ` v místnosti ${JSON.stringify(`${room.number} ${room.name}`.trim())}` : '';
  return `Podhled ceilingId ${ceilingId}${where}.\nPopis: ${text}`;
}

/** Zadání do schránky pro AI připojenou přes Soubor › Připojit AI (bez klíče v programu). */
export const wordsForConnected = (s: Session, ceilingId: Id, text: string): string =>
  `V otevřeném programu BIM-light uprav podle popisu podhled příkazem ceiling.compose, jako jeden krok Zpět. ` +
  `Nejdřív si přečti návod guide podhledy.\n${wordsTask(s, ceilingId, text)}`;

/** Proč teď navrhovat nejde; null = jde. */
function busy(s: Session): string | null {
  const st = aiState(s);
  if (st.status === 'running') return 'AI právě pracuje. Počkejte, až skončí.';
  if (st.status === 'preview') return 'V okně AI čeká jiný návrh. Nejdřív ho potvrďte, nebo zahoďte.';
  if (liveBatch(s)) return 'Projekt právě upravuje připojená AI. Počkejte, až skončí.';
  return null;
}

function end(s: Session, p: CeilingWords, reply: string, bad: boolean) {
  Object.assign(p, { running: false, reply, bad });
  s.changed();
}

/** Zapíše návrh a ukáže pohled na strop s řezem; vrátí chybu, nebo null. */
function apply(s: Session, p: CeilingWords, ai: AiSession): string | null {
  if (ai.writes.some((w) => w.params['ceilingId'] !== p.ceilingId))
    return 'AI chtěla měnit i jiný podhled, návrh se proto nepoužil. Zkuste to znovu.';
  if (liveBatch(s)) return 'Projekt mezitím upravuje připojená AI. Zkuste to znovu, až skončí.';
  if (userEditing(s)) return 'Nejdřív dokončete rozdělané úpravy (Hotovo, nebo Zrušit) a zkuste to znovu.';
  const open = isWordsOpen(s, p);
  let problem: string | null = null;
  oneStep(s, 'Podhled popsaný slovy', () => {
    const r = replayWrites(s.editor, ai.writes, 'Podhled popsaný slovy');
    if (!r.ok) problem = `Návrh nejde zapsat, projekt se mezitím změnil. ${r.error.message}`;
    else if (open) showTwoWindows(s);
  });
  if (problem) return problem;
  p.after = s.editor.model;
  keepWords(s, p, open);
  if (!open) s.toast('Návrh podhledu je hotový. Zpět ho vrátí.');
  return null;
}

/** Navrhnout: jedna věta, jeden návrh. */
export async function designCeiling(s: Session, p: CeilingWords, deps: { send?: AiSend } = {}) {
  const text = p.text.trim();
  if (!text || p.running) return;
  const st = aiState(s);
  const no = busy(s);
  if (no || (!st.key && !deps.send)) return end(s, p, no ?? '', !!no);
  if (blockedByLock(s)) return;
  const ai = new AiSession(s.editor.model, {
    ...{ registry: s.registry, toolset: CEILING_TOOLSET, sessionTools: [], variant: s.editor.variant },
  });
  const abort = new AbortController();
  // Stav okna AI drží stejný zámek jako rozhovor: souběžně nepíše okno ani připojená AI a jde to přerušit.
  Object.assign(st, { status: 'running', round: 0, startedAt: Date.now(), usage: emptyUsage(), abort });
  Object.assign(p, { running: true, reply: '', bad: false, after: null });
  s.changed();
  const tools = ai.tools();
  let said = '';
  let problem: string | null = null;
  try {
    const { stop } = await runLoop(
      [{ role: 'user', content: wordsTask(s, p.ceilingId, text) }],
      deps.send ?? createSend(st.key, modelById(st.settings.model)),
      new ToolRunner(ai, tools, null),
      {
        system: CEILING_APP_INSTRUCTIONS,
        tools: apiToolDefs(tools) as unknown as BetaTool[],
        ...{ maxRounds: st.settings.maxRounds, signal: abort.signal, usage: st.usage },
        onRound: (round) => {
          st.round = round;
          s.changed();
        },
        onEvent: (e) => {
          if (e.kind === 'text') said = e.text.trim();
        },
      },
    );
    if (stop !== 'done') said = STOPPED[stop];
    if (stop === 'aborted' || stop === 'refusal') problem = said;
  } catch (e) {
    problem = isAbort(e) ? STOPPED.aborted : describeApiError(e);
  }
  addUsage(st.total, {
    ...{ input_tokens: st.usage.input, output_tokens: st.usage.output },
    ...{ cache_read_input_tokens: st.usage.cacheRead, cache_creation_input_tokens: st.usage.cacheWrite },
  });
  Object.assign(st, { status: 'idle', abort: null });
  if (!problem && ai.writes.length) problem = apply(s, p, ai);
  end(s, p, problem ?? (/^hotovo[.!]?$/i.test(said) ? '' : said), !!problem);
}
