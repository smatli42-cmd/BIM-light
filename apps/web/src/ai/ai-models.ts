// Modely pro okno AI (K6) a odhad ceny dotazu. Ceny USD za milion tokenů podle ceníku Anthropicu
// (platform.claude.com/docs/en/about-claude/pricing, stav 2026-11); zápis do mezipaměti = 1,25 × vstup.
// Odhad je jen orientační – skutečná cena je ve vyúčtování v Claude Console.

export interface AiModel {
  readonly id: string;
  readonly label: string;
  readonly note: string;
  /** Jak důkladně model přemýšlí (output_config.effort). */
  readonly effort: 'medium' | 'high';
  /** USD za milion tokenů: vstup, výstup, čtení z mezipaměti. */
  readonly price: { readonly input: number; readonly output: number; readonly cacheRead: number };
}

export const AI_MODELS: readonly AiModel[] = [
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    note: 'nejlepší výsledky (výchozí)',
    effort: 'high',
    price: { input: 4, output: 20, cacheRead: 0.2 },
  },
  {
    id: 'claude-sonnet-5-5',
    label: 'Claude Sonnet 5.5',
    note: 'levnější, asi poloviční cena',
    effort: 'high',
    price: { input: 2, output: 10, cacheRead: 0.1 },
  },
];

export const DEFAULT_MODEL = 'claude-opus-5-5';

export const modelById = (id: string): AiModel =>
  AI_MODELS.find((m) => m.id === id) ?? (AI_MODELS[0] as AiModel);

/** Spotřeba tokenů (součet za dotaz nebo rozhovor). */
export interface AiUsage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export const emptyUsage = (): AiUsage => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });

/** Přičte spotřebu jedné odpovědi API (pole usage odpovědi). */
export function addUsage(
  sum: AiUsage,
  u: {
    input_tokens?: number | null;
    output_tokens?: number | null;
    cache_read_input_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
  },
) {
  sum.input += u.input_tokens ?? 0;
  sum.output += u.output_tokens ?? 0;
  sum.cacheRead += u.cache_read_input_tokens ?? 0;
  sum.cacheWrite += u.cache_creation_input_tokens ?? 0;
}

/** Odhad ceny v USD. */
export function usageCost(u: AiUsage, model: AiModel): number {
  const p = model.price;
  const usd =
    u.input * p.input + u.output * p.output + u.cacheRead * p.cacheRead + u.cacheWrite * p.input * 1.25;
  return usd / 1_000_000;
}

const n = (x: number) => x.toLocaleString('cs-CZ');

/** Cena slovy („0,07 USD“). */
export const usdText = (u: AiUsage, model: AiModel) =>
  `${usageCost(u, model).toLocaleString('cs-CZ', { maximumFractionDigits: 3, minimumFractionDigits: 2 })} USD`;

/** „12 400 tokenů vstupu (z toho 9 000 z mezipaměti), 1 300 výstupu ≈ 0,07 USD“. */
export function usageText(u: AiUsage, model: AiModel): string {
  const input = u.input + u.cacheRead + u.cacheWrite;
  const cached = u.cacheRead ? ` (z toho ${n(u.cacheRead)} z mezipaměti)` : '';
  return `${n(input)} tokenů vstupu${cached}, ${n(u.output)} výstupu ≈ ${usdText(u, model)}`;
}
