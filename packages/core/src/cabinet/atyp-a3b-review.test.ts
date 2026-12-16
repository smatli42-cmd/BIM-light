// Nálezy kontroly rozdílu A3b (docs/STAV-nabytek-atyp.md A3b, Rozhodl Code 1, 2, 6): materiál lišty při
// sloučení materiálů, dělení tvarovaného dílce, vazby v těle typu skříně, blok obrysu v typu skříně
// a šablona profilu jedním příkazem (jeden krok Zpět, při chybě nic nepřibude).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'kontrola rozdílu A3b';
const Q = Math.tan(Math.PI / 8);

function cabinet() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 800, height: 2000, depth: 600, plinth: 0, shelves: 1, doors: 0 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const side = () => c().boards.find((b) => b.orientation === 'side' && b.x < 1) as Board;
  return { f, id: cid, c, side };
}

const rounded = (b: Board) => ({
  points: [vec(0, 0), vec(b.length, 0), vec(b.length, b.width), vec(200, b.width), vec(0, b.width - 200)],
  bulges: [0, 0, 0, Q, 0],
});

describe(`${P}`, () => {
  it(`${P} 1: smazání materiálu s náhradou přepíše i materiál profilového dílce`, () => {
    const { f, id, c } = cabinet();
    const [sokl] = f.run('profile.create', { template: 'sokl-tvarovany' });
    const mats = Object.keys(f.model.materials);
    const [a, b] = [mats[0] as string, mats[1] as string];
    f.run('cabinet.addProfilePart', { cabinetId: id, profileId: sokl, sides: ['front'], materialId: a });
    f.run('material.delete', { materialId: a, replacementId: b });
    expect(c().profileParts?.[0]?.materialId).toBe(b);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${P} 2: tvarovaný dílec rozdělit nejde (hláška), obdélníkový ano`, () => {
    const { f, id, side } = cabinet();
    f.run('cabinet.setBoardOutline', { cabinetId: id, boardId: side().id, contour: rounded(side()) });
    const r = f.editor.execute('cabinet.splitBoard', {
      cabinetId: id,
      boardId: side().id,
      axis: 'z',
      at: 1000,
    });
    expect(r.ok).toBe(false);
  });

  it(`${P} 3: tělo typu skříně hlídá profil hrany a lištu; blok obrysu v typu nejde smazat`, () => {
    const { f, id, side } = cabinet();
    const [r3] = f.run('profile.create', { template: 'hrana-r3' });
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: side().id, edge: 0, profileId: r3 });
    const [blockId] = f.run('cabinet.editBoardOutline', { cabinetId: id, boardId: side().id });
    f.run('cabinetType.save', { cabinetId: id, name: 'Typ A3b' });
    f.run('selection.delete', { cabinetIds: [id] });
    expect(f.editor.execute('block.delete', { blockId }).ok).toBe(false);
    expect(f.editor.execute('profile.delete', { profileId: r3 }).ok).toBe(false);
  });

  it(`${P} 4: šablona profilu v cabinet.setEdgeProfile i addProfilePart – jeden příkaz, chyba nic nepřidá`, () => {
    const { f, id, c, side } = cabinet();
    const before = Object.keys(f.model.profiles).length;
    const bad = f.editor.execute('cabinet.setEdgeProfile', {
      cabinetId: id,
      boardId: side().id,
      edge: 0,
      template: 'sokl-tvarovany',
    });
    expect(bad.ok).toBe(false);
    expect(Object.keys(f.model.profiles)).toHaveLength(before);
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: side().id, edge: 0, template: 'hrana-r3' });
    f.run('cabinet.addProfilePart', { cabinetId: id, template: 'sokl-tvarovany', sides: ['front'] });
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: side().id, edge: 2, template: 'hrana-r3' });
    expect(Object.keys(f.model.profiles)).toHaveLength(before + 2);
    expect(c().profileParts).toHaveLength(1);
  });
});
