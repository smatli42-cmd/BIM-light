// Nastavení okna AI (K6): vlastní klíč k API Claude a volba modelu. Jen přes platform/stored.ts (základy 13,
// 35a). Klíč má vlastní předponu `bim-light-secret.` – není nastavením rozhraní, takže ho Obnovit rozhraní
// nesmaže a nedostane se do žádného exportu nastavení; do projektu, URL ani logu se nezapisuje nikdy.
// „Nepamatovat“ = klíč jen v paměti stránky do zavření.
import { plainObject, readStored, removeStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import { AI_MODELS, DEFAULT_MODEL } from './ai-models.ts';

export interface AiSettings {
  readonly model: string;
  /** Nejvýš kolik volání API na jeden dotaz (ochrana tokenů). */
  readonly maxRounds: number;
}

export const DEFAULT_AI_SETTINGS: AiSettings = { model: DEFAULT_MODEL, maxRounds: 12 };
export const ROUNDS_MIN = 3;
export const ROUNDS_MAX = 40;

export const AI_SETTINGS_STORED: StoredSpec<AiSettings> = {
  key: 'bim-light.ai',
  version: 1,
  fallback: () => ({ ...DEFAULT_AI_SETTINGS }),
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    const model = AI_MODELS.find((m) => m.id === o['model'])?.id ?? DEFAULT_MODEL;
    const r = o['maxRounds'];
    const maxRounds =
      typeof r === 'number' && Number.isInteger(r) && r >= ROUNDS_MIN && r <= ROUNDS_MAX
        ? r
        : DEFAULT_AI_SETTINGS.maxRounds;
    return { model, maxRounds };
  },
};

export const AI_KEY_STORED: StoredSpec<string> = {
  key: 'bim-light-secret.ai-key',
  version: 1,
  fallback: () => '',
  parse: (data) => (typeof data === 'string' ? data : undefined),
};

let memoryKey = '';

/** Klíč: zapamatovaný v prohlížeči, nebo jen v paměti stránky. */
export function readKey(): string {
  return memoryKey || readStored(AI_KEY_STORED);
}

export function saveKey(key: string, remember: boolean) {
  const k = key.trim();
  memoryKey = remember ? '' : k;
  if (remember) writeStored(AI_KEY_STORED, k);
  else removeStored(AI_KEY_STORED);
}

/** Smazat klíč: z prohlížeče i z paměti stránky. */
export function forgetKey() {
  memoryKey = '';
  removeStored(AI_KEY_STORED);
}

/** Klíč pro zobrazení: jen začátek a konec (sk-ant-…a1b2). */
export function maskKey(key: string): string {
  return key.length > 12 ? `${key.slice(0, 7)}…${key.slice(-4)}` : '••••';
}

export function readAiSettings(): AiSettings {
  return readStored(AI_SETTINGS_STORED);
}

export function saveAiSettings(s: AiSettings) {
  writeStored(AI_SETTINGS_STORED, s);
}
