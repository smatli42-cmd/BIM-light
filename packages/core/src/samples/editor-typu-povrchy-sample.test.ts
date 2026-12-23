import { describe, expect, it } from 'vitest';
import { appearanceUsage } from '../commands/appearance/usage.ts';
import { coveringTypeUsage } from '../covering/usage.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa-editor-typu-ostatni 2.8–2.10 / ukázka editor-typu-povrchy';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-povrchy') as Sample, sequentialIds());

  it(`${P}: úpravy ze seznamu makety, použité i nepoužité, a lícová cihla na zdivu a dvou fasádách`, () => {
    const used = Object.fromEntries(
      Object.values(m.coveringTypes).map((t) => [t.name, coveringTypeUsage(m, t.id)]),
    );
    expect(used).toEqual({
      'Obklad 300 × 600 bílý': 3,
      'Malba bílá': 14,
      'Malba béžová': 2,
      'Omítka štuková': 0,
      'Dlažba 600 × 600 šedá': 4,
      'Vinyl dub': 6,
      'Sokl z dlažby': 4,
      'Podhled hladký': 3,
      'Kazety 600 × 600': 0,
    });
    const brick = Object.values(m.display.appearances ?? {}).find((a) => a.name === 'Cihla lícová červená');
    expect(appearanceUsage(m, brick?.id ?? '')).toEqual({ materials: 1, types: 0, faces: 2 });
  });
});
