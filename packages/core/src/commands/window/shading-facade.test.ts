// Stínění na celou fasádu (docs/navrh-venkovni-zaluzie.md, příklad 6): stejný směr, všechna podlaží, jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { facadeWindows } from '../../window/shading/facade.ts';

const T = 'návrh venkovních žaluzií / příklad 6';

/** Dům 10 × 6 m se dvěma podlažími: na jihu 6 oken, jedno kulaté a vchod, na severu a východě po okně. */
function house() {
  const f = fixture();
  const [up] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const south: Id[] = [];
  const other: Id[] = [];
  const put = (wallId: Id, template: string, x: number, y: number) =>
    f.run('window.place', { wallId, template, center: vec(x, y) })[0] as Id;
  let extra = { round: '', door: '', balcony: '' };
  for (const storeyId of [f.storeyId, up as Id]) {
    const typeId = f.type('Obvodová zateplená 465');
    const walls = f.run('wall.rectangle', { storeyId, typeId, a: vec(0, 0), b: vec(10000, 6000) }) as Id[];
    const near = (x: number, y: number) =>
      [...walls].sort((p, q) => {
        const d = (id: Id) => {
          const { start, end } = f.wall(id).path;
          return Math.hypot((start.x + end.x) / 2 - x, (start.y + end.y) / 2 - y);
        };
        return d(p) - d(q);
      })[0] as Id;
    const s = near(5000, 0);
    for (const x of [1500, 3500, 5500]) south.push(put(s, 'okno-1k', x, 0));
    if (storeyId === f.storeyId)
      extra = { ...extra, round: put(s, 'okno-kulate', 7200, 0), door: put(s, 'dvere-vchodove', 8800, 0) };
    else extra = { ...extra, balcony: put(s, 'dvere-balkonove', 8000, 0) };
    other.push(put(near(5000, 6000), 'okno-1k', 3000, 6000), put(near(10000, 3000), 'okno-1k', 10000, 3000));
  }
  return { f, south, other, extra };
}
const shading = { kind: 'Z-90', boxDepth: 100, frontBoard: 10 } as const;

describe(T, () => {
  it(`${T}: okna jižní fasády v obou podlažích; vchod, sever a východ ne, kulaté je vynechané`, () => {
    const { f, south, extra } = house();
    const got = facadeWindows(f.model, south[4] as Id);
    expect([...got.ids].sort()).toEqual([...south, extra.balcony].sort());
    expect(got.skipped).toEqual([{ id: extra.round, reason: 'okno není obdélníkové' }]);
    // Dotaz pro AI a zvýraznění před zápisem vrátí totéž.
    const q = f.editor.query('window.facade', { openingId: south[4] });
    expect(q.ok && q.data).toMatchObject({ ids: got.ids });
  });

  it(`${T}: jeden příkaz dá žaluzii šesti oknům a balkonovým dveřím, kulaté vyjmenuje; Zpět je jeden krok`, () => {
    const { f, south, other, extra } = house();
    const before = f.model;
    const r = f.editor.execute('window.setShading', { facadeOf: south[0], shading });
    expect(r.ok && r.notes?.join()).toMatch(/^Bez stínění zůstalo okno .*\(okno není obdélníkové\)$/);
    const has = (id: Id) => f.model.openings[id]?.fill?.shading?.kind;
    expect([...south, extra.balcony].map(has)).toEqual(Array(7).fill('Z-90'));
    expect([...other, extra.round, extra.door].map(has)).toEqual(Array(6).fill(undefined));
    f.editor.undo();
    expect(f.model).toEqual(before);
  });

  it(`${T}: okno, kam se kastlík nevejde, zůstane bez stínění; když nejde žádné, příkaz odmítne`, () => {
    const { f, south } = house();
    const wide = { ...shading, boxDepth: 390 };
    expect(() => f.run('window.setShading', { facadeOf: south[0], shading: wide })).toThrow(
      /není okno, kterému/,
    );
    expect(f.model.openings[south[0] as Id]?.fill?.shading).toBeUndefined();
  });
});
