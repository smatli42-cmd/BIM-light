// Testovací scéna atypu A3d (navrh-atyp-a3d kap. 7, STAV-nabytek-atyp.md A3d): vymyšlený „pult recepce“
// (rozměry jen pro ukázku) – pracovní deska z obrysu ve tvaru L se zaobleným rohem (A3b), pod ní ohýbaná deska
// podle obrysu desky (odsazení 25: rovně 550, oblouk R 1 000 / 90°, rovně 2 000; pás 140–725 nad podlahou)
// a lamelový obklad 27 × 13 po 40 na černém filcu. Jen příkazy z registru.
import { boardOutlineEdges } from '../cabinet/board-edges.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const Q = Math.tan(Math.PI / 8);

/** Pult 3 025 × 1 575 × 750 jen s pracovní deskou; vrátí id skříně a desky. */
export function counter(c: SampleContext): { id: Id; top: string } {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(400, 400),
    ...{ width: 3025, height: 750, depth: 1575, plinth: 0, shelves: 0, doors: 0 },
    mark: 'P1',
    name: 'Pult recepce',
  });
  const cid = id as Id;
  const boards = c.model.cabinets[cid]?.boards ?? [];
  const top = [...boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0];
  if (!top) throw new Error('pult bez horní desky');
  const rest = boards.filter((b) => b.id !== top.id).map((b) => b.id);
  if (rest.length) c.run('cabinet.deleteBoards', { cabinetId: cid, boardIds: rest });
  c.run('cabinet.setBoard', { cabinetId: cid, boardId: top.id, name: 'pracovní deska' });
  // Deska ve tvaru L: levé křídlo hloubky 600 dozadu, přední hrana obloukem R 1 025, vnitřní roh R 425.
  c.run('cabinet.setBoardOutline', {
    cabinetId: cid,
    boardId: top.id,
    contour: {
      points: [
        vec(0, 1575),
        vec(0, 1025),
        vec(1025, 0),
        vec(3025, 0),
        vec(3025, 600),
        vec(1025, 600),
        vec(600, 1025),
        vec(600, 1575),
      ],
      bulges: [0, Q, 0, 0, 0, -Q, 0, 0],
    },
  });
  return { id: cid, top: top.id };
}

export const ATYP_A3D_SCENE: Sample = {
  key: 'a3d',
  title: 'Atyp A3d – pult recepce: ohýbaná deska a lamely po oblouku',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'Pult recepce P1 (vymyšlené rozměry): pracovní deska ve tvaru L se zaobleným rohem, pod ní ohýbaná deska ' +
    'podle obrysu desky (25 mm za hranou) – rovně 550, oblouk R 1 000 / 90° z flexi MDF 2 × 9, rovně 2 000 ' +
    'z LTD; na ní 103 lamel 27 × 13 po 40 mm na černém filcu 9 mm. Zkus: vyber pult › Upravit v editoru › ' +
    'panel Ohýbané desky a lamely (bez výběru dílce): výpis kusů s R a délkami obou líců, volba Celý pás ' +
    'ohýbaný, rozmístění lamel (pevná rozteč / počet / největší rozteč). Pracovní deska › Upravit obrys… › ' +
    'změň oblouk – čelo i lamely jdou s ním.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-400, -600), vec(4200, -600), vec(4200, 2600), vec(-400, 2600)],
      closed: true,
    });
    const { id, top } = counter(c);
    const b = c.model.cabinets[id]?.boards.find((x) => x.id === top);
    const edges = b ? boardOutlineEdges(b) : [];
    const arc = edges.findIndex((e) => e.bulge > 0);
    const [o1] = c.run('cabinet.addBentBoard', {
      cabinetId: id,
      follow: { boardId: top, from: arc - 1, to: arc + 1, offset: 25 },
      z: 140,
      height: 585,
      thickness: 18,
      name: 'čelo pultu',
      bend: { kind: 'flexMdf', layers: 2 },
    });
    c.run('cabinet.addSlats', {
      cabinetId: id,
      host: { kind: 'bent', id: o1 },
      template: 'lamela-27x13',
      layout: { kind: 'pitch', value: 40, justify: 'center' },
      backing: { kind: 'felt', thickness: 9 },
      supply: { kind: 'panels', width: 600, length: 2400 },
      name: 'lamely čela',
    });
  },
};
