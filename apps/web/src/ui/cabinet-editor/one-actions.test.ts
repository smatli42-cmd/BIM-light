// Vkládání po jedné (připomínka uživatele 2026-12-12: „nastavitelné police se vkládají rovnou dvě“):
// jeden klik = právě jedna entita, Shift + klik jednu ubere. Řádky tabulky STAV-nabytek, Rozhodl Code 80.
import { handleTemplateOf, handleTypeIds, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickBoard, pickSpaces } from '../../session/cabinet-board.ts';
import { Session } from '../../session/session.ts';
import { doorLeaf, fillerStep, handleOne, PICK_SPACE, rail, shelves, split } from './one-actions.ts';
import { fixedShelf } from './shelf-actions.ts';

const P = 'připomínka uživatele (nábytek 2026-12-12, po jedné)';

function cab() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 800,
    height: 2000,
    depth: 600,
  });
  const id = (r.ok ? r.created[0] : '') as Id;
  const c = () => s.model.cabinets[id]!;
  const n = (role: string) =>
    role === 'divider'
      ? c().boards.filter((b) => b.gen?.startsWith('bar:') && b.role === 'carcass').length
      : c().boards.filter((b) => b.role === role).length;
  pickSpaces(s, id, [[]]);
  return { s, id, c, n, storeyId };
}

describe('vkládání po jedné – klik jedna, Shift + klik jedna pryč', () => {
  it(`${P}: nastavitelná police – první klik vloží jednu (ne dvě), další +1, Shift −1`, () => {
    const { s, c, n } = cab();
    shelves(s, c());
    expect(n('shelfAdjustable')).toBe(1);
    shelves(s, c());
    expect(n('shelfAdjustable')).toBe(2);
    shelves(s, c(), true);
    shelves(s, c(), true);
    shelves(s, c(), true);
    expect(n('shelfAdjustable')).toBe(0);
  });

  it(`${P}: příčka – klik přidá jednu (přihrádka na dvě), Shift ji ubere`, () => {
    const { s, id, c, n } = cab();
    split(s, c(), 'cols', 'board');
    expect(n('divider')).toBe(1);
    pickSpaces(s, id, [[0]]);
    split(s, c(), 'cols', 'board', true);
    expect(n('divider')).toBe(0);
  });

  it(`${P}: vodorovné dělení i pevná police – klik jedna pevná police, Shift ji ubere`, () => {
    const { s, id, c, n } = cab();
    split(s, c(), 'rows', 'board');
    expect(n('shelfFixed')).toBe(1);
    pickSpaces(s, id, [[0]]);
    split(s, c(), 'rows', 'board', true);
    expect(n('shelfFixed')).toBe(0);
    pickSpaces(s, id, [[]]);
    fixedShelf(s, c(), false);
    expect(n('shelfFixed')).toBe(1);
  });

  it(`${P}: dělení jen čelem – klik jedna spára v čele (žádná deska)`, () => {
    const { s, c, n } = cab();
    split(s, c(), 'rows', 'front');
    expect([n('shelfFixed'), n('divider')]).toEqual([0, 0]);
  });

  it(`${P}: dvířka – klik přidá jedno křídlo (bez čela → dvířka → pár), Shift jedno ubere`, () => {
    const { s, c, n } = cab();
    const doors = () => n('door');
    doorLeaf(s, c());
    expect(doors()).toBe(1);
    doorLeaf(s, c());
    expect(doors()).toBe(2);
    doorLeaf(s, c());
    expect(doors()).toBe(2);
    doorLeaf(s, c(), true);
    expect(doors()).toBe(1);
    doorLeaf(s, c(), true);
    expect(doors()).toBe(0);
  });

  it(`${P}: šatní tyč – klik přidá jednu, opakovaný klik nic nepřidá, Shift ji ubere`, () => {
    const { s, c } = cab();
    const rails = () => countRails(c());
    rail(s, c());
    rail(s, c());
    expect(rails()).toBe(1);
    rail(s, c(), true);
    expect(rails()).toBe(0);
  });

  it(`${P}: úchytka – klik dá jednu na čelo, Shift ji ubere`, () => {
    const { s, c } = cab();
    doorLeaf(s, c());
    handleOne(s, c(), 'knob');
    const handle = () =>
      handleTypeIds(c().spaces).some((id) => handleTemplateOf(s.model.itemTypes[id]) === 'handleKnob');
    expect(handle()).toBe(true);
    handleOne(s, c(), 'knob', true);
    expect(handle()).toBe(false);
  });

  it(`${P}: dolištování z lišty – klik jedna lišta (první strana s mezerou), Shift poslední ubere`, () => {
    const { s, c, n, storeyId } = cab();
    const typeId = Object.keys(s.model.wallTypes)[0];
    s.run('wall.create', {
      storeyId,
      typeId,
      referenceLine: 'axis',
      path: { kind: 'line', start: { x: -250, y: -500 }, end: { x: -250, y: 1500 } },
    });
    s.run('wall.create', {
      storeyId,
      typeId,
      referenceLine: 'axis',
      path: { kind: 'line', start: { x: 1050, y: -500 }, end: { x: 1050, y: 1500 } },
    });
    fillerStep(s, c());
    expect(n('filler')).toBe(1);
    fillerStep(s, c());
    expect(n('filler')).toBe(2);
    fillerStep(s, c(), true);
    expect(n('filler')).toBe(1);
  });
});

function countRails(c: { spaces?: unknown }): number {
  return (JSON.stringify(c.spaces ?? {}).match(/"kind":"(fixed|pullout)"/g) ?? []).length;
}

it('připomínka uživatele (skříně 2026-12-25): dělení bez vybrané přihrádky nemlčí, řekne, co vybrat', () => {
  const { s, id, c, n } = cab();
  const texts = () => s.toasts.map((x) => x.text);
  split(s, c(), 'cols', 'board');
  pickSpaces(s, id, []);
  split(s, c(), 'rows', 'board');
  expect([n('divider'), n('shelfFixed'), texts()]).toEqual([1, 0, [PICK_SPACE]]);
  pickBoard(s, id, c().boards[0]!.id);
  fixedShelf(s, c(), false);
  expect(n('shelfFixed')).toBe(0);
  expect(texts()[1]).toMatch(/^Pevná police: nejdřív klikni/);
});
