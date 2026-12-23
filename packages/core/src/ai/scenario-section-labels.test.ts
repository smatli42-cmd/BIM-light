// AI scénář popisek v řezech a pohledech (docs/navrh-editor-popisek.md 6 a P5): „zapni popisky oken v pohledu, popiš
// jen skříně vyšší než 2 m, přepiš označení a popisku odsuň“ – vše příkazy z registru, každý krok jedním Zpět.
import { expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Row {
  id?: string;
  elementId: string;
  target: string;
  rows: string[];
  moved?: boolean;
}

it('AI scénář / navrh-editor-popisek P5/7: popisky v pohledu, podmínka hromadného popsání, přepis označení', () => {
  const c = start();
  const walls = room(c);
  const call = <T>(name: string, p = {}) => c.ai.call<T>(name, p);
  const [win] = call<string[]>('window.place', {
    ...{ wallId: must(walls[3]), template: 'okno-1k', center: { x: 1500, y: 0 } },
  });
  const { storeyId } = c;
  const cabinet = (x: number, height: number) =>
    must(
      call<string[]>('cabinet.create', {
        ...{ storeyId, point: { x, y: 3500 }, width: 800, height, depth: 600, doors: 2 },
      })[0],
    );
  const [low, tall] = [cabinet(1500, 900), cabinet(3000, 2200)];
  const section = (params: object) => must(call<string[]>('section.create', params)[0]);
  const facade = section({
    ...{ kind: 'elevation', name: 'Pohled jižní', direction: 'left' },
    ...{ start: { x: -1000, y: -1500 }, end: { x: 7000, y: -1500 } },
  });
  const inside = section({
    ...{ kind: 'section', name: 'Řez A', direction: 'left' },
    ...{ start: { x: -1000, y: 2000 }, end: { x: 7000, y: 2000 } },
  });
  const labels = (sectionId: string) => call<Row[]>('label.list', { sectionId });

  // „V pohledu zapni popisky oken.“
  expect(labels(facade)).toEqual([]);
  call('display.setItems', { viewId: facade, items: { 'window.viewTag': { visible: true } } });
  expect(labels(facade)).toMatchObject([{ elementId: win, rows: ['O01'] }]);

  // „V řezu popiš jen skříně vyšší než dva metry.“ Podruhé už nic nepřibude.
  const where = [{ field: 'Výška', op: 'greater', value: 2000 }];
  expect(call<string[]>('label.addAll', { sectionId: inside, where })).toHaveLength(1);
  expect(call<string[]>('label.addAll', { sectionId: inside, where })).toHaveLength(0);
  const [label] = labels(inside);
  expect(label?.elementId).toBe(tall);

  // „Skříň bude K1, okno O11.“ Obsazené označení se odmítne.
  call('label.setMark', { labelId: must(label?.id), mark: 'K1' });
  call('label.setMark', { elementId: win, mark: 'O11' });
  expect(must(labels(inside)[0]).rows).toEqual(['K1']);
  expect(must(labels(facade)[0]).rows).toEqual(['O11']);
  expect(() => call('label.setMark', { elementId: low, mark: 'K1' })).toThrow();

  // „Popisku okna dej nad okno a zase zpátky.“
  call('label.move', { elementIds: [win], sectionId: facade, offset: { x: 0, y: 1500 } });
  expect(labels(facade)).toMatchObject([{ moved: true }]);
  call('label.move', { elementIds: [win], sectionId: facade, offset: null });
  expect(labels(facade)).toMatchObject([{ moved: false }]);
});
