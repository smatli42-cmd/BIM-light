// Spuštění záznamu kroků ve stránce (docs/STAV-odolnost.md): kdo krok spustil, kde, a co se hlídá mimo příkazy –
// zavření stránky, chyby a dlouhé zablokování.
import { createGlobalId, quietly, type EditorWatch, type Model } from '@bim-light/core';
import { aiState } from '../../ai/ai-state.ts';
import { BUILD } from '../../platform/channel.ts';
import { onBoundaryError } from '../../ui/guard/Guard.tsx';
import { is3DFocused, view3d } from '../../view3d/state.ts';
import { windowSection } from '../section-windows.ts';
import type { Session } from '../session.ts';
import { errorEvent } from './errors.ts';
import { SLOW_QUERY_MS, StepRecorder, type StepPlace } from './recorder.ts';
import { findCrash, stepLog } from './state.ts';
import { setStepWatcher } from './types.ts';

/** Zablokování stránky, které se zapíše (ms). */
export const BLOCK_MS = 5000;
const BEAT_MS = 30_000;

interface ChromeMemory {
  readonly memory?: { readonly usedJSHeapSize: number };
}

const memory = () => {
  const bytes = (performance as ChromeMemory).memory?.usedJSHeapSize;
  return bytes === undefined ? undefined : Math.round(bytes / 1e6);
};

/** Počet záznamů části modelu; části jsou neměnné, po kroku se počítá jen ta změněná. */
const sizes = new WeakMap<object, number>();
function itemCount(m: Model): number {
  let n = 0;
  for (const part of Object.values(m) as unknown[]) {
    if (!part || typeof part !== 'object') continue;
    let size = sizes.get(part);
    if (size === undefined) sizes.set(part, (size = Object.keys(part).length));
    n += size;
  }
  return n;
}

const KINDS = { section: 'řez', elevation: 'pohled' } as const;

function place(s: Session): StepPlace {
  const items = itemCount(s.model);
  const v3 = view3d(s);
  if (is3DFocused(s) || (v3.open && v3.solo)) return { view: '3D', items };
  const section = windowSection(s, s.active);
  // Pohled mohl právě zmizet (Zpět nového pohledu).
  const v = section ?? s.model.views[s.viewId];
  return { ...(v && { view: `${section ? KINDS[section.kind] : 'půdorys'} 1:${v.scale}` }), items };
}

/** Uvnitř kroku AI: příkazy, které z něj volá sezení AI, nejsou další kroky. */
let inside = 0;

const afterDraw = (fn: () => void) => requestAnimationFrame(() => setTimeout(fn));

/** Konec kroku; kreslení se měří jen na viditelné stránce (skrytá snímky nedostává). */
function finish(end: (ok: boolean, drawing?: boolean) => () => void, ok: boolean) {
  const visible = typeof document !== 'undefined' && document.visibilityState === 'visible';
  const drawn = end(ok, visible);
  if (visible) afterDraw(drawn);
}

const watchSession =
  (s: Session): EditorWatch =>
  (kind, name) => {
    const r = stepLog.recorder;
    if (!r || inside) return undefined;
    const from = aiState(s).status === 'idle' ? 'uživatel' : 'AI';
    if (kind === 'query') {
      const t = performance.now();
      return () => {
        const ms = performance.now() - t;
        if (ms >= SLOW_QUERY_MS) r.done({ name, from, ...place(s) }, ms);
      };
    }
    if (kind === 'preview') return r.preview({ name, from, ...place(s) });
    const end = r.start({ name: kind === 'history' ? `history.${name}` : name, from, ...place(s) });
    return (ok) => finish(end, ok);
  };

/** Jméno volání AI: u command.run i spouštěný příkaz, ale jen z registru (jiný text by mohl nést cokoli). */
function toolName(s: Session, tool: string, args: Record<string, unknown>): string {
  const inner = args['name'];
  if (tool !== 'command.run' || typeof inner !== 'string') return tool;
  const known = s.registry.get(inner) ?? s.registry.getQuery(inner);
  return known ? inner : tool;
}

/** Volání od mostu jako jeden krok; asynchronní (snímek, pohled) končí, až je hotové. */
export function recordLive<T extends { readonly ok: boolean }>(
  s: Session,
  tool: string,
  args: Record<string, unknown>,
  run: () => T | Promise<T>,
): T | Promise<T> {
  const r = stepLog.recorder;
  if (!r || tool === 'app.log') return run();
  const end = quietly(() => r.start({ name: toolName(s, tool, args), from: 'AI', ...place(s) }));
  const done = (ok: boolean) => quietly(() => end && finish(end, ok));
  let out: T | Promise<T> | undefined;
  inside++;
  try {
    out = run();
  } finally {
    inside--;
    if (!out) done(false);
  }
  if (!(out instanceof Promise)) {
    done(out.ok);
    return out;
  }
  const failed = (e: unknown) => {
    done(false);
    throw e;
  };
  return out.then((x) => {
    done(x.ok);
    return x;
  }, failed);
}

/** Práce programu, která není příkaz (spuštění, otevření projektu): vnořené kroky se nepíšou zvlášť. */
export function recordWork<T>(name: 'app.start' | 'project.boot', run: () => T): T {
  const r = inside ? null : stepLog.recorder;
  const end = r && quietly(() => r.start({ name, from: 'uživatel' }));
  let ok = false;
  inside++;
  try {
    const out = run();
    ok = true;
    return out;
  } finally {
    inside--;
    if (end) quietly(() => finish(end, ok));
  }
}

function watchBlocks(r: StepRecorder) {
  if (typeof PerformanceObserver === 'undefined') return;
  if (!PerformanceObserver.supportedEntryTypes?.includes('longtask')) return;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      if (e.duration >= BLOCK_MS)
        r.event({
          kind: 'zablokování',
          at: Math.round(performance.timeOrigin + e.startTime),
          ms: Math.round(e.duration),
        });
  }).observe({ entryTypes: ['longtask'] });
}

function watchPage(r: StepRecorder) {
  const error = (e: unknown) => {
    const event = errorEvent(e, Date.now());
    if (event) r.event(event);
  };
  window.addEventListener('error', (e) => error(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => error(e.reason));
  onBoundaryError(error);
  window.addEventListener('pagehide', () => r.setClosed(true));
  window.addEventListener('pageshow', (e) => e.persisted && r.setClosed(false));
  document.addEventListener('visibilitychange', () => r.setHidden(document.visibilityState === 'hidden'));
  setInterval(() => r.beat(), BEAT_MS);
  watchBlocks(r);
}

/** Začne zapisovat a zjistí, jestli minule stránka neskončila nečekaně; `found` = je známo. */
export async function startStepLog(found: () => void) {
  if (stepLog.recorder) return;
  const run = createGlobalId();
  const { store } = stepLog;
  const r = new StepRecorder({
    ...{ run, build: BUILD, now: Date.now, clock: () => performance.now(), memory },
    save: (text) => void store.write(run, text),
  });
  stepLog.recorder = r;
  setStepWatcher(watchSession);
  watchPage(r);
  // O zámek se požádá dřív, než se cokoli zapíše; zápis ale na něj nečeká, aby zůstal i pád při spuštění.
  const held = store.hold(run);
  r.setHidden(document.visibilityState === 'hidden');
  r.open();
  await held;
  await findCrash(Date.now(), (document as { wasDiscarded?: boolean }).wasDiscarded === true);
  found();
}
