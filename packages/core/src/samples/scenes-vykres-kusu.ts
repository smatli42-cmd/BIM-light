// Testovací scéna „výkres kusu“ (připomínka uživatele 2026-12-26): vymyšlený výdejní pult s lamelami a nástavcem stojí
// v místnosti šikmo a má samostatný výkres přímo z modelu, výkres části (jen nástavec) a list. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Úhel pultu v místnosti (stupně). */
const TURN = 30;

/** Pult 2000 × 700 se zaobleným rohem, lamelami na čele a nástavcem na desce; vrátí id. */
export function slattedCounter(c: SampleContext, point = vec(1500, 1500), rotation = TURN): string {
  const [id] = c.run('cabinet.createTop', {
    ...{ storeyId: c.storeyId, point, angle: rotation, elevation: 720, mark: 'V1', name: 'Výdejní pult' },
    contour: {
      points: [vec(0, 0), vec(1800, 0), vec(2000, 200), vec(2000, 700), vec(0, 700)],
      bulges: [0, 0.4142, 0, 0, 0],
    },
  });
  const add = (name: string, p: object) =>
    c.run('cabinet.addBoard', { cabinetId: id, role: 'carcass', thickness: 18, name, ...p });
  const boards = () => c.model.cabinets[id as string]?.boards ?? [];
  for (const x of [60, 1700])
    add('podpěra', { orientation: 'side', x, y: 80, z: -720, length: 560, width: 720 });
  add('čelo', { orientation: 'front', x: 60, y: 62, z: -620, length: 1658, width: 600 });
  const front = boards().find((b) => b.name === 'čelo')?.id;
  c.run('cabinet.addSlats', {
    ...{ cabinetId: id, host: { kind: 'board', id: front, face: 'front' }, template: 'lamela-27x13' },
    ...{ layout: { kind: 'pitch', value: 60, justify: 'center' }, name: 'lamely čela' },
  });
  const top = boards()[0]?.thickness ?? 38;
  for (const x of [200, 1182])
    add('nástavec bok', { orientation: 'side', x, y: 60, z: top, length: 240, width: 260 });
  add('nástavec deska', { orientation: 'flat', x: 180, y: 40, z: top + 260, length: 1040, width: 280 });
  return id as string;
}

/** Dílce nástavce pultu (výkres části). */
export const extensionBoards = (c: SampleContext, id: string): string[] =>
  (c.model.cabinets[id]?.boards ?? []).filter((b) => b.name?.startsWith('nástavec')).map((b) => b.id);

export const VYKRES_KUSU_SCENE: Sample = {
  key: 'vykres-kusu',
  title: 'Výkres kusu – šikmý pult s lamelami, výkres nástavce a list',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Výdejní pult V1 (vymyšlené rozměry) stojí v místnosti pootočený o 30° a je v modelu jen jednou. Výkres kusu má ' +
    'půdorys, čelo, bok zleva, svislý řez a 3D, všechno rovně podle pultu a bez okolí; druhý výkres ukazuje jen ' +
    'nástavec. Oba jsou v Projektu, v Pohledech i na listech. Zkus: posuň nebo otoč pult v místnosti – výkres ani kóty se nezmění; změň šířku ' +
    'dílce – výkres se překreslí. Založení: vyber kus › Nastavit nebo info box › Výkres kusu. AI: „udělej výkres ' +
    'pultu V1 a dej ho na list“ (pieceDrawing.create, organizer.addView, pieceDrawing.place).',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(0, 0), vec(5200, 0), vec(5200, 4200), vec(0, 4200)],
    });
    const id = slattedCounter(c);
    c.run('cabinet.create', {
      ...{ storeyId: c.storeyId, point: vec(300, 3400), mark: 'S1', name: 'Skříň vedle' },
      ...{ width: 900, height: 2000, depth: 500, doors: 2 },
    });
    const [whole] = c.run('pieceDrawing.create', {
      targetId: id,
      sides: ['top', 'front', 'left', 'section'],
      view3d: true,
    });
    c.run('organizer.addView', { source: { kind: 'pieceDrawing', id: whole } });
    c.run('pieceDrawing.place', { drawingId: whole });
    const [part] = c.run('pieceDrawing.create', {
      targetId: id,
      parts: [{ id, boards: extensionBoards(c, id) }],
      name: 'Nástavec pultu',
    });
    c.run('organizer.addView', { source: { kind: 'pieceDrawing', id: part } });
    c.run('pieceDrawing.place', { drawingId: part });
  },
};
