// Testovací scéna E4a–c (navrh-editor-skrine 7.2 body 1–3): předsíň – šatní deska na stěnu se zrcadlem,
// háčky, věšákovou lištou a poličkou, plovoucí police a dlouhá police na konzolích (hláška průhybu), regál
// bez zad se skleněnou policí a vitrína s rámovými a celoskleněnými dvířky; pohled na stěnu. Jen příkazy
// z registru, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Skříň zády ke stěně u bodu (bod = střed šířky) ze šablony. */
function at(c: SampleContext, p: Vec2, size: [number, number, number], mark: string, template?: string): Id {
  const wall = wallNear(c.model, c.storeyId, p, 1000);
  if (!wall) throw new Error('Scéna police: chybí stěna');
  const [width, height, depth] = size;
  // Police je nižší než nejmenší korpus – rozměry pak dá šablona (poloha u stěny zůstane).
  const h = Math.max(100, height);
  const [id] = c.run('cabinet.create', { wallId: wall.id, point: p, width, height: h, depth, mark });
  if (template) c.run('cabinet.fromTemplate', { cabinetId: id, template });
  return id as Id;
}

/** Vitrína: vlevo rámová dvířka (vlysy 50 / 90, satinato), vpravo celoskleněná. */
function vitrine(c: SampleContext): void {
  const vit = at(c, vec(5350, 2600), [900, 1900, 400], 'V1');
  c.run('cabinet.update', { cabinetId: vit, name: 'Vitrína' });
  c.run('cabinet.splitSpace', { cabinetId: vit, path: [], dir: 'cols' });
  c.run('cabinet.setSpace', { cabinetId: vit, path: [0], front: 'door', hinge: 'left', shelves: 3 });
  c.run('cabinet.setSpace', { cabinetId: vit, path: [1], front: 'door', hinge: 'right', shelves: 3 });
  c.run('cabinet.setGlazing', {
    cabinetId: vit,
    path: [0],
    kind: 'frame',
    stile: 50,
    rail: 90,
    glass: 'satin',
  });
  c.run('cabinet.setGlazing', { cabinetId: vit, path: [1], kind: 'frameless' });
}

export const SHELVES_SCENE: Sample = {
  key: 'police',
  title: 'Police, šatní deska a prosklená dvířka E4a–c – předsíň se zrcadlem, háčky a vitrínou',
  kind: 'scena',
  date: '2026-12-13',
  description:
    'Předsíň: šatní deska P1 na stěně se zrcadlem (úchyty), třemi háčky, věšákovou lištou a poličkou na ' +
    'konzolích; plovoucí police P2 35 mm na skrytých trnech; police P3 1 300 mm jen na dvou konzolích – ' +
    'v editoru hláška průhybu (přidej konzoli, zmizí). Regál R1 bez zad má dno, strop i police do plné ' +
    'hloubky a skleněnou polici. Vitrína V1: vlevo rámová dvířka (svislé vlysy 50, vodorovné 90, sklo ' +
    'satinato), vpravo celoskleněná dvířka 6 mm. Zkus: otevři editor P1 a táhni háčky nebo zrcadlo (střed ' +
    'desky, hrany, Alt = volně); u vitríny změň šířku vlysů; Pohled Předsíň ukáže sklo a zrcadlo značkou, ' +
    '&3d sklo průhledně. Funkce za přepínačem ?flags=e4abc.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(6000, 0), vec(6000, 3000), vec(0, 3000)],
      closed: true,
    });
    // Líc horní stěny y = 2700.
    const panel = at(c, vec(800, 2600), [1000, 1700, 268], 'P1', 'wall-panel');
    c.run('cabinet.addFitting', {
      cabinetId: panel,
      kind: 'hangerRail',
      host: 'd1',
      length: 380,
      z: 1000,
      x: 60,
    });
    at(c, vec(2000, 2600), [800, 35, 220], 'P2', 'shelf-floating');
    const long = at(c, vec(3100, 2600), [1300, 18, 250], 'P3', 'shelf-wall');
    c.run('cabinet.setBoard', { cabinetId: long, boardId: 'd1', length: 1300 });
    c.run('cabinet.updateFitting', { cabinetId: long, fittingId: 'k1', count: 2 });
    const rack = at(c, vec(4300, 2600), [800, 1200, 300], 'R1', 'open-back');
    const shelf = c.model.cabinets[rack]?.boards.find((b) => b.role === 'shelfAdjustable');
    if (shelf) c.run('cabinet.setBoard', { cabinetId: rack, boardId: shelf.id, role: 'glass', thickness: 8 });
    vitrine(c);
    c.run('section.create', {
      start: vec(100, 1500),
      end: vec(5900, 1500),
      direction: 'left',
      kind: 'elevation',
      name: 'Předsíň',
    });
    c.run('section.create', {
      start: vec(5150, 1800),
      end: vec(5150, 2900),
      direction: 'left',
      name: 'Řez vitrínou',
    });
  },
};
