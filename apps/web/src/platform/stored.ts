// Bezpečné čtení a zápis uloženého nastavení rozhraní (základ 35a). Jediné místo, které sahá na localStorage.
// Hodnota se ukládá jako obálka { v: verze, data }; při čtení se ověří verze a tvar. Cokoli divného se
// zahodí (zaloguje) a vrátí se výchozí hodnota – start aplikace kvůli uloženým datům nikdy nespadne.
import { channelStore } from './channel.ts';

/** Část rozhraní Storage, kterou potřebujeme (v testech stačí obyčejná mapa). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

export interface StoredSpec<T> {
  /** Klíč v úložišti; nastavení rozhraní začíná `bim-light.` (ne `bim-light.project`). */
  readonly key: string;
  /** Současná verze tvaru dat. */
  readonly version: number;
  readonly fallback: () => T;
  /** Kontrola tvaru: vrátí platnou hodnotu (případně opravenou), nebo undefined = zahodit. */
  readonly parse: (data: unknown) => T | undefined;
  /** Migrace ze starší verze: z verze n na n+1. Verze 0 = stará hodnota bez obálky. */
  readonly migrate?: Readonly<Record<number, (data: unknown) => unknown>>;
}

export const STORAGE_PREFIX = 'bim-light.';
/** Projekty (až přijdou do úložiště prohlížeče) mají vlastní prefix a Obnovit rozhraní je nesmaže. */
export const PROJECT_PREFIX = 'bim-light.project';

let safeMode = false;

/** Bezpečný režim: nastavení rozhraní se nečte ani nepřepisuje (výchozí hodnoty). */
export function setStoredSafeMode(on: boolean) {
  safeMode = on;
}

export function isStoredSafeMode(): boolean {
  return safeMode;
}

/** localStorage (pracovní verze má vlastní klíče, channel.ts), nebo undefined, když není (soukromé okno, Node, zakázané úložiště). */
export function browserStore(): KeyValueStore | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : channelStore(localStorage);
  } catch {
    return undefined;
  }
}

function warn(key: string, why: string) {
  console.warn(`[uložené nastavení] ${key}: ${why} – použije se výchozí hodnota`);
}

function discard(store: KeyValueStore, key: string, why: string) {
  warn(key, why);
  try {
    store.removeItem(key);
  } catch {
    // I smazání může selhat; výchozí hodnota se použije tak jako tak.
  }
}

/** Obálka { v, data }; hodnota bez obálky = verze 0 (starší zápis před základem 35). */
function unwrap(raw: unknown): { v: number; data: unknown } {
  if (raw && typeof raw === 'object' && 'v' in raw && 'data' in raw && Number.isInteger(raw.v))
    return { v: raw.v as number, data: raw.data };
  return { v: 0, data: raw };
}

function migrateUp<T>(spec: StoredSpec<T>, v: number, data: unknown): unknown {
  let d = data;
  for (let n = v; n < spec.version; n++) {
    const step = spec.migrate?.[n];
    if (!step) throw new Error(`chybí migrace z verze ${n}`);
    d = step(d);
  }
  return d;
}

/** Přečte hodnotu; při jakékoli chybě (nesmysl, neznámá verze, špatný tvar) vrátí výchozí. */
export function readStored<T>(spec: StoredSpec<T>, store = browserStore()): T {
  if (safeMode || !store) return spec.fallback();
  try {
    const text = store.getItem(spec.key);
    if (text === null) return spec.fallback();
    const { v, data } = unwrap(JSON.parse(text));
    if (v > spec.version) return (discard(store, spec.key, `novější verze ${v}`), spec.fallback());
    const value = spec.parse(v < spec.version ? migrateUp(spec, v, data) : data);
    if (value === undefined) return (discard(store, spec.key, 'neplatný tvar dat'), spec.fallback());
    return value;
  } catch (e) {
    discard(store, spec.key, e instanceof Error ? e.message : String(e));
    return spec.fallback();
  }
}

/**
 * Zapíše hodnotu v obálce s verzí; bez úložiště nebo v bezpečném režimu se jen nezapamatuje.
 * Vrací false, jen když úložiště zápis odmítlo (plné, zakázané) – schránka mezi kartami pak ohlásí, že se
 * výběr nevešel. Bez úložiště a v bezpečném režimu je to záměr, ne chyba (true).
 */
export function writeStored<T>(spec: StoredSpec<T>, value: T, store = browserStore()): boolean {
  if (safeMode || !store) return true;
  try {
    store.setItem(spec.key, JSON.stringify({ v: spec.version, data: value }));
    return true;
  } catch {
    // Plné nebo zakázané úložiště: volba se jen nezapamatuje.
    return false;
  }
}

/** Smaže uloženou hodnotu (Smazat klíč AI); bez úložiště nic. Platí i v bezpečném režimu – mazání nic neohrozí. */
export function removeStored<T>(spec: StoredSpec<T>, store = browserStore()) {
  try {
    store?.removeItem(spec.key);
  } catch {
    // Zakázané úložiště: není co mazat.
  }
}

/** Klíče nastavení rozhraní (vše `bim-light.` kromě projektů). */
export function uiKeys(store: KeyValueStore): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && k.startsWith(STORAGE_PREFIX) && !k.startsWith(PROJECT_PREFIX)) keys.push(k);
  }
  return keys;
}

/** Smaže všechno nastavení rozhraní (Nastavení › Obnovit rozhraní); projekty nikdy. Vrací počet klíčů. */
export function clearUiStorage(store = browserStore(), keep: readonly string[] = []): number {
  if (!store) return 0;
  try {
    const keys = uiKeys(store).filter((k) => !keep.includes(k));
    for (const k of keys) store.removeItem(k);
    return keys.length;
  } catch {
    return 0;
  }
}

/** Kontrola tvaru: konečné číslo, jinak undefined. */
export const finiteNumber = (x: unknown): number | undefined =>
  typeof x === 'number' && Number.isFinite(x) ? x : undefined;

/** Kontrola tvaru: obyčejný objekt (ne pole, ne null). */
export const plainObject = (x: unknown): Record<string, unknown> | undefined =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : undefined;
