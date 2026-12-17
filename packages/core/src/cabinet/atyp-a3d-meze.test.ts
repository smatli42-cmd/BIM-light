// Ohýbaná deska a lamely – hranice (navrh-atyp-a3d kap. 4, 7; nálezy kontroly rozdílu A3d): Hotovo v Editoru 2D
// bez změny nechá vazbu na obrys, počet lamel má horní mez.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-a3d 7';

function desk() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 750, depth: 600, plinth: 0, shelves: 0, doors: 0 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const top = [...c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  f.run('cabinet.addBentBoard', {
    cabinetId: cid,
    follow: { boardId: top.id, from: 0, to: 0, offset: 25 },
    ...{ z: 140, height: 585, thickness: 18, name: 'čelo' },
  });
  return { f, cid, c };
}

describe(`${P} – hranice A3d`, () => {
  it(`${P} bod 3: Hotovo v Editoru 2D bez úpravy dráhy nechá vazbu na obrys desky`, () => {
    const { f, cid, c } = desk();
    f.run('cabinet.editBentPath', { cabinetId: cid, id: 'o1' });
    f.run('cabinet.applyBentPath', { cabinetId: cid, id: 'o1' });
    expect(c().bentBoards![0]!.follow).toBeDefined();
  });

  it(`${P} bod 6: nesmyslná rozteč nebo počet lamel se odmítne (žádné desetitisíce těles)`, () => {
    const { f, cid, c } = desk();
    const host = { kind: 'bent', id: 'o1' };
    const tiny = f.editor.execute('cabinet.addSlats', {
      cabinetId: cid,
      host,
      layout: { kind: 'pitch', value: 0.1 },
    });
    expect(tiny.ok).toBe(false);
    const many = f.editor.execute('cabinet.addSlats', {
      cabinetId: cid,
      host,
      layout: { kind: 'count', value: 1e6 },
    });
    expect(many.ok).toBe(false);
    expect(c().slatClads).toBeUndefined();
  });
});
