// Záznam kroků pro AI (nástroj app.log): minulý pád a tento běh, krok i česky. app.state na pád jen upozorní.
import type { LogStep, StepLog, ToolReply } from '@bim-light/core';
import { stepText } from '../../session/step-log/crash.ts';
import { liveLog } from '../../session/step-log/state.ts';
import type { Session } from '../../session/session.ts';

const SHOWN = 10;
const iso = (ms: number) => new Date(ms).toISOString();
const textOf = (s: Session, x: LogStep) => stepText(x, s.registry.get(x.name)?.label);

function shown(s: Session, log: StepLog | null, count: number) {
  if (!log) return null;
  const steps = log.steps.slice(-count).map((x) => ({ ...x, at: iso(x.at), text: textOf(s, x) }));
  const events = log.events.map((e) => ({ ...e, at: iso(e.at) }));
  return {
    ...log,
    started: iso(log.started),
    beat: iso(log.beat),
    stepCount: log.steps.length,
    steps,
    events,
  };
}

export function liveLogReply(s: Session, args: Record<string, unknown>): ToolReply {
  const count = typeof args['steps'] === 'number' ? Math.max(1, args['steps']) : SHOWN;
  const { crash, now } = liveLog();
  return { ok: true, data: { crash: shown(s, crash, count), now: shown(s, now, count) } };
}

/** Upozornění do app.state, dokud hlášení uživatel nezavřel. */
export function lastCrash(s: Session) {
  const { crash } = liveLog();
  if (!crash || crash.seen) return {};
  const step = crash.steps.at(-1);
  return { lastCrash: { at: iso(crash.beat), step: step ? textOf(s, step) : 'žádný' } };
}
