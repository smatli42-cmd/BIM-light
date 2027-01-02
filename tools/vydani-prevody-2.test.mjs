// Díl otevření souborů vydání (vydani-prevody.mjs).
import { describe, it } from 'vitest';
import { fixturePart, openFixture } from './vydani-prevody.mjs';

const PART = 2;
const T = 'postup-ci-prepinace 8 / převody od vydání 1';

describe(T, () => {
  for (const f of fixturePart(PART))
    it(
      `${T}: vydání ${f.r.number} – ${f.file.replace(/\.gz$/, '')} se otevře beze ztráty`,
      () => openFixture(f),
      60_000,
    );
});
