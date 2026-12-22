// Testovací scéna popisky nábytku v kolečku (docs/STAV-interier.md, „Popiska nábytku v kolečku“; zadání
// uživatele 2026-12-22): vymyšlená šatna a pokoj – popiska uvnitř kusu, venku s odkazovou čárou a venku
// s vypnutou čárou; skříně vložené na přeskáčku očísluje za sebou Popsat všechen nábytek (oddíl „Čísla za
// sebou“); natočená skříň, kuchyňka jako sestava, stůl s dalšími údaji; půdorys i pohled 1 : 50.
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
  c.run('label.add', { elementIds: [id], ...(sectionId && { sectionId }) })[0];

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

/** Popiska kusu v půdorysu (vytvoří ji Popsat všechen nábytek). */
const planLabel = (c: SampleContext, id: Id): Id | undefined =>
  Object.values(c.model.drafts).find(
    (d) => d.owner.kind === 'storey' && d.shape.kind === 'label' && d.shape.link?.elementId === id,
  )?.id;

/** Popisky tří stejných skříní: uvnitř, venku s čárou, venku bez čáry. */
function spread(c: SampleContext, ids: readonly Id[]) {
  const [, on, off] = ids.map((id) => planLabel(c, id));
  move(c, on, { x: 0, y: -1100 });
  move(c, off, { x: 300, y: -1100 });
  c.run('draft.update', { draftIds: [off], leader: false });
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
  title: 'Nábytek – popiska v kolečku, čísla skříní za sebou',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Skříně jsou vložené na přeskáčku a jedna je smazaná, Popsat všechen nábytek je očísloval za sebou: horní ' +
    'řada zleva tři stejné A01 a mělčí A02, kuchyňka u dolní stěny jako sestava A03, natočená skříň A04, stůl ' +
    'N01 s názvem a rozměry vedle kolečka; půdorys 1 : 50 a pohled „Pohled na skříně“. Zkus: smaž A02 a bez ' +
    'výběru klikni Popsat najednou › Přečíslovat nábytek – řada je zase bez mezer; přidej skříň a klikni Popsat ' +
    'všechen nábytek – dostane další volné číslo; přepiš označení na K1 – přečíslování ho nechá. Táhni kolečko ' +
    'ven ze skříně – čára se objeví, uvnitř zmizí; vyber popisku a v info boxu vypni Odkazová čára; posuň ' +
    'skříň – popiska jde s ní; v pohledu bez výběru klikni Popsat všechen nábytek.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    room(c);
    // Na přeskáčku: natočená, zkušební (smaže se), kuchyňka zprava, mělčí skříň a až pak šatní skříně.
    const turned = cabinet(c, vec(5300, 2900), 'Rohová skříň', { ...WARDROBE, width: 800, angle: 30 });
    const trial = cabinet(c, vec(3000, 2000), 'Zkušební skříň', { ...WARDROBE, width: 700 });
    const base = [1200, 1800].map((x) => cabinet(c, vec(x, 860), 'Spodní skříňka', { ...LOW, angle: 180 }));
    c.run('assembly.create', { memberIds: base, name: 'Kuchyňka' });
    cabinet(c, vec(3500, 3900), 'Mělčí skříň', { ...WARDROBE, width: 600, depth: 400, doors: 1 });
    const ids = [2500, 500, 1500].map((x) => cabinet(c, vec(x, 3700), 'Šatní skříň', WARDROBE));
    c.run('selection.delete', { cabinetIds: [trial] });
    const [table] = c.run('item.place', {
      template: 'table',
      storeyId: c.storeyId,
      point: vec(3900, 1500),
      params: { chairs: 0 },
    });
    c.run('label.addAll', { storeyId: c.storeyId });
    const row = [ids[1], ids[2], ids[0]] as Id[];
    spread(c, row);
    move(c, planLabel(c, turned), { x: -900, y: -500 });
    if (table) move(c, planLabel(c, table), { x: 1200, y: 800 });
    elevation(c, row);
    // Stůl ukazuje vedle kolečka i název a rozměry: vlastní typ popisky.
    const beside = ['{Název}', '{Rozměry}'].map((text) => ({ text, place: 'beside' }));
    const [typeId] = c.run('labelType.create', { name: 'Kolečko s údaji', rows: ['{Označení}', ...beside] });
    if (table) c.run('label.setType', { elementIds: [table], typeId });
  },
};
