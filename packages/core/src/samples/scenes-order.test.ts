// Průzkum postupu 4.3: scény se sbírají ze souborů a řadí podle data – nová scéna je nahoře bez zápisu
// do sdíleného seznamu.
import { describe, expect, it } from 'vitest';
import { LEGACY_ORDER } from './poradi-scen.ts';
import { collectScenes, SCENES, sceneOrder } from './scenes.ts';
import type { Sample } from './types.ts';

const scene = (key: string, date: string): Sample => ({
  key,
  date,
  title: key,
  kind: 'scena',
  description: '',
  build: () => undefined,
});

describe('průzkum postupu 4.3: seznam scén se sestaví sám', () => {
  it('posbírá jednotlivé scény i pole scén, každou jednou; ostatní exporty přeskočí', () => {
    const a = scene('a', '2026-12-01');
    const b = scene('b', '2026-12-02');
    const got = collectScenes([{ A: a, LIST: [a, b], X: 42, f: () => 1 }]);
    expect(got.map((s) => s.key)).toEqual(['a', 'b']);
  });

  it('novější datum výš; nová scéna téhož dne nad zmrazeným pořadím starších', () => {
    // Nejnovější scéna ze zmrazeného pořadí (novější scény bez zápisu se řadí podle klíče).
    const old = SCENES.find((s) => LEGACY_ORDER.includes(s.key))!;
    const fresh = scene('zzz-nova', old.date);
    const newer = scene('aaa-novejsi', '2999-01-01');
    const sorted = [old, fresh, newer].sort(sceneOrder).map((s) => s.key);
    expect(sorted).toEqual(['aaa-novejsi', 'zzz-nova', old.key]);
  });

  it('scény jsou od nejnovější', () => {
    const dates = SCENES.map((s) => s.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});
