// Vlastní vzory čalounění a konzole projektu bez těch, které vznikly z nabízených vzorů programu (ty mají svou dlaždici).
import { libraryInProject, partTemplates, type Model } from '@bim-light/core';

/** Vzory programu (cabinet.partTemplates) v pořadí dlaždic. */
export const SOFT_KEYS = ['plain', 'piped', 'channels-v', 'channels-h', 'squares', 'diamonds'] as const;
/** Vzor knihovny pro ohýbanou konzoli. */
export const BENT = 'bent-bracket';

const without = (m: Model, mount: 'upholstery' | 'shelfSupport', keys: readonly string[]) => {
  const known = new Set(keys.map((k) => libraryInProject(m, k)));
  return partTemplates(m, mount).filter((t) => !known.has(t.id));
};
export const ownPatterns = (m: Model) =>
  without(
    m,
    'upholstery',
    SOFT_KEYS.map((k) => `upholstery-${k}`),
  );
export const ownBrackets = (m: Model) => without(m, 'shelfSupport', [BENT]);
