// Značky 2D – zrcadlení podle místní osy (kolo oprav Z1: „nejde vybrat, podle jaké osy se má značka zrcadlit“):
// vodorovně = podle svislé osy značky, svisle = podle vodorovné osy, obě dohromady = otočení o 180°;
// osy jsou místní (před natočením), zrcadlení posunem a zrcadlením výběru drží tvar.
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { symbolBounds } from './draw.ts';

const N = 'navrh-znacky-2d / Z1 zrcadlení';

/** Výrazně nesouměrná značka: šipka z počátku doprava nahoru (1000 × 500 mm). */
function arrow(f: Fixture): string {
  const [b] = f.run('block.create', { name: 'Šipka', purpose: 'symbol', units: 'model' });
  f.run('draft.create', {
    blockId: b,
    shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 500 } },
    pen: 3,
  });
  return b as string;
}
const put = (f: Fixture, extra: Record<string, unknown> = {}) =>
  f.run('symbol.place', {
    storeyId: f.storeyId,
    blockId: arrow(f),
    at: { x: 0, y: 0 },
    ...extra,
  })[0] as string;
const box = (f: Fixture, id: string) => {
  const s = f.model.symbols[id];
  const b = s && symbolBounds(f.model, s, 100);
  if (!b) throw new Error('bez obálky');
  return [b.min.x, b.max.x, b.min.y, b.max.y].map((v) => Math.round(v) + 0);
};

describe(`${N}: dvě nezávislé osy`, () => {
  it(`${N} 1: vodorovně obrátí x, svisle obrátí y, obě dohromady oba`, () => {
    const f = fixture();
    const id = put(f);
    expect(box(f, id)).toEqual([0, 1000, 0, 500]);
    f.run('symbol.update', { ids: [id], mirrorH: true });
    expect(box(f, id)).toEqual([-1000, 0, 0, 500]);
    f.run('symbol.update', { ids: [id], mirrorH: false, mirrorV: true });
    expect(box(f, id)).toEqual([0, 1000, -500, 0]);
    f.run('symbol.update', { ids: [id], mirrorH: true });
    expect(box(f, id)).toEqual([-1000, 0, -500, 0]);
    expect(f.model.symbols[id]).toMatchObject({ mirrorH: true, mirrorV: true });
  });

  it(`${N} 2: update jedné osy druhou nemění; place bere obě hodnoty`, () => {
    const f = fixture();
    const id = put(f, { mirrorV: true });
    f.run('symbol.update', { ids: [id], mirrorH: true });
    expect(f.model.symbols[id]).toMatchObject({ mirrorH: true, mirrorV: true });
    f.run('symbol.update', { ids: [id], mirrorV: false });
    expect(f.model.symbols[id]).toMatchObject({ mirrorH: true, mirrorV: false });
    const plain = put(f);
    expect(f.model.symbols[plain]).toMatchObject({ mirrorH: false, mirrorV: false });
  });

  it(`${N} 3: osy jsou místní – zrcadlení se děje před natočením`, () => {
    const f = fixture();
    const id = put(f, { angleDeg: 90, mirrorH: true });
    // (−1000…0, 0…500) otočeno o 90°: x' = −y, y' = x.
    expect(box(f, id)).toEqual([-500, 0, -1000, 0]);
    f.run('symbol.update', { ids: [id], mirrorH: false, mirrorV: true });
    // (0…1000, −500…0) otočeno o 90°.
    expect(box(f, id)).toEqual([0, 500, 0, 1000]);
  });

  it(`${N} 4: zrcadlení výběru podle osy dá stejný tvar jako zrcadlení kresby (i při svislém zrcadlení kusu)`, () => {
    for (const extra of [
      {},
      { mirrorH: true },
      { mirrorV: true },
      { mirrorH: true, mirrorV: true, angleDeg: 30 },
    ]) {
      const f = fixture();
      const id = put(f, extra);
      const before = box(f, id);
      // Osa x = 0 (svislá): x → −x; tvar kusu je pak obálka zrcadlená přes osu.
      f.run('selection.transform', {
        symbolIds: [id],
        mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } },
      });
      const after = box(f, id);
      expect(after, JSON.stringify(extra)).toEqual([
        -before[1]! + 0,
        -before[0]! + 0,
        before[2]!,
        before[3]!,
      ]);
    }
  });
});
