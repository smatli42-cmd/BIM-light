// Připomínka uživatele 2026-12-11 (editor 3): „Rozdělit vodorovně“ má díl rozdělit jednou příčkou na dvě
// poloviny – dřív každá polovina převzala všechny police (4 police → 8 polic + příčka = 10 dílů).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka editor 3';

describe('připomínka editor 3 – dělení vodorovně', () => {
  it(`${P}: přihrádka se 4 policemi vodorovně na 2 → dvě poloviny bez polic, jedna příčka; svisle police zůstanou`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 800,
      height: 2000,
      depth: 600,
      shelves: 4,
    });
    const c = () => f.model.cabinets[id as string] as Cabinet;
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows' });
    const lay = laidSpaces(c());
    expect(lay.spaces.map((s) => s.panel.shelves)).toEqual([0, 0]);
    expect(lay.bars).toHaveLength(1);
    expect(c().boards.filter((b) => b.role === 'shelfAdjustable' || b.role === 'shelfFixed')).toHaveLength(1);
    f.editor.undo();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    expect(laidSpaces(c()).spaces.map((s) => s.panel.shelves)).toEqual([4, 4]);
  });

  it(`${P} / kontrola: jen čelo (dvoje dvířka nad sebou) – 5 polic se rozdělí 3 + 2, žádná nezmizí`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 800,
      height: 2000,
      depth: 600,
      shelves: 5,
    });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', frontOnly: true });
    const lay = laidSpaces(f.model.cabinets[id as string] as Cabinet);
    expect(lay.spaces.map((s) => s.panel.shelves)).toEqual([3, 2]);
  });

  it(`${P}: 3 zásuvky vodorovně na 2 → zásuvky se rozdělí (1 + 1), ne 3 + 3`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 600,
      height: 900,
      depth: 500,
    });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 3 });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows' });
    const lay = laidSpaces(f.model.cabinets[id as string] as Cabinet);
    expect(lay.spaces.map((s) => s.panel.drawers)).toEqual([1, 1]);
  });
});
