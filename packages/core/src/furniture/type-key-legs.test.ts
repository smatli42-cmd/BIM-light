// Označení po druzích u skříní na nožkách (docs/STAV-interier.md „Označení po druzích“, docs/navrh-nozky.md):
// druh soklu a nožky skříň odliší, zapsaná výchozí hodnota a společná soklová lišta ne.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { sameTypeIds } from './index.ts';

const P = 'STAV-interier Označení po druzích / nožky';
const cab = (f: Fixture, x: number, extra: Record<string, unknown> = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, 300),
    ...{ width: 600, height: 870, depth: 560, plinth: 100, doors: 1, plinthStyle: 'legs' },
    ...extra,
  })[0] as Id;
const mark = (f: Fixture, id: Id) => f.model.cabinets[id]?.mark;
/** Podřízená čísla kusů sestavy (A05.2 → 2). */
const subs = (f: Fixture, ids: readonly Id[]) => ids.map((id) => mark(f, id)?.split('.')[1]);

describe(P, () => {
  it(`${P}: dvě stejné skříně na nožkách mají totéž označení, jiný druh soklu jiné`, () => {
    const f = fixture();
    const ids = [cab(f, 0), cab(f, 1000)];
    const recessed = cab(f, 2000, { plinthStyle: 'recessed' });
    const flush = cab(f, 3000, { plinthStyle: 'flush' });
    expect([...ids, recessed, flush].map((id) => mark(f, id))).toEqual(['A01', 'A01', 'A02', 'A03']);
    f.run('cabinet.setCorpus', { cabinetId: flush, plinthStyle: 'legs' });
    expect(mark(f, flush)).toBe('A01');
  });

  it(`${P}: počet, poloha a řada nožek, lišta i klipy skříň odliší, zapsaná výchozí hodnota ne`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const b = cab(f, 1000);
    const same = [
      { count: 4 },
      { front: 70, rear: 50, side: 50 },
      { series: 100, diameter: 40, back: true },
      { setback: 50, thickness: 16, clips: 2 },
    ];
    for (const legs of same) {
      f.run('cabinet.setCorpus', { cabinetId: b, legs });
      expect([legs, mark(f, b)]).toEqual([legs, 'A01']);
    }
    const other = [
      { count: 6 },
      { back: false },
      { side: 80 },
      { series: 125 },
      { diameter: 50 },
      { setback: 60 },
      { thickness: 18 },
      { clips: 3 },
    ];
    for (const legs of other) {
      f.run('cabinet.setCorpus', { cabinetId: b, legs });
      expect([legs, mark(f, b)]).toEqual([legs, 'A02']);
      f.editor.undo();
    }
    expect(sameTypeIds(f.model, a)).toEqual([a, b]);
  });

  it(`${P}: závěsná skříňka bez soklu je stejná, i když má zvolený druh soklu na nožkách`, () => {
    const f = fixture();
    const ids = [cab(f, 0, { plinth: 0 }), cab(f, 1000, { plinth: 0, plinthStyle: 'recessed' })];
    expect(ids.map((id) => mark(f, id))).toEqual(['A01', 'A01']);
  });

  it(`${P}: společná soklová lišta ani poloha v řadě stejné skříně nerozliší`, () => {
    const f = fixture();
    const ids = [cab(f, 0), cab(f, 600), cab(f, 1200, { legs: { setback: 60, clips: 3 } })];
    const [id] = f.run('assembly.create', { memberIds: ids });
    expect(subs(f, ids)).toEqual(['1', '1', '2']);
    // Pod společnou lištou už vlastní lišta (zapuštění, klipy) neplatí – skříňky jsou stejné.
    f.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth', name: 'Soklová lišta' });
    expect(subs(f, ids)).toEqual(['1', '1', '1']);
    f.run('cabinet.setCorpus', { cabinetId: ids[1], legs: { count: 6 } });
    expect(subs(f, ids)).toEqual(['1', '2', '1']);
  });
});
