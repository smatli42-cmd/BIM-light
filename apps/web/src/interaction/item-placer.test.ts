// Ruční umístění v editoru skříně (docs/maketa-menu-nabytku.md 5 a 6; zadání etapy 2): kurzor → přichycení → klik nebo
// čísla z klávesnice; výsledek je týž jako příkaz item.place. Data vymyšlená.
import {
  editorSpot,
  faceEdges,
  faceOf,
  gapsIn,
  cabinetRow,
  pickedItem,
  type Cabinet,
  type FaceMount,
  type Id,
  type Item,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickedBoardsOf } from '../session/cabinet-board.ts';
import { placeToolOf, setPlaceTool, type PlaceTool } from '../session/item-place-tool.ts';
import { Session } from '../session/session.ts';
import { faceOfBoard } from '../ui/item-place/face-names.ts';
import { takeAgain, takePart, takeSeat } from '../ui/item-place/take.ts';
import { placeClick, placeHover, placeKey, placePlan } from './item-placer.ts';

const T = 'maketa-menu-nabytku 5';
const HAND: PlaceTool = {
  ...{ tile: 'calPanel', template: 'cushionPanel', name: 'Čalouněný panel', face: null, angle: 0 },
  params: { width: 400, height: 400, thickness: 60 },
};

function setup() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const make = (x: number) => {
    const size = { width: 1000, height: 2000, depth: 600, plinth: 0 };
    const r = s.run('cabinet.create', { storeyId, point: { x, y: 0 }, ...size });
    return (r.ok ? r.created[0] : '') as Id;
  };
  const [a, b] = [make(0), make(1900)];
  const c = (id: Id) => s.model.cabinets[id] as Cabinet;
  const side = (id: Id, name: string) => {
    const x = c(id).boards.find((k) => k.name === name);
    if (!x) throw new Error(name);
    return { board: [id, x.id] as const };
  };
  /** Kurzor na plochu desky. */
  const over = (host: ReturnType<typeof side>, sideOf: 'left' | 'right', u: number, v: number, tol = 20) =>
    placeHover(s, a, { spot: { host, side: sideOf, u, v, seen: 'both' }, gap: null, tol });
  const picked = () => pickedItem(s.model, pickedBoardsOf(a)[0]) as Item;
  const keys = (...ks: string[]) => ks.forEach((key) => placeKey(s, a, { key }));
  return { s, a, b, c, side, over, picked, keys };
}
const mountOf = (it: Item) => faceOf(it) as FaceMount;

