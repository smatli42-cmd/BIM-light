// Záznam posledních kroků programu (pád 2. 1. 2027, docs/STAV-odolnost.md): co program dělal, než skončil. Zůstává
// v prohlížeči a AI ho přečte nástrojem app.log. Jen druhy příkazů, čísla a časy – nic z projektu.
import type { ToolDescription } from '../commands/registry.ts';

/** Kdo krok spustil: člověk v rozhraní, nebo AI (most i okno AI). */
export type StepFrom = 'uživatel' | 'AI';
/** běží = nedoběhl výpočet; kreslí = výpočet hotový, obraz ještě ne; chybí = krok skončil. */
export type StepState = 'běží' | 'kreslí';

export interface LogStep {
  /** Jméno příkazu, dotazu nebo nástroje z registru (sectionDim.create). */
  readonly name: string;
  /** Náhled při tažení myší; `count` = kolikrát po sobě. */
  readonly preview?: boolean;
  readonly count?: number;
  readonly from: StepFrom;
  /** Začátek (ms od 1970). */
  readonly at: number;
  readonly state?: StepState;
  /** Trvání výpočtu a následného kreslení (ms). */
  readonly ms?: number;
  readonly drawMs?: number;
  /** Příkaz odmítnutý nebo skončil výjimkou. */
  readonly failed?: boolean;
  /** Paměť stránky (MB), kde ji prohlížeč dá. */
  readonly mem?: number;
  /** Druh pohledu a měřítko („řez 1:50“), bez názvu. */
  readonly view?: string;
  /** Počet záznamů v modelu. */
  readonly items?: number;
}

export type LogEvent =
  /** Stránka neodpovídala `ms` v kuse. */
  | { readonly kind: 'zablokování'; readonly at: number; readonly ms: number }
  /** Chyba programu: druh a místa v kódu, bez textu zprávy (mohl by nést názvy z projektu). */
  | { readonly kind: 'chyba'; readonly at: number; readonly type: string; readonly where: readonly string[] };

export interface StepLog {
  readonly v: 1;
  /** Náhodné označení běhu stránky. */
  readonly run: string;
  /** Sestavení programu. */
  readonly build: string;
  readonly started: number;
  /** Kdy stránka naposled prokazatelně běžela a kolik měla paměti. */
  readonly beat: number;
  readonly mem?: number;
  readonly hidden?: boolean;
  /** Stránka se zavřela řádně. */
  readonly closed?: boolean;
  /** Hlášení po pádu už uživatel zavřel. */
  readonly seen?: boolean;
  readonly steps: readonly LogStep[];
  readonly events: readonly LogEvent[];
}

/** Odpověď `app.log`. */
export interface LiveLog {
  /** Poslední běh, který neskončil řádně; null = žádný. */
  readonly crash: StepLog | null;
  readonly now: StepLog | null;
}

export const LOG_STEPS = 50;

export const LIVE_LOG_TOOL: ToolDescription = {
  name: 'app.log',
  description:
    'Záznam posledních kroků programu pro hledání pádu a zablokování: crash = běh stránky, který minule skončil ' +
    'nečekaně (null = žádný), now = tento běh. Krok: příkaz, kdo ho spustil, začátek, ms, drawMs (kreslení po něm), ' +
    'paměť v MB, pohled, počet záznamů modelu; state běží / kreslí u posledního kroku = tam program skončil. events = ' +
    'chyby programu a zablokování nad 5 s. Bez údajů z projektu. Použij po odpojení stránky, když app_state vrátí ' +
    'lastCrash, nebo když se uživatel ptá, proč program spadl.',
  inputSchema: {
    type: 'object',
    properties: {
      steps: { type: 'integer', minimum: 1, maximum: LOG_STEPS, description: 'kolik posledních kroků (10)' },
    },
    additionalProperties: false,
  },
  readOnly: true,
  examples: [{}, { steps: 50 }],
};
