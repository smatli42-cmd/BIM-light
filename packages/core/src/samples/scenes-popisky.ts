// Testovací scéna editoru popisek (docs/navrh-editor-popisek.md, P1 a P2; schváleno 2026-12-22): vymyšlená
// ložnice a pokoj 1 : 50 – výchozí kolečko uvnitř a venku s čárou, vypnutá čára u jednoho kusu, vlastní typy
// (kolečko a rozměr, text s čarou, rámeček, řádek „mat.:“ u kusu s materiálem i bez něj), dlouhé označení v oválu.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

function cabinet(c: SampleContext, point: Vec2, name: string, p: Record<string, unknown>): Id {
  const box = { plinth: 80, shelves: 2, doors: 2, ...p };
  return c.run('cabinet.create', { storeyId: c.storeyId, point, name, ...box })[0] as Id;
}

const item = (c: SampleContext, template: string, point: Vec2, rotation = 0, params = {}): Id =>
  c.run('item.place', { template, storeyId: c.storeyId, point, rotation, params })[0] as Id;

function rooms(c: SampleContext) {
  const typeId = c.type('Zdivo 300');
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId,
    points: [vec(0, 0), vec(9400, 0), vec(9400, 4200), vec(0, 4200)],
    closed: true,
  });
  c.line(vec(4650, 0), vec(4650, 4200));
  for (const [x, number, name] of [
    [2300, '104', 'Ložnice'],
    [7000, '105', 'Pokoj'],
  ] as const) {
    const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: vec(x, 1900) });
    c.run('room.update', { roomId, number, name });
  }
}

/** Ložnice: šatní skříň, komoda, dva stejné noční stolky a postel. */
function bedroom(c: SampleContext) {
  const wardrobe = cabinet(c, vec(450, 3300), 'Šatní skříň', { width: 1800, height: 2400, depth: 600 });
  const chest = cabinet(c, vec(2850, 3450), 'Komoda', { width: 1200, height: 900, depth: 450 });
  const night = { width: 450, height: 500, depth: 400, plinth: 0, shelves: 1, doors: 1, angle: 180 };
  // Čelem do místnosti: počátek otočené skříně je její pravý přední roh.
  const tables = [1280, 3570].map((x) => cabinet(c, vec(x, 700), 'Noční stolek', night));
  item(c, 'bed', vec(2200, 300), 180);
  return { wardrobe, chest, tables };
}

/** Pokoj: knihovna, skříňka pod TV, vysoká skříň s dlouhým označením a stůl. */
function living(c: SampleContext) {
  const shelf = cabinet(c, vec(5000, 3500), 'Knihovna', { width: 1600, height: 2200, depth: 400 });
  const tv = cabinet(c, vec(7200, 3500), 'Skříňka pod TV', { width: 1500, height: 500, depth: 400 });
  const tall = cabinet(c, vec(9000, 900), 'Vysoká skříň', {
    width: 700,
    height: 2200,
    depth: 600,
    angle: 180,
  });
  c.run('furniture.setMark', { elementId: tall, mark: 'A05.12' });
  const table = item(c, 'table', vec(6500, 1700), 0, { chairs: 0 });
  return { shelf, tv, tall, table };
}

function elevation(c: SampleContext, ids: readonly Id[]) {
  const [sectionId] = c.run('section.create', {
    start: vec(400, 2600),
    end: vec(4300, 2600),
    direction: 'left',
    kind: 'elevation',
    name: 'Pohled na skříně – ložnice',
    scale: 50,
  });
  c.run('label.add', { elementIds: ids, sectionId });
}

/** Vlastní typy popisek a kusy, které je dostanou. */
function types(c: SampleContext, p: { shelf: Id; tv: Id; table: Id; chest: Id }) {
  const make = (params: Record<string, unknown>) => c.run('labelType.create', params)[0] as Id;
  const material = make({
    name: 'Kolečko a materiál',
    rows: ['{Označení}', { parts: [{ field: 'material', prefix: 'mat.: ' }] }],
  });
  const frame = make({
    name: 'Rámeček a rozměry',
    shape: 'rect',
    rows: ['{Označení}', '{Šířka} × {Hloubka}'],
  });
  c.run('label.setType', { elementIds: [p.shelf], typeId: material });
  c.run('label.setType', { elementIds: [p.tv], typeId: frame });
  c.run('label.setType', { elementIds: [p.table], typeId: 'label-furniture-text' });
}

export const LABEL_EDITOR_SCENE: Sample = {
  key: 'popisky',
  title: 'Popisky nábytku – typy, řádky, tvary a velikost v Editoru typů',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Ložnice a pokoj 1 : 50 s nábytkem a pohled na skříně. Skoro všechny popisky mají výchozí typ Kolečko; ' +
    'knihovna má pod kolečkem materiál, skříňka pod TV rámeček s rozměry, stůl text s čarou. Komoda je ' +
    'odtažená a dostala čáru, u pravého nočního stolku je čára vypnutá, A05.12 je dlouhé označení v oválu. ' +
    'Zkus: klikni na kolečko A01 › Upravit typ… › druhý řádek Šířka × Hloubka, velikost 10 mm – změní se ' +
    'všechny popisky typu; v náhledu popisku odtáhni ze skříně; jen u jedné popisky vyber jiný typ.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    rooms(c);
    const bed = bedroom(c);
    const liv = living(c);
    c.run('label.addAll', { storeyId: c.storeyId, target: 'furniture' });
    elevation(c, [bed.wardrobe, bed.chest]);
    types(c, { ...liv, chest: bed.chest });
    const at = (id: Id, x: number, y: number) =>
      c.run('label.move', {
        labelIds: Object.values(c.model.drafts).flatMap((d) =>
          d.owner.kind === 'storey' && d.shape.kind === 'label' && d.shape.link?.elementId === id
            ? [d.id]
            : [],
        ),
        offset: { x, y },
      });
    at(bed.chest, -250, -750);
    at(bed.tables[1] as Id, 650, 500);
    c.run('label.setLeader', { elementIds: [bed.tables[1]], leader: 'off' });
    at(liv.table, 1300, -900);
  },
};
