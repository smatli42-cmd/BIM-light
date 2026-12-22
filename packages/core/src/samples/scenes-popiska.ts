// Testovací scéna popisky nábytku v kolečku (docs/STAV-interier.md, „Popiska nábytku v kolečku“; zadání
// uživatele 2026-12-22): vymyšlená šatna a pokoj – popiska uvnitř kusu, venku s odkazovou čárou a venku
// s vypnutou čárou; natočená skříň, kuchyňka jako sestava, stůl s dalšími údaji; půdorys i pohled 1 : 50.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const WARDROBE = { width: 900, height: 2200, depth: 600, plinth: 80, shelves: 3, doors: 2 };
const LOW = { width: 600, height: 870, depth: 560, plinth: 100, doors: 1, shelves: 1 };

function cabinet(c: SampleContext, point: Vec2, name: string, p: Record<string, unknown>): Id {
  return c.run('cabinet.create', { storeyId: c.storeyId, point, name, ...p })[0] as Id;
}

/** Posune kolečko popisky o vektor (v půdorysu x, y; v pohledu výška = z). */
const move = (c: SampleContext, id: Id | undefined, v: { x: number; y: number; z?: number }) =>
  id && c.run('selection.move', { draftIds: [id], vector: v });

const label = (c: SampleContext, id: Id, sectionId?: Id): Id | undefined =>
  c.run('furnitureLabel.add', { elementIds: [id], ...(sectionId && { sectionId }) })[0];

function room(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(7000, 0), vec(7000, 4600), vec(0, 4600)],
    closed: true,
  });
  const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: vec(3000, 1900) });
  c.run('room.update', { roomId, number: '101', name: 'Pokoj' });
}

/** Tři stejné skříně u horní stěny: popiska uvnitř, venku s čárou, venku bez čáry. */
function wardrobes(c: SampleContext): Id[] {
  const ids = [500, 1500, 2500].map((x) => cabinet(c, vec(x, 3700), 'Šatní skříň', WARDROBE));
  const labels = ids.map((id) => label(c, id));
  move(c, labels[1], { x: 0, y: -1100 });
  move(c, labels[2], { x: 300, y: -1100 });
  c.run('draft.update', { draftIds: [labels[2]], leader: false });
  return ids;
}

/** Pohled na skříně 1 : 50: popiska na středu, odtažená nad skříň s čárou a bez čáry. */
function elevation(c: SampleContext, ids: readonly Id[]) {
  const [sectionId] = c.run('section.create', {
    start: vec(200, 2700),
    end: vec(6800, 2700),
    direction: 'left',
    kind: 'elevation',
    name: 'Pohled na skříně',
    scale: 50,
  });
  const labels = ids.map((id) => label(c, id, sectionId));
  move(c, labels[1], { x: 0, y: 0, z: 1500 });
  move(c, labels[2], { x: 0, y: 0, z: 1500 });
  c.run('draft.update', { draftIds: [labels[2]], leader: false });
}

export const FURNITURE_TAG_SCENE: Sample = {
  key: 'popiska-nabytku',
  title: 'Nábytek – popiska v kolečku, odkazová čára sama po odtažení',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Tři stejné skříně A01: popiska uvnitř, venku s odkazovou čárou a venku s vypnutou čárou; natočená skříň ' +
    'A02, kuchyňka jako sestava A04 a stůl N01 s názvem a rozměry vedle kolečka; půdorys 1 : 50 a pohled ' +
    '„Pohled na skříně“. Zkus: táhni kolečko ven ze skříně – čára se objeví, uvnitř zmizí; vyber popisku ' +
    '(i víc se Shiftem) a v info boxu vypni Odkazová čára; posuň skříň – popiska jde s ní; změň označení – ' +
    'text i velikost kolečka se upraví; v pohledu bez výběru klikni Popsat najednou › Popsat všechen nábytek.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    room(c);
    const ids = wardrobes(c);
    const turned = cabinet(c, vec(5300, 3300), 'Rohová skříň', { ...WARDROBE, width: 800, angle: 30 });
    move(c, label(c, turned), { x: -900, y: -500 });
    const base = [600, 1200].map((x) => cabinet(c, vec(x, 400), 'Spodní skříňka', LOW));
    c.run('assembly.create', { memberIds: base, name: 'Kuchyňka' });
    c.run('furnitureLabel.add', { elementIds: base });
    const [table] = c.run('item.place', {
      template: 'table',
      storeyId: c.storeyId,
      point: vec(3900, 1500),
      params: { chairs: 0 },
    });
    if (table) {
      const l = label(c, table);
      move(c, l, { x: 1200, y: 800 });
      c.run('draft.update', { draftIds: [l], link: { elementId: table, fields: ['mark', 'name', 'size'] } });
    }
    elevation(c, ids);
  },
};
