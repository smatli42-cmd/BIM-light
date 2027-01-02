// Nástroje mostu v otevřeném programu (navrh-most-nazivo část 4, M1): stejné AiSession a registr jako okno AI
// (K6), ale nad živým editorem aplikace – změny jsou hned na plátně (RC 1). Zápis mimo dávku = krok Zpět
// „AI: …“, dávka (ai.batch begin … commit) = jeden krok „AI: název“. Během dávky jsou ruční úpravy zamčené
// (RC 2); okno AI a most nepracují současně (RC 3); Přerušit a odpojení vrátí dávku (RC 6).
import {
  AiSession,
  callReadsOnly,
  isPdfExport,
  LIVE_PAGE_TOOLS,
  STAIR_TOOLSET,
  STANDARDS_CORE_TOOLS,
  type ToolReply,
} from '@bim-light/core';
import { setEditLock } from '../../session/edit-lock.ts';
import { historyChanged, undoFloor } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { ownModel } from '../../session/project.ts';
import { userEditing } from '../../session/user-editing.ts';
import { cancelRunningDrag } from '../../interaction/plane-drag.ts';
import { recordLive } from '../../session/step-log/install.ts';
import { aiState } from '../ai-state.ts';
import { liveLogReply } from './live-log.ts';
import { liveCapture } from './live-capture.ts';
import { liveAppState } from './live-state.ts';
import { liveSelection, liveView } from './live-view.ts';
import { liveEditor } from './live-editor.ts';
import { liveOsnap } from './live-osnap.ts';
import { livePdf } from './live-pdf.ts';

/** Hláška zámku ručních úprav během dávky AI. */
export const LIVE_LOCK =
  'AI upravuje projekt (most k AI) – ruční úpravy počkají na konec úpravy. Přerušit v pruhu nahoře ji vrátí.';

const sessions = new WeakMap<Session, AiSession>();
/** Dávka vrácená tlačítkem Přerušit: AI se to dozví při dalším zápisu (jednou). */
const aborted = new WeakMap<Session, string>();

/** Sezení, ve kterých AI přes most už něco volala. */
const seen = new WeakSet<Session>();
/** Sezení, které uživatel otevřel, když AI pracovala v jiném: zápis čeká, až si AI přečte, kde je (RD-68). */
const switched = new WeakMap<Session, string>();
/** Dotazy, ze kterých AI pozná otevřený projekt. */
const WHERE = new Set(['app.state', 'project.summary']);

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

function aiOf(s: Session): AiSession {
  let ai = sessions.get(s);
  if (!ai) {
    ai = new AiSession(s.editor.model, {
      registry: s.registry,
      editor: s.editor,
      stepPrefix: 'AI: ',
      // Převzetí nastavení volá most svými nástroji (zdroj čte z disku); v seznamu pro AI v programu nejsou.
      toolset: [...STAIR_TOOLSET, ...STANDARDS_CORE_TOOLS],
    });
    sessions.set(s, ai);
  }
  return ai;
}

/** Název otevřené dávky mostu v sezení, nebo null. */
export const liveBatch = (s: Session): string | null => sessions.get(s)?.batchLabel ?? null;

/** Nástroje rozhraní (M2): snímek, pohled, výběr – mění jen to, co program ukazuje (i během dávky). */
const UI_TOOLS: Record<string, (s: Session, a: Record<string, unknown>) => ToolReply | Promise<ToolReply>> = {
  'app.state': (s) => ({ ok: true, data: liveAppState(s, liveBatch(s)) }),
  'app.log': liveLogReply,
  'app.capture': liveCapture,
  'app.view': liveView,
  'app.selection': liveSelection,
  'app.editor': liveEditor,
  'app.osnap': liveOsnap,
};

/** Výjimka (i asynchronní) jde AI zpět jako chyba. */
async function guarded(run: () => ToolReply | Promise<ToolReply>): Promise<ToolReply> {
  try {
    return await run();
  } catch (e) {
    return fail('exception', e instanceof Error ? e.message : String(e));
  }
}

/** Volání od mostu (live-link): nástroje rozhraní čekají na vykreslení, nástroje sady běží hned. */
export function runLiveCall(
  s: Session,
  tool: string,
  args: Record<string, unknown>,
): ToolReply | Promise<ToolReply> {
  return recordLive(s, LIVE_PAGE_TOOLS.has(tool) ? tool : 'app.neznámý', args, () => liveCall(s, tool, args));
}

function liveCall(s: Session, tool: string, args: Record<string, unknown>): ToolReply | Promise<ToolReply> {
  if (LIVE_PAGE_TOOLS.has(tool) && tool !== 'app.state' && UI_TOOLS[tool])
    return guarded(() => (UI_TOOLS[tool] as (typeof UI_TOOLS)[string])(s, args));
  const r = runLiveTool(s, tool, args);
  return isPdfExport(tool, args) ? guarded(() => livePdf(s, tool, args, r)) : r;
}

/** Zavolá nástroj sady od mostu; výjimka programu jde AI zpět jako chyba, ne jako pád stránky. */
export function runLiveTool(s: Session, tool: string, args: Record<string, unknown>): ToolReply {
  if (!LIVE_PAGE_TOOLS.has(tool)) return fail('unknown-tool', `Nástroj ${tool} stránka nepřijímá`);
  seen.add(s);
  if (WHERE.has(tool)) switched.delete(s);
  if (tool === 'app.state') return { ok: true, data: liveAppState(s, liveBatch(s)) };
  if (UI_TOOLS[tool]) return fail('async-tool', `Nástroj ${tool} jde jen přes runLiveCall`);
  const ai = aiOf(s);
  // command.run s dotazem a command.find jen čtou (jméno z registru kontroluje sezení AI, jiné odmítne).
  const reads = callReadsOnly(s.registry, tool, args);
  const moved = reads ? undefined : switched.get(s);
  if (moved !== undefined) return fail('project-changed', moved);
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
  if (!reads && !ownModel(s))
    return fail(
      'busy',
      'V programu běží cvičná lekce se cvičným projektem – nic se nezapsalo. Počkej, až ji uživatel ukončí.',
    );
  const editing = reads ? null : userEditing(s);
  if (editing)
    return fail(
      'busy',
      `${editing} – nic se nezapsalo, Zrušit by tvou změnu zahodilo s jeho úpravou. Počkej, až skončí (Hotovo / Zrušit).`,
    );
  const undo = tool === 'history.undo' ? undoRefused(s) : null;
  if (undo) return undo;
  if (!reads) cancelRunningDrag();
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
  if (ai?.batchOpen) cancelRunningDrag();
  const before = s.editor.model;
  const label = ai?.abortBatch() ?? null;
  if (label !== null && byUser) aborted.set(s, label);
  setEditLock(s, null);
  if (s.editor.model !== before) historyChanged(s);
  return label;
}

/** Uživatel otevřel jiný projekt: dávka v původním se vrátí a AI se to dozví dřív, než zapíše do nového. */
export function moveLive(from: Session, to: Session) {
  const label = abortLive(from);
  if (!seen.has(from)) return;
  switched.set(
    to,
    `Uživatel mezitím otevřel jiný projekt „${to.model.project.name}“ (předtím „${from.model.project.name}“) – ` +
      'nic se nezapsalo. ' +
      (label === null ? '' : `Rozpracovaná dávka „${label}“ se v původním projektu vrátila. `) +
      'Přečti si app_state nebo project_summary a zeptej se uživatele, jak pokračovat.',
  );
}

/** Projekt načetla sama AI (project_save mostu) – ví, kde je. */
export const knownLive = (s: Session) => void switched.delete(s);
