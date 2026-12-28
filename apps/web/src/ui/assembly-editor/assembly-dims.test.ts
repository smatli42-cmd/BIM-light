// Řetěz šířek editoru sestavy (maketa A5d) u soklu na nožkách a linky do L (navrh-nozky 6 / 8).
import { buildSample, findSample, assemblyView, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { upperSpan, widthPts } from './assembly-dims.tsx';

const pts = (sample: string, name: string) => {
  const m = buildSample(findSample(sample)!, sequentialIds());
  const a = Object.values(m.furnitureAssemblies).find((x) => x.name === name)!;
  const p = widthPts(assemblyView(m, a));
  return p.slice(1).map((x, i) => x - p[i]!);
};

it('fronta-nalezu ZN2812-3: horní řada má celkovou šířku, jen když se liší od spodní', () => {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0]!;
  const made = s.run('assembly.createRow', { kind: 'kitchen', storeyId, point: { x: 0, y: 0 }, width: 2400 });
  if (!made.ok) throw new Error(made.error.message);
  const [id, , , , , up] = made.created;
  const span = () => upperSpan(assemblyView(s.model, s.model.furnitureAssemblies[id!]!));
  expect(span()).toBeNull();
  s.run('assembly.removeMember', { assemblyId: id, memberIds: [up] });
  expect(span()).toEqual([600, 2400]);
});

it('navrh-nozky 6 / 8: řetěz kót bere šířky skříněk na nožkách, ne délky soklu mezi myčkou', () => {
  expect(pts('nozky', 'Linka na nožkách')).toEqual([600, 600, 636, 900, 864]);
  expect(pts('nozky-2', 'Linka do L')).toEqual([900, 636, 900, 1100]);
  expect(pts('nozky-2', 'Ostrůvek')).toEqual([900, 900]);
});
