// Ukázka atyp-grafika (navrh-atyp-nabytek-2 kap. 5, akceptační list A6): odpad, logo a nápis na recepci.
import { expect, it } from 'vitest';
import { graphicProblem, graphicsOf } from '../cabinet/graphic.ts';
import { cabinetFittings } from '../cabinet/handles.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';

it(`${A6}: ukázka má řádky výpisu z akceptačního listu a žádnou chybu`, () => {
  const m = buildSample(findSample('atyp-grafika')!, sequentialIds());
  const names = Object.values(m.cabinets).flatMap((c) =>
    cabinetFittings(c, m)
      .map((r) => r.name)
      .filter((n) => n.startsWith('Grafika')),
  );
  expect(names).toContain('Grafika: čelo pultu, potisk, 600 × 200, logo.svg');
  expect(names.filter((n) => n.includes('gravura 0,5 mm'))).toHaveLength(3);
  expect(names.find((n) => n.includes('RECEPCE'))).toContain('frézování 3 mm');
  for (const c of Object.values(m.cabinets))
    for (const { b, f } of graphicsOf(c)) expect(graphicProblem(m, b, f.side, f.graphic)).toBeNull();
  expect(checkIntegrity(m)).toEqual([]);
});
