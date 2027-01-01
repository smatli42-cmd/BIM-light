// Dlouhý vymyšlený projekt pro testy seznamů Obsahu: scéna obsah-dlouhy (4 podlaží, 14 kusů, 40 pohledů, 16 výkresů).
import { buildSample, findSample, sequentialIds, type Model } from '@bim-light/core';

let built: Model | null = null;
export function longModel(): Model {
  const sample = findSample('obsah-dlouhy');
  if (!sample) throw new Error('Scéna obsah-dlouhy chybí');
  built ??= buildSample(sample, sequentialIds());
  return built;
}
