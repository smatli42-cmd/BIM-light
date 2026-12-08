// Nástroje mostu v otevřeném programu (navrh-most-nazivo část 4, M1): stejné AiSession a registr jako okno AI
// (K6), ale nad živým editorem aplikace – změny jsou hned na plátně (RC 1). Zápis mimo dávku = krok Zpět
// „AI: …“, dávka (ai.batch begin … commit) = jeden krok „AI: název“. Během dávky jsou ruční úpravy zamčené
// (RC 2); okno AI a most nepracují současně (RC 3); Přerušit a odpojení vrátí dávku (RC 6).
import { AiSession, LIVE_PAGE_TOOLS, type ToolReply } from '@bim-light/core';
import { setEditLock } from '../../session/edit-lock.ts';
import { historyChanged, undoFloor } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { aiState } from '../ai-state.ts';
import { liveAppState } from './live-state.ts';

/** Hláška zámku ručních úprav během dávky AI. */
export const LIVE_LOCK =
  'AI upravuje projekt (most k AI) – ruční úpravy počkají na konec úpravy. Přerušit v pruhu nahoře ji vrátí.';

const sessions = new WeakMap<Session, AiSession>();
/** Dávka vrácená tlačítkem Přerušit: AI se to dozví při dalším zápisu (jednou). */
const aborted = new WeakMap<Session, string>();

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

function aiOf(s: Session): AiSession {
  let ai = sessions.get(s);
  if (!ai) {
    ai = new AiSession(s.editor.model, { registry: s.registry, editor: s.editor, stepPrefix: 'AI: ' });
    sessions.set(s, ai);
  }
  return ai;
}

/** Název otevřené dávky mostu v sezení, nebo null. */
export const liveBatch = (s: Session): string | null => sessions.get(s)?.batchLabel ?? null;

/** Zavolá nástroj od mostu; výjimka programu jde AI zpět jako chyba, ne jako pád stránky. */
export function runLiveTool(s: Session, tool: string, args: Record<string, unknown>): ToolReply {
  if (!LIVE_PAGE_TOOLS.has(tool)) return fail('unknown-tool', `Nástroj ${tool} stránka nepřijímá`);
  if (tool === 'app.state') return { ok: true, data: liveAppState(s, liveBatch(s)) };
  const ai = aiOf(s);
  const reads = !!s.registry.getQuery(tool);
  const stopped = reads ? undefined : aborted.get(s);
  if (stopped !== undefined) {
    aborted.delete(s);
    return fail(
      'aborted',
      `Uživatel úpravu „${stopped}“ přerušil (Přerušit) – dávka je vrácená. Zeptej se ho, jak pokračovat.`,
    );
  }
  if (!reads && aiState(s).status !== 'idle')
    return fail(
      'busy',
      'Projekt upravuje AI v okně programu (náhled čeká na Potvrdit / Zahodit) – počkej, nebo ať ho uživatel vyřídí.',
    );
  const undo = tool === 'history.undo' ? undoRefused(s) : null;
  if (undo) return undo;
  const before = s.editor.model;
  let r: ToolReply;
  try {
    r = ai.call(tool, args);
  } catch (e) {
    r = fail('exception', e instanceof Error ? e.message : String(e));
  }
  setEditLock(s, ai.batchOpen ? LIVE_LOCK : null);
  // Model se změnil mimo nástroj: rozdělaná operace končí, výběr se pročistí, plátno se překreslí.
  if (s.editor.model !== before) historyChanged(s);
  return r;
}

/** AI v programu vrací Zpět jen své kroky „AI: …“ a ne přes hranici (úpravy skupiny, dialog – history.ts). */
function undoRefused(s: Session): ToolReply | null {
  const last = s.editor.history.at(-1) ?? '';
  if (!s.editor.canUndoFrom(undoFloor(s)))
    return fail('invalid', 'Není co vracet (nebo je otevřený dialog / úpravy skupiny)');
  if (!last.startsWith('AI: '))
    return fail('invalid', `Poslední krok „${last}“ udělal uživatel – AI vrací jen své kroky „AI: …“.`);
  return null;
}

/**
 * Přerušit (pruh, `byUser`) nebo odpojení mostu: dávka se vrátí celá, zámek zmizí; vrátí název vrácené dávky.
 * Po Přerušit dostane AI při dalším zápisu chybu `aborted` (jinak by commit hlásil jen „žádná dávka“).
 */
export function abortLive(s: Session, byUser = false): string | null {
  const ai = sessions.get(s);
  const before = s.editor.model;
  const label = ai?.abortBatch() ?? null;
  if (label !== null && byUser) aborted.set(s, label);
  setEditLock(s, null);
  if (s.editor.model !== before) historyChanged(s);
  return label;
}
