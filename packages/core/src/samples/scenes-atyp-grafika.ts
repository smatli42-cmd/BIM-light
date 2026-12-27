// Testovací scéna „grafika na dílci“ (navrh-atyp-nabytek-2 3.12, atyp A6): vymyšlená skříňka na tříděný odpad
// s vygravírovanými piktogramy a pult recepce s potištěným logem a frézovaným nápisem. Logo je vlastní kresba
// neexistující firmy. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Logo vymyšlené firmy Lístek 600 × 200: list v kruhu a dva pruhy. */
const LEAF_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200">
<circle cx="100" cy="100" r="100" fill="#2f6f4f"/>
<path d="M50 140C50 80 90 50 150 50C150 110 120 145 72 142Z" fill="#f3efe4"/>
<path d="M56 150L112 90L118 96L62 156Z" fill="#2f6f4f"/>
<rect x="240" y="55" width="360" height="40" rx="20" fill="#2f6f4f"/>
<rect x="240" y="115" width="240" height="26" rx="13" fill="#c98b3c"/>
</svg>`;

const board = (c: SampleContext, id: Id, test: (name: string) => boolean) =>
  (c.model.cabinets[id]?.boards ?? []).filter((b) => test(b.name)).map((b) => b.id);

/** Skříňka se třemi vysokými zásuvkami na odpad; vrátí id. */
function bins(c: SampleContext): Id {
  const [id] = c.run('cabinet.create', {
    ...{ storeyId: c.storeyId, point: vec(300, 300), width: 1200, height: 720, depth: 560, plinth: 100 },
    ...{ mark: 'O1', name: 'Skříňka na tříděný odpad' },
  });
  const cabinetId = id as Id;
  c.run('cabinet.splitSpace', { cabinetId, path: [], dir: 'cols', count: 3 });
  for (const i of [0, 1, 2])
    c.run('cabinet.setSpace', { cabinetId, path: [i], front: 'drawers', drawers: 1 });
  const fronts = board(c, cabinetId, (n) => n.startsWith('čelo zásuvky'));
  for (const [i, symbol] of (['plast', 'papir', 'bio'] as const).entries())
    c.run('cabinet.addGraphic', {
      ...{ cabinetId, host: fronts[i], symbol, technique: 'engrave', depth: 0.5, height: 140 },
      ...{ centerX: 0, centerY: 0 },
    });
  return cabinetId;
}

/** Pult recepce s logem a nápisem; vrátí id. */
function reception(c: SampleContext): Id {
  const p = {
    template: 'counter',
    storeyId: c.storeyId,
    point: vec(2200, 1500),
    mark: 'P1',
    name: 'Recepce',
  };
  const cabinetId = c.run('cabinet.createFromTemplate', p)[0] as Id;
  const [host] = board(c, cabinetId, (n) => n === 'čelní deska');
  c.run('cabinet.setBoard', { cabinetId, boardId: host, name: 'čelo pultu' });
  c.run('asset.add', { name: 'logo.svg', data: LEAF_LOGO });
  const assetId = Object.keys(c.model.assets).at(-1);
  c.run('cabinet.addGraphic', {
    ...{ cabinetId, host, assetId, technique: 'print', width: 600, centerX: 0, top: 260 },
  });
  c.run('cabinet.addGraphic', {
    ...{ cabinetId, host, text: 'RECEPCE', technique: 'mill', height: 80, depth: 3, centerX: 0, top: 560 },
  });
  return cabinetId;
}

export const ATYP_GRAFIKA_SCENE: Sample = {
  key: 'atyp-grafika',
  title: 'Atyp A6 – grafika na dílci: tříděný odpad, logo a nápis na recepci',
  kind: 'scena',
  date: '2026-12-27',
  description:
    'Skříňka O1 (vymyšlené rozměry) má na čelech tří zásuvek vygravírované piktogramy plast, papír a bio. Pult recepce ' +
    'P1 má na čele potištěné logo 600 × 200 (vymyšlené, soubor logo.svg) a frézovaný nápis RECEPCE. Oba mají výkres ' +
    'kusu: grafika je v něm obrysem. Zkus: dvojklik na skříňku › klik na piktogram › táhni ho, chytne se středu čela; ' +
    'v Nastavit změň provedení nebo kótu od hrany. Nová grafika: Přidat › Grafika › dlaždice › klik na plochu. AI: ' +
    '„dej na čelo zásuvky piktogram sklo, gravura, výška 120“ (cabinet.addGraphic, cabinet.graphics).',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(0, 0), vec(5200, 0), vec(5200, 4200), vec(0, 4200)],
    });
    for (const targetId of [bins(c), reception(c)])
      c.run('pieceDrawing.create', {
        targetId,
        sides: ['top', 'front', 'back', 'left'],
        view3d: true,
      });
  },
};
