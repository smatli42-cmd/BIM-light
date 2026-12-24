// Testovací scéna „kreslo-usak“ (docs/STAV-tvary-3d.md J, P, L): čalouněné křeslo ušák z vlastní šablony ve dvou
// látkách v malém pokoji se dvěma stěnami. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { WING_CHAIR } from './item-template-usak.ts';
import type { Sample, SampleContext } from './types.ts';

/** Natočení, při kterém výchozí 3D pohled (od jihovýchodu) vidí křeslo zleva zepředu jako předloha (30° od osy). */
const LIKE_DRAWING = 67;

const material = (c: SampleContext, name: string, category: string, color: string) =>
  c.run('material.create', { name, category, color, hatchId: 'hatch.bez-srafy' })[0];

/** Dvě křesla: první jako na předloze, druhé čelem do pokoje (pro pohledy a řez) v jiné látce. */
function chairs(c: SampleContext) {
  const wood = material(c, 'Buk mořený', 'Dřevo', '#6b4a2f');
  const [template] = c.run('itemTemplate.create', { definition: WING_CHAIR });
  const type = (name: string, fabric: string | undefined) => {
    const [typeId] = c.run('itemType.create', { name, template });
    c.run('itemType.update', { typeId, materials: { fabric, wood } });
    return typeId;
  };
  const sand = type('Křeslo ušák – písková', material(c, 'Látka písková', 'Ostatní', '#b9a58c'));
  const green = type('Křeslo ušák – zelená', material(c, 'Látka zelená', 'Ostatní', '#6f8573'));
  const put = (typeId: string | undefined, x: number, y: number, rotation: number) =>
    c.run('item.place', { typeId, storeyId: c.storeyId, point: vec(x, y), rotation });
  put(sand, 800, 900, LIKE_DRAWING);
  put(green, 1900, 2400, 0);
}

/** Pohledy a řez zeleným křeslem: zepředu, z boku a středem. */
function views(c: SampleContext) {
  const add = (name: string, kind: string, start: [number, number], end: [number, number]) =>
    c.run('section.create', {
      ...{ start: vec(...start), end: vec(...end), direction: 'left', kind, name },
      ...{ scale: 20, range: { bottom: -150, top: 1250 }, depth: 1200 },
    });
  add('Křeslo zepředu', 'elevation', [1300, 1450], [2500, 1450]);
  add('Křeslo z boku', 'elevation', [2550, 1450], [2550, 2700]);
  add('Řez křeslem', 'section', [1900, 1450], [1900, 2700]);
  const project = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt');
  if (project)
    for (const s of Object.values(c.model.sections))
      c.run('section.update', { sectionId: s.id, styleId: project.id });
  c.run('view.setMany', { viewIds: [c.viewId], scale: 50 });
  c.run('view.setDetail', { viewId: c.viewId, detail: 'medium' });
}

export const WING_CHAIR_SCENE: Sample = {
  key: 'kreslo-usak',
  title: 'Křeslo ušák – měkké čalounění z vlastní šablony',
  kind: 'scena',
  date: '2026-12-24',
  description:
    'Čalouněné křeslo ušák 880 × 800 × 1050 (sed 430), celé z jazyka šablon. Boky s područkami, uši a záda jsou ' +
    'jedno těleso se spoji zaoblenými poloměrem 24 mm, po hranách vede lem a přes opěrák šev. Zkus: klikni na křeslo ' +
    'a změň šířku, výšku, výšku područek nebo průměr lemu (0 = bez lemu). V Obsahu je zelené křeslo zepředu, z boku ' +
    'a v řezu; lem se v jemné podrobnosti kreslí obrysem, ve střední jednou čarou a v hrubé vůbec.',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('SDK příčka 100') },
      points: [vec(2900, 2600), vec(200, 2600), vec(200, 0)],
    });
    c.run('slab.create', {
      ...{ storeyId: c.storeyId, typeId: c.slabType('Podlaha anhydrit 150') },
      outline: [vec(300, 0), vec(2900, 0), vec(2900, 2500), vec(300, 2500)],
    });
    chairs(c);
    views(c);
    const [viewId] = Object.keys(c.model.views3d);
    const sectionBox = { min: { x: 150, y: -50, z: -200 }, max: { x: 2950, y: 2650, z: 1600 } };
    c.run('view3d.setSectionBox', { viewId, sectionBox });
  },
};
