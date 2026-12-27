// Pevné horní čelo dřezové skříňky (nález z náhledu linky 27. 12. 2026): ve 3D bylo šedé vedle hnědých čel.
import { expect, it } from 'vitest';
import { cabinetSolids3d } from '../solids-3d/cabinet-solids.ts';
import { fixture } from '../testing/fixture.ts';
import { boardMaterialId } from './materials.ts';

const N = 'nález linka-spotrebice 27. 12. 2026';

it(`${N}: pevné čelo před dřezem má materiál dvířek, vlastní materiál má přednost, dolištování zůstává`, () => {
  const f = fixture();
  const made = f.run('assembly.createRow', {
    ...{ kind: 'kitchen', storeyId: f.storeyId, point: { x: 0, y: 0 }, width: 2400, upper: false },
  });
  const id = made[2] as string;
  const c = () => f.model.cabinets[id]!;
  const top = () => c().boards.find((b) => b.role === 'filler')!;
  const door = c().roles.door!.materialId;
  expect(top().gen).toMatch(/^front:/);
  expect(boardMaterialId(c(), top())).toBe(door);
  const solid = cabinetSolids3d(f.model, c(), false, true).find((x) => x.elementId === top().id);
  expect(solid?.materialId).toBe(door);
  const own = c().roles.carcass!.materialId;
  expect(boardMaterialId(c(), { ...top(), materialId: own })).toBe(own);
  expect(boardMaterialId(c(), { ...top(), gen: 'filler:left' })).toBe(c().roles.filler!.materialId);
  expect(c().roles.filler!.materialId).not.toBe(door);
});
