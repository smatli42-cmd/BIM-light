// Záznam kroků běžící stránky: zapisovač, minulý pád a co s ním jde dělat (zavřít, uložit). Jeden na stránku, sezení se
// pod ním střídají.
import type { LiveLog, StepLog } from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import { stepLogStore, type StepLogStore } from '../../platform/step-log-store.ts';
import { parseLog, sortRuns } from './crash.ts';
import type { StepRecorder } from './recorder.ts';

export const stepLog: { recorder: StepRecorder | null; crash: StepLog | null; store: StepLogStore } = {
  recorder: null,
  crash: null,
  store: stepLogStore(),
};

/** Najde minulý pád a smaže záznamy, které už nejsou potřeba. */
export async function findCrash(now: number, discarded: boolean) {
  const { store } = stepLog;
  const saved = store.all().map((x) => ({ run: x.run, log: parseLog(x.text) }));
  const alive = await store.alive();
  const logs = saved.flatMap((x) => (x.log?.run === x.run ? [x.log] : []));
  const { crash, drop } = sortRuns(logs, { alive, now, discarded });
  // Nečitelný záznam nikdo nepřečte; živá karta si ho hned zapíše znovu.
  const broken = saved.filter((x) => x.log?.run !== x.run).map((x) => x.run);
  for (const run of [...drop, ...broken]) store.remove(run);
  stepLog.crash = crash;
}

/** Hlášení o pádu uživatel zavřel; záznam zůstane pro AI do dalšího pádu. */
export function crashSeen() {
  const { crash, store } = stepLog;
  if (!crash) return;
  stepLog.crash = { ...crash, seen: true };
  store.write(crash.run, JSON.stringify(stepLog.crash));
}

export const liveLog = (): LiveLog => ({ crash: stepLog.crash, now: stepLog.recorder?.log() ?? null });

/** Uloží záznam pádu do souboru (stažení); vrátí jméno. */
export async function saveCrash(crash: StepLog): Promise<string> {
  const day = new Date(crash.beat).toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  const name = `zaznam-programu_${day}.json`;
  await browserPlatform.writeTextAtomic(name, JSON.stringify(crash, null, 2));
  return name;
}
