// Testovací scéna k typům čar (úkol uživatele 2026-12-01, docs/katalog-typu-car.md): všechny typy čar
// z knihovny ve 2D kresbě pod sebou, místnost s oknem a dveřmi a řez (stopa roviny řezu čerchovaně
// s tlustými konci). Vzor čar je v mm na papíře, takže se při změně měřítka nemění na papíře.
import { vec } from '../geometry/index.ts';
import { LINE_TYPES } from '../line-type/library.ts';
import type { Sample } from './types.ts';

export const LINE_TYPES_SCENE: Sample = {
  key: 'typy-car',
  title: 'Typy čar podle ISO 128-20 a měřítko',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Nad místností jsou 2D čáry všech typů z knihovny, odshora: plná, čárkovaná, tečkovaná, čerchovaná, ' +
    'čárkovaná krátká, dlouhá a řídká, čerchovaná krátká, čerchovaná s čárkou, dvojčerchovaná; poslední ' +
    'je čerchovaná tlustým perem. Přes místnost vede Řez A (čerchovaná stopa, tlusté konce). Zkus: přepni ' +
    'měřítko dole 1:50 / 1:100 / 1:200 – na papíře mají čárky stále stejnou délku (v modelu se zkrátí ' +
    'nebo prodlouží), čáry začínají i končí čárkou. Přibliž – čárky rostou jako texty. Klikni na čáru: ' +
    'v info boxu Typ čáry ze seznamu s náhledem.',
  build(c) {
    const st = { storeyId: c.storeyId };
    c.run('view.setScale', { viewId: c.viewId, scale: 100 });
    const [w] = c.run('wall.chain', {
      ...st,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, 4000), vec(6000, 4000), vec(6000, 0)],
      closed: true,
    });
    if (w) c.run('opening.create', { wallId: w, offset: 1500, width: 1200, height: 1500, sill: 900 });
    LINE_TYPES.forEach((lineType, i) =>
      c.run('draft.create', {
        ...st,
        shape: { kind: 'line', a: vec(-3000, 5500 + i * 600), b: vec(9000, 5500 + i * 600) },
        lineType,
        pen: 1,
      }),
    );
    const y = 5500 + LINE_TYPES.length * 600;
    c.run('draft.create', {
      ...st,
      shape: { kind: 'line', a: vec(-3000, y), b: vec(9000, y) },
      lineType: 'dash-dot',
      pen: 5,
    });
    c.run('section.create', { start: vec(3000, -2000), end: vec(3000, 5000) });
  },
};
