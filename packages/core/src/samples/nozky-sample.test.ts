// Scéna soklu na nožkách (navrh-nozky, akceptační list 5–7): linka od stěny ke stěně, lišta u myčky přerušená.
import { expect, it } from 'vitest';
import { cabinetLegs } from '../cabinet/legs.ts';
import { plinthFindings } from '../furniture-assembly/plinth-legs.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-nozky 4 / 6, 7 / ukázka: lišta přerušená u myčky bez vratek, v rohu s kolmou linkou pokos, jediný nález je nožka před soklem', () => {
  const m = buildSample(findSample('nozky')!, sequentialIds());
  const cabs = Object.values(m.cabinets);
  const rails = cabs.filter((c) => c.shared).map((c) => c.boards.map((b) => [Math.round(b.length), b.miter]));
  expect(rails).toEqual([
    [
      [1200, undefined],
      [1270, { end: true }],
    ],
    [[1266, { start: true }]],
  ]);
  const n = (name: string) => cabs.filter((c) => c.name === name).map((c) => cabinetLegs(c)?.points.length);
  expect(n('Široká – 6 nožek')).toEqual([6]);
  expect(n('Spodní skříňka')).toEqual([4, 5]);
  expect(cabs.flatMap((c) => plinthFindings(m, c).map((x) => [c.name, x.code]))).toEqual([
    ['Nožka před soklem', 'leg-before-plinth'],
  ]);
  // Řez „Řez nožkami“ ukáže kótu rozsahu nastavení.
  const cut = Object.values(m.sections).find((x) => x.name === 'Řez nožkami')!;
  expect(JSON.stringify(drawSection(m, cut.id).primitives)).toContain('90–120');
  expect(checkIntegrity(m)).toEqual([]);
});
