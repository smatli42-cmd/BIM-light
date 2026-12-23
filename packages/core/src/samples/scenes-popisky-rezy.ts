// Testovací scéna popisek v řezech a pohledech (docs/navrh-editor-popisek.md, etapa P5): vymyšlený domek s okny,
// dveřmi a skříněmi různé výšky, řez a pohled na fasádu s popiskami a výkres s oběma.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

function house(c: SampleContext) {
  const [south, , north, west] = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(8000, 0), vec(8000, 5000), vec(0, 5000)],
    closed: true,
  }) as [Id, Id, Id, Id];
  c.line(vec(5000, 0), vec(5000, 5000), { typeId: c.type('Příčka 125') });
  const put = (wallId: Id, template: string, x: number, y: number) =>
    c.run('window.place', { wallId, template, center: vec(x, y) })[0] as Id;
  put(south, 'okno-1k', 1100, 0);
  put(south, 'okno-1k', 2500, 0);
  const door = put(south, 'dvere-vchodove', 4100, 0);
  put(south, 'okno-2k', 6600, 0);
  put(north, 'okno-1k', 2500, 5000);
  put(west, 'okno-1k', 0, 1300);
  c.run('wallTag.tagAll', { viewId: c.viewId });
  return { door };
}

function furniture(c: SampleContext) {
  const cabinet = (name: string, x: number, width: number, height: number) =>
    c.run('cabinet.create', {
      ...{ storeyId: c.storeyId, point: vec(x, 4100), name, depth: 600, doors: 2 },
      ...{ width, height },
    })[0] as Id;
  const wardrobe = cabinet('Šatní skříň', 750, 900, 2300);
  cabinet('Komoda', 2000, 1000, 850);
  cabinet('Vysoká skříň', 3900, 700, 2150);
  cabinet('Nízká skříňka', 5250, 900, 720);
  cabinet('Knihovna', 6400, 1200, 2400);
  return wardrobe;
}

function drawings(c: SampleContext) {
  const make = (params: Record<string, unknown>) =>
    c.run('section.create', { ...params, scale: 50 })[0] as Id;
  // Pohledy na fasády má projekt od začátku, stačí jim měřítko.
  const facade = Object.values(c.model.sections).find((x) => x.name === 'Jižní')?.id ?? '';
  c.run('section.update', { sectionId: facade, scale: 50 });
  const inside = make({
    ...{ kind: 'section', name: 'Řez A', direction: 'left' },
    ...{ start: vec(-1000, 2500), end: vec(9000, 2500) },
  });
  const across = make({
    ...{ kind: 'section', name: 'Řez B', direction: 'left' },
    ...{ start: vec(2500, -1500), end: vec(2500, 6500) },
  });
  return { facade, inside, across };
}

export const LABEL_SECTIONS_SCENE: Sample = {
  key: 'popisky-rezy',
  title: 'Popisky v řezu a pohledu – okna, dveře, stěny, jen vysoké skříně',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Domek 8 × 5 m 1 : 50 s okny, dveřmi a pěti skříněmi, výkres „Řez a pohled s popiskami“. V Jižním pohledu a v řezech jsou ' +
    'popisky oken a dveří zapnuté; severní okno pohled nepopisuje, protože ho dům zakrývá. V Řezu A jsou popsané ' +
    'jen skříně vyšší než 2 m. Zkus: v pohledu odtáhni O01; dvojklikem na O02 přepiš označení; bez výběru v info ' +
    'boxu Popsat najednou › Popsat jen některý nábytek… › Výška je větší než 2000; v Řezu B zapni a vypni Stěny.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    if (project) c.run('view.setStyle', { viewId: c.viewId, styleId: project.id });
    const { door } = house(c);
    const wardrobe = furniture(c);
    const { facade, inside, across } = drawings(c);
    const openings = { 'window.viewTag': { visible: true }, 'door.viewTag': { visible: true } };
    c.run('display.setItems', { viewId: facade, items: openings });
    for (const viewId of [inside, across])
      c.run('display.setItems', { viewId, items: { ...openings, 'wall.sectionTag': { visible: true } } });
    c.run('label.addAll', { storeyId: c.storeyId });
    c.run('label.addAll', {
      sectionId: inside,
      where: [{ field: 'Výška', op: 'greater', value: 2000 }],
    });
    const [size] = c.run('labelType.create', {
      ...{ target: 'furniture', name: 'Označení a výška', shape: 'rect' },
      rows: ['{Označení}', 'v. {Výška}'],
    });
    c.run('label.setType', { elementIds: [wardrobe], typeId: size });
    c.run('label.move', { elementIds: [door], sectionId: facade, place: 'tag', offset: vec(0, 1700) });
    sheet(c, facade, inside);
  },
};

function sheet(c: SampleContext, facade: Id, inside: Id) {
  const [sheetId] = c.run('sheet.create', {
    name: 'Řez a pohled s popiskami',
    format: { key: 'A3', landscape: true },
  });
  const place = (id: Id, x: number, y: number) =>
    c.run('sheet.place', { sheetId, source: { kind: 'section', id }, at: vec(x, y) });
  place(facade, 150, 220);
  place(inside, 150, 110);
}
