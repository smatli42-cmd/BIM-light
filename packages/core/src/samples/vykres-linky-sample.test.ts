// Scéna vykres-linky (VK2712-1): linka je jedna sestava bez kolizí s hotovým výkresem kusu na jednom listu.
import { expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'fronta-nalezu VK2712-1 / ukázka vykres-linky';

it(`${P}: osm skříní v jedné sestavě do sebe nenaráží, výkres je celý na listu`, () => {
  const sample = findSample('vykres-linky');
  if (!sample) throw new Error('ukázka chybí');
  const m = buildSample(sample, sequentialIds());
  expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
  expect(Object.values(m.furnitureAssemblies).map((a) => a.memberIds.length)).toEqual([8]);
  const [sheet, ...rest] = Object.values(m.sheets);
  expect(rest).toEqual([]);
  expect(sheet?.drawings.map((d) => d.source.kind).sort()).toEqual(['section', 'section', 'section', 'section', 'view3d']); // prettier-ignore
});
