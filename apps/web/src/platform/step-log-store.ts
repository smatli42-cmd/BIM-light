// Úložiště záznamu kroků (docs/STAV-odolnost.md): jeden klíč na běh stránky. Zápis běží i v bezpečném režimu (druhý pád
// po sobě je právě to, co se hledá). Plné nebo zakázané úložiště se ohlásí jen návratovou hodnotou.
import { holdRun, liveRuns } from './project-locks.ts';
import { browserStore, STORAGE_PREFIX, type KeyValueStore } from './stored.ts';

const KEY = `${STORAGE_PREFIX}zaznam.`;

export interface StepLogStore {
  write(run: string, text: string): boolean;
  /** Všechny uložené běhy: označení a text. */
  all(): readonly { run: string; text: string | null }[];
  remove(run: string): void;
  /** Zabere zámek běhu, aby ho jiná karta nepovažovala za spadlý. */
  hold(run: string): Promise<void>;
  /** Běhy otevřených karet; null = prohlížeč to neumí říct. */
  alive(): Promise<ReadonlySet<string> | null>;
}

export function stepLogStore(store: KeyValueStore | undefined = browserStore()): StepLogStore {
  return {
    write(run, text) {
      try {
        store?.setItem(KEY + run, text);
        return true;
      } catch {
        // Starý text by lhal (chybělo by v něm i řádné zavření): raději žádný záznam než falešný pád.
        this.remove(run);
        return false;
      }
    },
    all() {
      try {
        const keys = Array.from({ length: store?.length ?? 0 }, (_, i) => store?.key(i));
        return keys.flatMap((k) =>
          k?.startsWith(KEY) ? [{ run: k.slice(KEY.length), text: store?.getItem(k) ?? null }] : [],
        );
      } catch {
        return [];
      }
    },
    remove(run) {
      try {
        store?.removeItem(KEY + run);
      } catch {
        // Zakázané úložiště: není co mazat.
      }
    },
    hold: holdRun,
    alive: liveRuns,
  };
}
