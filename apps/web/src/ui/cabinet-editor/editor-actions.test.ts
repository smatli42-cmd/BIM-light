// Lišta ikon editoru skříně (připomínka uživatele 2026-12-11, závěsy vpravo jsou vlevo): ikona působí na
// všechna dvířka ve výběru – i ve vybraném dělení (sloupec rozdělený na dvoje dvířka, celá skříň).
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { Session } from '../../session/session.ts';
import { merge, setContent } from './editor-actions.ts';

const P = 'připomínka – závěsy vpravo';

function setup() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1764,
    height: 2000,
    depth: 600,
  });
  const id = (r.ok ? r.created[0] : '') as Id;
  s.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 3 });
  s.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door' });
  s.run('cabinet.splitSpace', { cabinetId: id, path: [1], dir: 'rows', count: 2, frontOnly: true });
  const c = () => s.model.cabinets[id]!;
  const doors = () =>
    c()
      .boards.filter((b) => b.role === 'door')
      .map((b) => b.hinge);
  return { s, id, c, doors };
}

describe('editor skříně – lišta ikon na vybrané dělení', () => {
  it(`${P}: vybraný sloupec dělený na dvoje dvířka – Dvířka vpravo nastaví obě, jeden krok Zpět`, () => {
    const { s, id, c, doors } = setup();
    pickSpaces(s, id, [[1]]);
    setContent(s, c(), { front: 'door', hinge: 'right' });
    expect(doors()).toEqual(['right', 'right']);
    s.undo();
    expect(doors()).toEqual(['left', 'left']);
  });

  it(`${P}: nic nevybráno = celá skříň – všechny přihrádky dostanou dvířka vpravo`, () => {
    const { s, id, c, doors } = setup();
    pickSpaces(s, id, []);
    setContent(s, c(), { front: 'door', hinge: 'right' });
    expect(doors()).toEqual(['right', 'right', 'right', 'right']);
  });

  it(`kontrola rozdílu: dvě sousední přihrádky – Sloučit sloučí jen jejich dělení`, () => {
    const { s, id, c } = setup();
    pickSpaces(s, id, [
      [1, 0],
      [1, 1],
    ]);
    merge(s, c());
    // Sloupce zůstanou tři, zmizí jen dělení druhého sloupce.
    const root = c().spaces!;
    expect(root.kind === 'split' && root.children.map((x) => x.kind)).toEqual(['panel', 'panel', 'panel']);
  });
});
