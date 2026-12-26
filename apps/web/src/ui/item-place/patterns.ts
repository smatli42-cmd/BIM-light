// Vzory čalouněného panelu: dlaždice vzoru v menu → volba šablony cushionPanel (item.place › params.pattern).
import type { FnId } from '../cabinet-menu/fn-texts.ts';

export const PATTERNS = {
  ca_hladke: 'plain',
  ca_lem: 'piped',
  ca_svisle: 'channelsV',
  ca_vodorovne: 'channelsH',
  ca_ctverce: 'squares',
  ca_kosoctverce: 'diamonds',
} as const satisfies Partial<Record<FnId, string>>;
export type PatternTile = keyof typeof PATTERNS;
export const PATTERN_TILES = Object.keys(PATTERNS) as readonly PatternTile[];

export const tileOf = (pattern: unknown): PatternTile =>
  PATTERN_TILES.find((k) => PATTERNS[k] === pattern) ?? 'ca_hladke';
