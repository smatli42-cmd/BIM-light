// Revize 2026-12-29: příčka přidaná do přihrádky nebo z ní ubraná nesmí zahodit název a materiál dvířek.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'revize 2026-12-29 / název dvířek po změně příčky';

function cab(front: 'door' | 'doors') {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0) },
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, doors: 1 },
  });
  const cabinetId = id as string;
  const run = (name: string, p: object) => f.run(name, { cabinetId, ...p });
  run('cabinet.setSpace', { path: [], front });
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const doors = () =>
    c()
      .boards.filter((b) => b.role === 'door')
      .sort((a, b) => a.x - b.x || b.z - a.z);
  const names = () => doors().map((b) => b.name);
  const rename = (i: number, name: string) => run('cabinet.setBoard', { boardId: doors()[i]?.id, name });
  return { f, run, c, doors, names, rename };
}

describe(P, () => {
  it(`${P}: pojmenovaná dvířka si po rozdělení i sloučení nechají název a materiál`, () => {
    const t = cab('door');
    const materialId = Object.keys(t.f.model.materials)[0] as string;
    t.rename(0, 'Dvířka šatní skříně');
    t.run('cabinet.setBoard', { boardId: t.doors()[0]?.id, materialId });
    for (const dir of ['cols', 'rows']) {
      t.run('cabinet.splitSpace', { path: [], dir });
      expect(t.names()).toEqual(['Dvířka šatní skříně', 'Dvířka šatní skříně']);
      expect(t.doors().map((b) => b.materialId)).toEqual([materialId, materialId]);
      t.run('cabinet.mergeSpace', { path: [] });
      expect(new Set(t.names())).toEqual(new Set(['Dvířka šatní skříně']));
      expect(t.doors()[0]?.materialId).toBe(materialId);
    }
  });

  it(`${P}: pár dvířek se rozdělí i spojí se svými názvy vlevo a vpravo`, () => {
    const t = cab('doors');
    t.rename(0, 'Levé čelo');
    t.rename(1, 'Pravé čelo');
    t.run('cabinet.splitSpace', { path: [], dir: 'cols' });
    expect(t.names()).toEqual(['Levé čelo', 'Pravé čelo']);
    t.run('cabinet.mergeSpace', { path: [] });
    expect(t.names()).toEqual(['Levé čelo', 'Pravé čelo']);
  });

  it(`${P}: výchozí název se řídí tím, jestli jsou dvířka jedna, nebo pár`, () => {
    const t = cab('doors');
    expect(t.names()).toEqual(['dvířka levá', 'dvířka pravá']);
    t.run('cabinet.splitSpace', { path: [], dir: 'cols' });
    expect(t.names()).toEqual(['dvířka', 'dvířka']);
    const bar = t.c().boards.find((b) => b.gen?.startsWith('bar:'));
    t.run('cabinet.joinSpaces', { boardId: bar?.id });
    expect(t.names()).toEqual(['dvířka levá', 'dvířka pravá']);
  });
});
