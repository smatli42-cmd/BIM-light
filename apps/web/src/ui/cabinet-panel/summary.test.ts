// Panel editoru skříně R7 A (návrh var. A, příručka vzhledu 5): souhrny skupin hodnotami, počet přihrádek
// vedle sebe jedním krokem Zpět a vybraná přihrádka společná s kresbou.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { Session } from '../../session/session.ts';
import { setColumns } from './groups-shape.tsx';
import { columnsOf, columnsStep, currentLeaf, groupSummary, leavesOf } from './summary.ts';

const P = 'navrh-revize-rozhrani R7 / panel skříně var. A';

function cab() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 900,
    depth: 450,
  });
  const id = (r.ok ? r.created[0] : '') as Id;
  return { s, id, c: () => s.model.cabinets[id]! };
}

describe('panel skříně R7', () => {
  it(`${P}: souhrn Rozměry, Sokl a Dolištování ukazuje hodnoty`, () => {
    const { s, id, c } = cab();
    expect(groupSummary(s.model, c(), 'rozmery')).toBe('1000 × 900 × 450');
    s.run('cabinet.setCorpus', { cabinetId: id, plinth: 80, plinthStyle: 'recessed' });
    expect(groupSummary(s.model, c(), 'sokl')).toBe('80 mm, zapuštěný');
    // navrh-nozky 3.1: třetí druh soklu.
    s.run('cabinet.setCorpus', { cabinetId: id, plinth: 100, plinthStyle: 'legs' });
    expect(groupSummary(s.model, c(), 'sokl')).toBe('100 mm, na nožkách');
    s.run('cabinet.setCorpus', { cabinetId: id, plinth: 0 });
    expect(groupSummary(s.model, c(), 'sokl')).toBe('bez soklu');
    expect(groupSummary(s.model, c(), 'listy')).toBe('bez lišt');
    s.run('cabinet.setCorpus', { cabinetId: id, fillers: { left: 30 } });
    expect(groupSummary(s.model, c(), 'listy')).toBe('vlevo 30');
  });

  it(`${P}: přihrádky vedle sebe – krokovač je jeden krok Zpět, různé přihrádky nesloučí (obsah se neztratí), souhrn čel po přihrádkách`, () => {
    const { s, id, c } = cab();
    const before = leavesOf(c()).length;
    setColumns(s, c(), 3);
    expect(columnsOf(c())).toBe(3);
    expect(columnsStep(c())).toBe(3);
    s.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 3 });
    s.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', hinge: 'right' });
    s.run('cabinet.setSpace', { cabinetId: id, path: [2], front: 'none', shelves: 2, rail: true });
    expect(groupSummary(s.model, c(), 'cela')).toBe('3 zásuvky | dvířka, pant vpravo | otevřená');
    expect(groupSummary(s.model, c(), 'vnitrek')).toMatch(/^3 přihrádky: zásuvky \| .* \| 2 police a tyč$/);
    expect(columnsStep(c())).toBeNull();
    setColumns(s, c(), 2);
    expect(columnsOf(c())).toBe(3);
    expect(groupSummary(s.model, c(), 'cela')).toBe('3 zásuvky | dvířka, pant vpravo | otevřená');
    s.undo();
    s.undo();
    s.undo();
    expect(columnsOf(c())).toBe(3);
    s.undo();
    expect(leavesOf(c()).length).toBe(before);
  });

  it(`${P}: vybraná přihrádka panelu je ta vybraná v kresbě (jeden výběr)`, () => {
    const { s, id, c } = cab();
    setColumns(s, c(), 2);
    expect(currentLeaf(c(), [])).toBe(0);
    pickSpaces(s, id, [[1]]);
    expect(currentLeaf(c(), [[1]])).toBe(1);
  });
});
