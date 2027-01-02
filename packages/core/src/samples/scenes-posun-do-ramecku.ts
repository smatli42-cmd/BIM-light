// Testovací scéna – Kresba mimo rámeček výkresu (zkouška novinek 2027-01-02): dlouhý nízký dům a tři výkresy. Řez v rohu
// A3 po otočení přesáhne papír, na A2 vedle něj leží půdorys a na třetím se řez po otočení do rámečku nevejde. Míry vymyšlené.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

function longHouse(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(0, 6000), vec(18000, 6000), vec(18000, 0)],
    closed: true,
  });
  for (const x of [6000, 12000]) c.line(vec(x, 0), vec(x, 6000), { typeId: c.type('Zdivo 300') });
}

const cut = (c: SampleContext, name: string, y: number, scale: number): string => {
  const [sectionId = ''] = c.run('section.create', {
    ...{ name, start: vec(-500, y), end: vec(18500, y), direction: 'left' },
  });
  c.run('section.update', { sectionId, scale });
  return sectionId;
};

export const INTO_FRAME_SCENE: Sample = {
  key: 'posun-do-ramecku',
  title: 'Kresba mimo rámeček výkresu – Posunout do rámečku',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Dlouhý dům a tři výkresy. Zkus: Obsah › Výkresy › „Řez v rohu“ (A3), klikni na řez a stiskni R. Kresba přesáhne ' +
    'papír, nahoře se objeví upozornění s tlačítkem Posunout do rámečku; posune ji nejkratší cestou a Ctrl+Z ji vrátí. ' +
    'Na výkresu „Řez a půdorys“ (A2) udělej totéž: řez se vyhne půdorysu. Na výkresu „Velký řez“ se po R tlačítko ' +
    'nenabídne: otočený řez je vyšší než rámeček a program napíše, co s tím.',
  build(c) {
    longHouse(c);
    c.run('view.setScale', { viewId: c.viewId, scale: 100 });
    const long = cut(c, 'Řez A', 3000, 100);
    const big = cut(c, 'Řez B', 2000, 50);
    const sheet = (name: string, key: string) =>
      c.run('sheet.create', { name, format: { key, landscape: true } })[0] ?? '';
    const place = (sheetId: string, kind: string, id: string, x: number, y: number) =>
      c.run('sheet.place', { sheetId, source: { kind, id }, at: { x, y } });
    place(sheet('Řez v rohu', 'A3'), 'section', long, 130, 255);
    const both = sheet('Řez a půdorys', 'A2');
    place(both, 'section', long, 240, 375);
    place(both, 'storey', c.storeyId, 300, 220);
    place(sheet('Velký řez', 'A3'), 'section', big, 215, 190);
  },
};
