// Testovací scéna k připomínce uživatele 2026-12-01 (nástroj kreslení zůstával aktivní ve 3D): místnost se
// stěnami a deskou, ve 3D se zkouší přepnutí nástroje na Výběr. Vymyšlený domek. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const TOOL_3D_SCENE: Sample = {
  key: 'nastroj-3d',
  title: 'Nástroj ve 3D okně (přepne na Výběr)',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Zvol nástroj Stěna (W) a otevři 3D vedle půdorysu (Shift+F4). Klikni ve 3D na desku: nástroj se přepne ' +
    'na Výběr, deska se vybere a info box ukáže její vlastnosti. Stěna, Deska, Okno… jsou v paletě zašedlé ' +
    '(„ve 3D zatím nejde“), Trám jde. Klikni zpět do půdorysu: vrátí se nástroj Stěna.',
  build(c) {
    c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(6000, 4000),
    });
    const rect = { a: vec(0, 0), b: vec(6000, 4000) };
    c.run('slab.create', { storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250'), rect, topOffset: 3000 });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(6300, 0), b: vec(9000, 4000) },
    });
  },
};
