// Společný výpočet uvnitř sledovaných výpočtů: spočítá se jednou, po změně kteréhokoli vstupu znovu a volající
// dostane do svých vstupů všechno, co přečetl.
import { describe, expect, it } from 'vitest';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import { readsHold, sharedBuild, trackModel } from './scene-track.ts';

const P = 'RP3112-1 / společný výpočet';

function setup() {
  const f = fixture();
  room(f, 4000, 3000);
  const walls = Object.values(f.model.elements).filter((e): e is Wall => e.category === 'wall');
  let count = 0;
  const build = sharedBuild((m: Model, w: Wall) => {
    count++;
    const level = readValue(m, 'podlaží', (x) => x.storeys[w.storeyId]?.elevation ?? 0);
    return { type: m.wallTypes[w.typeId]?.name, other: m.elements[walls[1]!.id], level };
  });
  const run = (m: Model) => {
    const t = trackModel(m);
    return { value: build(t.model, walls[0]!), reads: t.reads };
  };
  return { m: f.model, walls, run, build, count: () => count };
}

describe(P, () => {
  it(`${P}: druhý dotaz vezme hotový výsledek a zapíše tytéž vstupy`, () => {
    const { m, run, count } = setup();
    const [a, b] = [run(m), run(m)];
    expect(count()).toBe(1);
    expect(b.value).toBe(a.value);
    expect([...b.reads.keys()].sort()).toEqual([...a.reads.keys()].sort());
    expect(a.reads.size).toBeGreaterThan(2);
  });

  it(`${P}: změna každého ze vstupů ho přepočítá a zneplatní i výpočet kolem`, () => {
    const { m, walls, run, count } = setup();
    const [w0, w1] = walls as [Wall, Wall];
    const first = run(m);
    const type = m.wallTypes[w0.typeId]!;
    const storey = m.storeys[w0.storeyId]!;
    const changed: Model[] = [
      { ...m, wallTypes: { ...m.wallTypes, [type.id]: { ...type, name: 'Jiná' } } },
      { ...m, elements: { ...m.elements, [w1.id]: { ...w1 } } },
      { ...m, storeys: { ...m.storeys, [storey.id]: { ...storey, elevation: 777 } } },
    ];
    changed.forEach((next, i) => {
      expect(readsHold(first.reads, next)).toBe(false);
      expect(run(next).value).not.toBe(first.value);
      expect(count()).toBe(i + 2);
    });
    // Návrat (Zpět) najde původní výsledek.
    expect(run(m).value).toBe(first.value);
  });

  it(`${P}: prvek, který výpočet nečte, ho nepřepočítá`, () => {
    const { m, walls, run, count } = setup();
    const w = walls[2]!;
    run(m);
    run({ ...m, elements: { ...m.elements, [w.id]: { ...w } } });
    expect(count()).toBe(1);
  });

  it(`${P}: mimo sledovaný výpočet se nic nepamatuje`, () => {
    const { m, walls, build, count } = setup();
    build(m, walls[0]!);
    build(m, walls[0]!);
    expect(count()).toBe(2);
  });
});
