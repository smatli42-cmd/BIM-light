// Skončil minulý běh stránky nečekaně? Řádné zavření a obnovení stránku označí samy, živou kartu prozradí její zámek.
// Zbývají běhy, které zmizely beze slova: pád, násilné ukončení – nebo vypnutý počítač a karta, kterou prohlížeč
// uspal. Ty poslední se poznají podle toho, že se v nich už delší dobu nic nedělo.
import { LOG_STEPS, type LogStep, type StepLog } from '@bim-light/core';
import { finiteNumber, plainObject } from '../../platform/stored.ts';

/** Skrytá karta bez práce takhle dlouho (ms) = uspaná nebo vypnutá, ne spadlá. */
export const HIDDEN_IDLE_MS = 60_000;
/** Totéž u karty na obrazovce (přes noc vypnutý počítač). */
export const IDLE_MS = 10 * 60_000;
/** Bez zámků prohlížeče: karta, která se ozvala před chvílí, běží. */
export const ALIVE_MS = 90_000;
/** Starší pád už nikoho nezajímá. */
export const FORGET_MS = 14 * 24 * 3600_000;

/** Uložený záznam s kontrolou tvaru; cokoli jiného = null. */
export function parseLog(text: string | null): StepLog | null {
  try {
    const o = plainObject(JSON.parse(text ?? 'null'));
    if (!o || o['v'] !== 1 || typeof o['run'] !== 'string' || typeof o['build'] !== 'string') return null;
    if (finiteNumber(o['beat']) === undefined || finiteNumber(o['started']) === undefined) return null;
    const { steps, events } = o;
    if (!Array.isArray(steps) || !Array.isArray(events) || steps.length > LOG_STEPS) return null;
    const whole = steps.every((x) => {
      const s = plainObject(x);
      return !!s && typeof s['name'] === 'string' && finiteNumber(s['at']) !== undefined;
    });
    return whole && events.every(plainObject) ? (o as unknown as StepLog) : null;
  } catch {
    return null;
  }
}

/** Kdy se naposled něco dělo (začátek, konec nebo kreslení posledního kroku). */
function lastWork(log: StepLog): number {
  const s = log.steps.at(-1);
  return s ? s.at + (s.ms ?? 0) + (s.drawMs ?? 0) : log.started;
}

/** Neskončil řádně? Jen pro běh, který už neběží. `discarded` = prohlížeč kartu uvolnil z paměti. */
export function crashed(log: StepLog, discarded = false): boolean {
  if (log.closed) return false;
  const idle = log.beat - lastWork(log);
  if (log.steps.at(-1)?.state === 'běží') return true;
  if (log.hidden) return !discarded && idle < HIDDEN_IDLE_MS;
  return idle < IDLE_MS;
}

export interface Runs {
  /** Nejnovější běh, který skončil nečekaně. */
  readonly crash: StepLog | null;
  /** Běhy, které se mají z úložiště smazat. */
  readonly drop: readonly string[];
}

/** Roztřídí běhy z úložiště; `alive` = běhy otevřených karet, null = prohlížeč to neřekne. */
export function sortRuns(
  logs: readonly StepLog[],
  o: { alive: ReadonlySet<string> | null; now: number; discarded?: boolean },
): Runs {
  // Zámek zavřené karty uvolní prohlížeč někdy až za chvíli; karta vrácená z mezipaměti si záznam zapíše znovu.
  const gone = (l: StepLog) => (o.alive ? !o.alive.has(l.run) : o.now - l.beat > ALIVE_MS);
  const dead = logs.filter((l) => l.closed || gone(l));
  const bad = dead
    .filter((l) => o.now - l.beat < FORGET_MS && crashed(l, o.discarded))
    .sort((a, b) => b.beat - a.beat);
  const crash = bad[0] ?? null;
  return { crash, drop: dead.filter((l) => l !== crash).map((l) => l.run) };
}

const secs = (ms: number) =>
  ms < 1000 ? `${ms} ms` : `${(ms / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} s`;

function state(s: LogStep): string {
  if (s.state === 'běží') return 'nedoběhl';
  const took = s.ms === undefined ? '' : `trval ${secs(s.ms)}`;
  return s.state === 'kreslí' ? `${took}, nedokreslil se` : took;
}

/** Kroky programu, které nejsou příkaz z registru. */
const PROGRAM_STEPS: Readonly<Record<string, string>> = {
  'app.start': 'Spuštění programu',
  'project.boot': 'Otevření projektu',
  'history.undo': 'Zpět',
  'history.redo': 'Znovu',
};

/** Krok česky: „AI: Kóta v řezu (sectionDim.create), řez 1:50, nedoběhl“. `label` = český název z registru. */
export function stepText(s: LogStep, label?: string): string {
  const known = label ?? PROGRAM_STEPS[s.name];
  const name = known && known !== s.name ? `${known} (${s.name})` : s.name;
  const what = s.preview ? `tažení myší – ${name}` : name;
  return [`${s.from === 'AI' ? 'AI' : 'ty'}: ${what}`, s.view, state(s)].filter(Boolean).join(', ');
}
