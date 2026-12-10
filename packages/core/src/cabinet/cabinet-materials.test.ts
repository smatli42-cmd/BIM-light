// Nábytek N1 – materiály skříně v celistvosti a v použití materiálu (kontrola rozdílu N1a: chybějící
// materiál se hlásí jednou, skříň brání smazání materiálu bez náhrady).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { materialUsage } from '../material/usage.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const N = 'navrh-nabytek N1 / materiály';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 800,
    height: 900,
    depth: 500,
    doors: 1,
  });
  return { f, c: () => f.model.cabinets[id as string] as Cabinet };
}

describe(N, () => {
  it(`${N} 1: chybějící materiál role se v kontrole celistvosti ohlásí jednou`, () => {
    const { f, c } = scene();
    const cab = c();
    const broken: Model = {
      ...f.model,
      cabinets: {
        [cab.id]: { ...cab, roles: { ...cab.roles, door: { ...cab.roles.door, materialId: 'nic' } } },
      },
    };
    const found = checkIntegrity(broken, { errorsOnly: true }).filter((i) =>
      JSON.stringify(i).includes('roles.door'),
    );
    expect(found).toHaveLength(1);
  });

  it(`${N} 2: materiál dvířek používá jedna skříň; smazat jde jen s náhradou, náhrada přepíše roli`, () => {
    const { f, c } = scene();
    const door = c().roles.door.materialId!;
    const carcass = c().roles.carcass.materialId!;
    expect(materialUsage(f.model, door)).toEqual({ elements: 1, types: 1 });
    expect(f.editor.execute('material.delete', { materialId: door }).ok).toBe(false);
    f.run('material.delete', { materialId: door, replacementId: carcass });
    expect(c().roles.door.materialId).toBe(carcass);
  });
});
