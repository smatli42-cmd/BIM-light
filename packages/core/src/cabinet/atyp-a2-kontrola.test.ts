// Nálezy kontroly rozdílu A2 (navrh-atyp-nabytek-2 kap. 5 A2; akceptační list docs/STAV-nabytek-atyp.md A2):
// zrcadlení zásuvek z polí čel, smazané čelo se nevrací, menší korpus hlídá čela, uložená tyč stojí,
// výsuvné tyče se nepřekrývají.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { FrontNode } from './front-grid.ts';
import { mirrorGen } from './mirror.ts';
import { cabinetRails } from './rails.ts';
import type { Cabinet, SpaceNode } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A2 (kontrola rozdílu)';

function cab(width = 1036) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width, height: 2000, depth: 600, plinth: 0, shelves: 0, doors: 1 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  return { f, id: cid, c };
}

describe(`${P}`, () => {
  it(`${P}: zrcadlení přepíše klíč korpusu zásuvky z pole čel na zrcadlené pole (žádné NaN)`, () => {
    const panel = { kind: 'panel' } as const;
    const spaces = panel as unknown as SpaceNode;
    const faces = {
      kind: 'split',
      dir: 'cols',
      sizes: [null, null],
      children: [panel, { kind: 'panel', front: 'drawers' }],
    } as unknown as FrontNode;
    expect(mirrorGen(spaces, 'drawer:f1:0:box', faces)).toBe('drawer:f0:0:box');
    expect(mirrorGen(spaces, 'drawer:fr:2:box', { kind: 'panel', front: 'drawers' } as FrontNode)).toBe(
      'drawer:fr:2:box',
    );
  });

  it(`${P}: smazané čelo se změnou velikosti jiného pole čel nevrátí`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.splitFront', { cabinetId: id, path: [], dir: 'rows', count: 2 });
    const top = c().boards.find((b) => b.gen === 'face:1:0')!;
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [top.id] });
    f.run('cabinet.setFrontSize', { cabinetId: id, path: [0], size: 800 });
    expect(c().boards.some((b) => b.gen === 'face:1:0')).toBe(false);
    // Rozdělení smazaného pole je nové pole – čela se objeví.
    f.run('cabinet.splitFront', { cabinetId: id, path: [1], dir: 'cols', count: 2 });
    expect(c().boards.some((b) => b.gen?.startsWith('face:1.0:'))).toBe(true);
  });

  it(`${P}: menší korpus, do kterého se pevná čela nevejdou, příkaz odmítne`, () => {
    const { f, id } = cab();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.splitFront', { cabinetId: id, path: [], dir: 'rows', count: 2 });
    f.run('cabinet.setFrontSize', { cabinetId: id, path: [0], size: 1900 });
    const r = f.editor.execute('cabinet.setCorpus', { cabinetId: id, height: 1900 });
    expect(r.ok).toBe(false);
  });

  it(`${P}: uložená tyč bez výšky se při posunu jiné tyče nepřesune`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ id: 't1', kind: 'fixed', z: 1900 }, { kind: 'fixed' }],
    });
    const z2 = cabinetRails(c())[1]!.z;
    const t2 = cabinetRails(c())[1]!.railId;
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [
        { id: 't1', kind: 'fixed', z: 1700 },
        { id: t2, kind: 'fixed' },
      ],
    });
    expect(cabinetRails(c())[1]!.z).toBe(z2);
  });

  it(`${P}: výsuvné tyče, které se do šířky přihrádky nevejdou vedle sebe, příkaz odmítne`, () => {
    const { f, id } = cab(240);
    const rails = [{ kind: 'pullout' }, { kind: 'pullout' }, { kind: 'pullout' }, { kind: 'pullout' }];
    const r = f.editor.execute('cabinet.setRails', { cabinetId: id, path: [], rails });
    expect(r.ok).toBe(false);
  });
});
