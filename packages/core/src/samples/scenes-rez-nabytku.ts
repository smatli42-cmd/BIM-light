// Testovací scéna „řez nábytkem“ (připomínka uživatele 2026-12-27): vymyšlená šatní skříň s výsuvnou tyčí, policí v části
// šířky a zásuvkami. Poloha a směr řezu v editoru i ve výkresu kusu. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const REZ_NABYTKU_SCENE: Sample = {
  key: 'rez-nabytku',
  title: 'Řez nábytkem – kde je a kam se dívá',
  kind: 'scena',
  date: '2026-12-27',
  description:
    'Šatní skříň S1 (vymyšlené rozměry): vlevo výsuvná šatní tyč a police v části šířky, vpravo zásuvky. V editoru ' +
    '(dvojklik na skříň) je řez v čele i v půdorysu modrá značka: táhni ji, klikni na její šipku, nebo u velkého řezu ' +
    'použij Otočit směr a číslo od levého boku. Výkres kusu je v Projektu: v jeho čele a půdorysu jde stejně táhnout a ' +
    'otočit značka A. AI: „otoč řez skříně S1 doprava“ (cabinet.setEditorCut, pieceDrawing.setCut).',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(0, 0), vec(4200, 0), vec(4200, 3600), vec(0, 3600)],
    });
    const [cabinetId] = c.run('cabinet.create', {
      ...{ storeyId: c.storeyId, point: vec(1000, 2600), mark: 'S1', name: 'Šatní skříň' },
      ...{ width: 1800, height: 2200, depth: 600, doors: 0, shelves: 0 },
    });
    const inside = (kind: string, x: number, z: number) =>
      c.run('cabinet.addInside', { cabinetId, kind, point: { x, z } });
    inside('divider', 900, 1100);
    inside('railPullout', 450, 1900);
    inside('shortShelf', 250, 600);
    inside('fixedShelf', 1350, 900);
    c.run('cabinet.setSpace', { cabinetId, path: [1, 0], front: 'drawers', drawers: 3 });
    c.run('cabinet.setEditorCut', { cabinetId, at: 600 });
    const [id] = c.run('pieceDrawing.create', { targetId: cabinetId });
    c.run('organizer.addView', { source: { kind: 'pieceDrawing', id } });
  },
};
