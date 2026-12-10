// Připomínka uživatele 2026-12-10: hladina „Okna a dveře“ rozdělená na „Okna“ a „Dveře“.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { createDefaultDisplay } from './create.ts';

describe('připomínka uživatele 2026-12-10: zvlášť hladiny Okna a Dveře', () => {
  it('výchozí vrstvy: Okna (okna, prázdné otvory) a Dveře, žádná společná, kategorie nejsou ve dvou vrstvách', () => {
    const layers = Object.values(createDefaultDisplay(sequentialIds()).layers);
    const by = (name: string) => layers.find((l) => l.name === name);
    expect(by('Okna a dveře')).toBeUndefined();
    expect(by('Okna')?.categories).toEqual(['window', 'opening']);
    expect(by('Dveře')?.categories).toEqual(['door']);
    const cats = layers.flatMap((l) => l.categories);
    expect(new Set(cats).size).toBe(cats.length);
  });
});
