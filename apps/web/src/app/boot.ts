// Start sezení: ukázka z adresy (ne v bezpečném režimu) nebo otevřený projekt, vzhled, zachycení chyb a
// průběžné ukládání. Otevření projektu (Nový, Otevřít, Poslední, obnova) založí nové sezení – historie Zpět
// začíná čistě a žádný stav nástrojů nezůstane z předchozího projektu (sekce 17).
import type { Model } from '@bim-light/core';
import { aiState } from '../ai/ai-state.ts';
import { Controller } from '../interaction/controller.ts';
import { isStoredSafeMode } from '../platform/stored.ts';
import { watchSolidKernel } from '../platform/solid-kernel.ts';
import { onPartOffline, reportPart } from '../platform/program-part.ts';
import { runEffectsWhenHidden } from '../platform/hidden-tab.ts';
import { watchView3dDrawings } from '../platform/view3d-drawer.ts';
import { holdOnly } from '../platform/project-locks.ts';
import { browserArchive } from '../platform/project-platform.ts';
import { initProject, refreshShapes, watchAutosave, type ProjectInit } from '../session/project.ts';
import { setCurrentSession } from '../session/current.ts';
import { watchGroups } from '../session/group-watch.ts';
import { Session } from '../session/session.ts';
import { recordWork, startStepLog } from '../session/step-log/install.ts';
import { installGlobalErrors } from '../ui/guard/global-errors.ts';
import { applyPanelSizes, applyWindowSplit } from '../ui/panel-sizes.ts';
import { openBeside, sampleFromUrl, SAMPLE_PARAM } from '../ui/samples/open.ts';
import { applyTheme } from '../ui/theme.ts';
import { installTestHook } from './test-hook.ts';
import { setLiveSession, watchLive } from '../ai/live/live-link.ts';

type Fit = 'house' | 'drawing' | null;

export interface Boot {
  readonly id: number;
  readonly session: Session;
  readonly controller: Controller;
  /** Přiblížit po startu na dům (ukázka), nebo i s řetězci kót kolem něj (otevřený projekt). */
  readonly fit: Fit;
  readonly skipped: string[];
}

let seq = 0;
let current: Session | null = null;
let first: Session | null = null;

/** Sezení ze startu stránky: nezměněné ho nové načtení postaví samo. */
export const isFirstSession = (s: Session) => s === first;

/** Sezení, které je teď otevřené (jiný projekt ho mezitím mohl nahradit). */
export const isCurrentSession = (s: Session) => s === current;

/** Odečítání těles se načte, až ho šablona potřebuje; pak se tvary přepočítají v otevřeném projektu. */
function prepareSolidKernel() {
  watchSolidKernel(
    () => current && refreshShapes(current),
    (missing) =>
      missing
        ? void reportPart('odečítání těles')
        : current?.toast('Odečítání těles se nepodařilo načíst – předměty jsou zatím bez otvorů.', 'bad'),
  );
}

function boot(model: Model | undefined, init: ProjectInit, fit: Fit, skipped: string[] = []): Boot {
  return recordWork('project.boot', () => bootSession(model, init, fit, skipped));
}

function bootSession(model: Model | undefined, init: ProjectInit, fit: Fit, skipped: string[]): Boot {
  // AI, která ještě píše do předchozího projektu, končí s ním: návrh by se jinak uložil přes jeho novější stav.
  if (current) aiState(current).abort?.abort();
  const s = new Session(model);
  current = s;
  setCurrentSession(s);
  first ??= s;
  applyTheme(s.theme);
  applyPanelSizes();
  applyWindowSplit();
  installTestHook(s);
  installGlobalErrors(s);
  watchGroups(s);
  holdOnly(initProject(s, init).key);
  watchAutosave(s, browserArchive);
  setLiveSession(s);
  return { id: ++seq, session: s, controller: new Controller(s), fit, skipped };
}

/** První start: ukázka z adresy, v bezpečném režimu prázdný projekt (základ 35b). */
export function startApp(): Boot {
  runEffectsWhenHidden();
  void startStepLog(() => current?.changed());
  return recordWork('app.start', openFirst);
}

function openFirst(): Boot {
  onPartOffline((text) => current?.toast(text, 'bad'));
  prepareSolidKernel();
  watchView3dDrawings(() => current?.changed());
  const safe = isStoredSafeMode();
  const opened = safe ? {} : sampleFromUrl(window.location.search);
  const key = new URLSearchParams(window.location.search).get(SAMPLE_PARAM);
  watchLive();
  const b = boot(
    opened.model,
    opened.model && opened.key ? { sample: opened.key } : {},
    opened.model ? 'house' : null,
  );
  if (opened.model && opened.key) openBeside(b.session, opened.key);
  if (opened.problem) b.session.toast(opened.problem, 'bad');
  return safe && key ? { ...b, skipped: [`ukázka „${key}“`] } : b;
}

let swap: ((b: Boot) => void) | null = null;

/** App zaregistruje výměnu sezení. */
export function onSwap(fn: (b: Boot) => void) {
  swap = fn;
}

/** Otevře model jako nové sezení; ukázka zmizí z adresy, aby ji obnovení stránky znovu nepostavilo. */
export function openSession(model: Model, init: ProjectInit): Session {
  if (!init.sample) {
    const url = new URL(window.location.href);
    url.searchParams.delete(SAMPLE_PARAM);
    window.history.replaceState(null, '', url.toString());
  }
  const b = boot(model, init, init.sample ? 'house' : 'drawing');
  swap?.(b);
  return b.session;
}
