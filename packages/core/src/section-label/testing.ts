// Společná scéna testů popisek v řezech a pohledech: vymyšlený domek 6 × 4 m, na jihu dvě okna, dveře a před severní
// stěnou uvnitř skříně; pohled z jihu a řez napříč.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

export const ON = {
  'window.viewTag': { visible: true },
  'door.viewTag': { visible: true },
  'wall.sectionTag': { visible: true },
};

export function house() {
  const f = fixture();
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
  const walls = f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    points: [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)],
    closed: true,
  }) as Id[];
  const [south, , north] = walls as [Id, Id, Id, Id];
  const fill = (wallId: Id, template: string, x: number, y: number) =>
    f.run('window.place', { wallId, template, center: vec(x, y) })[0] as Id;
  const w1 = fill(south, 'okno-1k', 1200, 0);
  const w2 = fill(south, 'okno-1k', 2600, 0);
  const door = fill(south, 'dvere-1k', 4800, 0);
  const inner = fill(north, 'okno-1k', 2600, 4000);
  const section = (params: Record<string, unknown>) => f.run('section.create', params)[0] as Id;
  // Pohled z jihu na sever.
  const facade = section({
    ...{ kind: 'elevation', name: 'Pohled jižní', direction: 'left' },
    ...{ start: vec(-1000, -1500), end: vec(7000, -1500) },
  });
  // Řez napříč okny O02 a severním oknem.
  const cut = section({
    ...{ kind: 'section', name: 'Řez A', direction: 'left' },
    ...{ start: vec(2600, -1500), end: vec(2600, 5500) },
  });
  const show = (id: Id, items: Record<string, unknown> = ON) =>
    f.run('display.setItems', { viewId: id, items });
  return { f, walls, south, north, w1, w2, door, inner, facade, cut, show };
}

export const prims = (f: Fixture, sectionId: Id, elementId?: Id): readonly Primitive[] =>
  drawSection(f.model, sectionId).primitives.filter((p) => !elementId || p.source.elementId === elementId);

/** Texty výkresu (jednoho prvku) bez výškových úrovní. */
export const texts = (f: Fixture, sectionId: Id, elementId?: Id): string[] =>
  prims(f, sectionId, elementId).flatMap((p) => (p.kind === 'text' && p.source.elementId ? [p.text] : []));