describe(`${T}: panel rukou na desku`, () => {
  it(`${T}: přichytí se na osu a hranu, klik ho založí stejně jako příkaz item.place a vybere ho`, () => {
    const { s, a, side, over, picked } = setup();
    const host = side(a, 'bok pravý');
    setPlaceTool(s, a, HAND);
    over(host, 'right', 311, 1788);
    expect(placePlan(s, a)?.label).toBe('vodorovně osa, svisle hrana');
    placeClick(s, a);
    const mine = picked();
    expect(faceEdges(s.model, mine, mountOf(mine))).toMatchObject({ left: 100, right: 100, top: 0 });
    expect(placeToolOf(a)).toBeNull();
    const r = s.run('item.place', { template: 'cushionPanel', params: HAND.params, mount: mountOf(mine) });
    const same = s.model.items[(r.ok ? r.created[0] : '') as Id] as Item;
    const { id: _1, mark: _2, ...left } = same;
    const { id: _3, mark: _4, ...right } = mine;
    expect(left).toEqual(right);
  });

  it(`${T}: každá deska z obou stran, i na druhé skříni; Alt nepřichytí`, () => {
    const { s, a, b, side, over, picked } = setup();
    for (const [id, name] of [
      [a, 'bok levý'],
      [a, 'bok pravý'],
      [b, 'bok levý'],
    ] as const)
      for (const where of ['left', 'right'] as const) {
        setPlaceTool(s, a, HAND);
        over(side(id, name), where, 307, 903, 0);
        placeClick(s, a);
        const now = Object.values(s.model.items).at(-1) as Item;
        expect(now.mount).toMatchObject({ host: side(id, name), side: where, u: 307, v: 903 });
      }
    expect(picked()).toBeDefined();
    expect(Object.keys(s.model.items)).toHaveLength(6);
  });

  it(`${T}: přichytí se těsně k sousednímu panelu, C nabídne další místo`, () => {
    const { s, a, side, over, picked, keys } = setup();
    const host = side(a, 'bok pravý');
    setPlaceTool(s, a, HAND);
    over(host, 'right', 300, 500);
    placeClick(s, a);
    setPlaceTool(s, a, HAND);
    // V širším dosahu je i osa desky: C ji nabídne místo sousedního panelu.
    over(host, 'right', 300, 908, 120);
    keys('c');
    expect(placePlan(s, a)?.mount).toMatchObject({ v: 1000 });
    over(host, 'right', 300, 908);
    expect(placePlan(s, a)?.label).toContain('těsně k sousednímu');
    placeClick(s, a);
    expect(mountOf(picked()).v).toBe(900);
  });

  it(`${T}: čísla z klávesnice = vzdálenost zleva a shora, Tab přepne, mezerník otočí, Esc nejdřív smaže čísla`, () => {
    const { s, a, side, over, picked, keys } = setup();
    setPlaceTool(s, a, { ...HAND, params: { ...HAND.params, height: 200 } });
    over(side(a, 'bok pravý'), 'right', 300, 900);
    keys('5', '0', 'Escape');
    expect(placeToolOf(a)).not.toBeNull();
    keys(' ', '7', '5', 'Tab', '1', '2', '0', 'Enter');
    const it = picked();
    expect(mountOf(it).angle).toBe(90);
    expect(faceEdges(s.model, it, mountOf(it))).toMatchObject({ left: 75, top: 120 });
    setPlaceTool(s, a, HAND);
    keys('Escape');
    expect(placeToolOf(a)).toBeNull();
  });

  it(`${T}: Přesunout jinam přenese panel na druhou skříň, Esc ho nechá, kde byl`, () => {
    const { s, a, b, c, side, over, picked, keys } = setup();
    setPlaceTool(s, a, HAND);
    over(side(a, 'bok pravý'), 'right', 300, 900);
    placeClick(s, a);
    const it = picked();
    takeAgain(s, c(a), it);
    keys('Escape');
    expect(picked()).toEqual(it);
    takeAgain(s, c(a), it);
    over(side(b, 'bok levý'), 'left', 300, 900);
    placeClick(s, a);
    expect(s.model.items[it.id]?.mount).toMatchObject({ host: side(b, 'bok levý'), side: 'left' });
    expect(Object.keys(s.model.items)).toHaveLength(1);
  });

  it(`${T}: díl z knihovny jde stejnou cestou a měří se ke svému středu`, () => {
    const { s, a, c, side, over, picked, keys } = setup();
    takePart(s, c(a), 'handleBar');
    over(side(a, 'bok levý'), 'left', 300, 900);
    keys('2', '0', '0', 'Tab', '4', '0', '0', 'Enter');
    const it = picked();
    expect(mountOf(it).v).toBe(1600);
    const b = c(a).boards.find((x) => x.name === 'bok levý');
    expect(b && faceOfBoard(c(a), b)).toMatchObject({ host: side(a, 'bok levý') });
  });

  it(`${T}: místo pod kurzorem v čele, řezu i půdorysu je skutečná deska skříně`, () => {
    const { s, a, c } = setup();
    for (const view of ['front', 'section', 'plan'] as const) {
      const spot = editorSpot(s.model, c(a), view, { x: 300, y: view === 'plan' ? 300 : 900 }, 10);
      expect(spot && 'board' in spot.host && spot.host.board[0], view).toBe(a);
    }
  });
});

describe('maketa-menu-nabytku 6.4: sedák a opěrák mezi skříně', () => {
  it('maketa-menu-nabytku 6.4: klik do mezery převezme šířku, opěrák naváže na sedák, mimo mezeru nic nevznikne', () => {
    const { s, a, c, picked, keys } = setup();
    const gap = gapsIn(cabinetRow(s.model, c(a)))[0] ?? null;
    takeSeat(s, c(a), 'sedakMezi', 'seat');
    placeHover(s, a, { spot: null, gap: null, tol: 0 });
    placeClick(s, a);
    expect(Object.keys(s.model.items)).toHaveLength(0);
    placeHover(s, a, { spot: null, gap, tol: 0 });
    keys('4', '5', '0', 'Enter');
    expect(picked()).toMatchObject({
      params: { width: 896, height: 450 },
      mount: { kind: 'between', pose: 'seat', level: 450 },
    });
    takeSeat(s, c(a), 'operakMezi', 'back');
    placeHover(s, a, { spot: null, gap, tol: 0 });
    placeClick(s, a);
    expect(picked().mount).toMatchObject({ pose: 'back', level: 450 });
  });
});
