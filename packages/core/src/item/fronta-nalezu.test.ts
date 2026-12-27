// Nálezy z fronty (docs/fronta-nalezu-2.md, 27. 12. 2026): předměty, značky a trubka šablony.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { tubeCrossing } from '../item-template/tube-crossing.ts';
import { evaluateTemplate } from '../item-template/evaluate-template.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { elementOutlines } from '../outline2d/index.ts';
import { fixture } from '../testing/fixture.ts';
import { worktopJunctionMarks } from '../worktop/index.ts';

const N = 'fronta-nalezu-2';
const at = (x: number, y: number, z = 0) => ({ x, y, z });
const part = (more: object) => ({ id: 'a', name: 'A', role: 'body', x: '0', y: '0', z: '0', ...more });
const template = (parts: object[], params: object[] = []) =>
  ({
    ...{ name: 'Zkouška', markPrefix: 'Z', params, parts },
    roles: [{ key: 'body', label: 'Těleso' }],
  }) as unknown as CustomTemplateDef;

describe(N, () => {
  it(`${N} PK-9: hláška nulového rozměru řekne, že díl jde vynechat podmínkou when`, () => {
    const body = part({ id: 'b', shape: { kind: 'box' }, dx: '100', dy: '100', dz: '100' });
    const box = (when?: string) =>
      template(
        [part({ shape: { kind: 'box' }, dx: 'h', dy: '100', dz: '100', ...(when && { when }) }), body],
        [{ key: 'h', label: 'Hák', unit: 'mm', default: 0, min: 0, max: 100 }],
      );
    expect(evaluateTemplate(box(), {}).issues[0]?.message).toMatch(/vynechat podmínkou when/);
    expect(evaluateTemplate(box('h > 0'), {}).issues).toEqual([]);
  });

  it(`${N} T2-1: trubka, která prochází sama sebou, je chyba; kruh, ohyb a přivařený konec projdou`, () => {
    const loop = [at(0, 0), at(400, 0), at(400, 300), at(200, 300), at(200, -200)];
    const tube = (path: object[]) => template([part({ shape: { kind: 'tube', d: 20, path } })]);
    expect(evaluateTemplate(tube(loop), {}).issues[0]?.message).toMatch(/prochází sama sebou – úseky 1 a 4/);
    expect(evaluateTemplate(tube(loop.slice(0, 4)), {}).issues).toEqual([]);
    // Stejná dráha o průměr výš se jen míjí.
    expect(tubeCrossing([...loop.slice(0, 3), at(200, 300, 25), at(200, -200, 25)], 10)).toBeNull();
    // Konec dosedne na vlastní nohu.
    expect(tubeCrossing([...loop.slice(0, 4), at(200, 0)], 10)).toBeNull();
    const ring = Array.from({ length: 25 }, (_, i) => {
      const f = (2 * Math.PI * i) / 24;
      return at(200 * Math.cos(f), 200 * Math.sin(f));
    });
    expect(tubeCrossing(ring, 10)).toBeNull();
    // Ohyb s poloměrem osy na mezi průřezu.
    const bend = Array.from({ length: 13 }, (_, i) => {
      const f = (Math.PI * i) / 12;
      return at(10 * Math.cos(f), 10 * Math.sin(f));
    });
    expect(tubeCrossing([at(10, -300), ...bend, at(-10, -300)], 10)).toBeNull();
  });

  it(`${N} T1-2: předmět ze dvou oddělených těles dá v dotazu obrysů obě`, () => {
    const f = fixture();
    const circle = (x: string) =>
      part({ id: `n${x}`, shape: { kind: 'tube', d: 40, path: [at(0, 0, 0), at(0, 0, 500)] }, x });
    const [id] = f.run('itemTemplate.create', { definition: template([circle('0'), circle('300')]) });
    const [item] = f.run('item.place', { storeyId: f.storeyId, template: id, point: vec(0, 0) }) as string[];
    const parts = elementOutlines(f.model, [item!], 'plan').elements[0]!.parts;
    expect(parts).toHaveLength(2);
    expect(parts[0]!.area).toBeCloseTo(parts[1]!.area, -1);
  });

  it(`${N} Z3-1: smazání typu předmětu uklidí i pracovní kresbu jeho značky`, () => {
    const f = fixture();
    const [id] = f.run('itemTemplate.create', {
      definition: template([part({ shape: { kind: 'box' }, dx: '9', dy: '9', dz: '9' })]),
    });
    const [item] = f.run('item.place', { storeyId: f.storeyId, template: id, point: vec(0, 0) }) as string[];
    const typeId = f.model.items[item!]!.typeId;
    const [blockId] = f.run('itemType.editSymbol', { typeId, detail: 'medium' }) as string[];
    f.run('item.delete', { itemIds: [item] });
    f.run('itemType.delete', { typeId });
    expect(f.model.blocks[blockId!]).toBeUndefined();
    const left = Object.values(f.model.drafts).filter(
      (d) => d.owner.kind === 'block' && d.owner.blockId === blockId,
    );
    expect(left).toEqual([]);
  });

  it(`${N} MS-1: značky spojů se u téže desky a modelu počítají jednou`, () => {
    const f = fixture();
    const size = { width: 600, height: 870, depth: 560 };
    const ids = [0, 600].flatMap(
      (x) => f.run('cabinet.create', { storeyId: f.storeyId, ...size, point: vec(x, 0) }) as string[],
    );
    const [w] = f.run('worktop.create', { cabinetIds: ids }) as string[];
    const top = f.model.worktops[w!]!;
    expect(worktopJunctionMarks(f.model, top)).toBe(worktopJunctionMarks(f.model, top));
  });
});
