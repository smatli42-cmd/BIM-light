// navrh-skupina-sestava 3.1, 3.6 a Rozhodl Code 9 (pokyn uživatele 2026-12-21): kandidáti pro Přidat skříň do
// sestavy / Sloučit s jinou sestavou v editoru nábytku a pracovní deska jen v jedné nábytkové sestavě.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

interface Asm {
  id: string;
  name: string;
  joinCabinetIds: string[];
  joinAssemblyIds: string[];
}

const N = 'navrh-skupina-sestava';
const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

function scene() {
  const c = start();
  const cab = (x: number, y = 0) =>
    must(c.ai.call<string[]>('cabinet.create', { storeyId: c.storeyId, ...BOX, point: { x, y } })[0]);
  const assembly = (ids: string[], name: string) =>
    must(c.ai.call<string[]>('assembly.create', { memberIds: ids, name })[0]);
  const list = (name: string) => must(c.ai.call<Asm[]>('assembly.list').find((a) => a.name === name));
  return { c, cab, assembly, list };
}

describe(`${N} 3.6: kandidáti pro editor nábytku`, () => {
  it(`${N} 3.6: volné skříně od nejbližší, jiné sestavy na podlaží; společná deska volných skříní se nenabízí`, () => {
    const { c, cab, assembly, list } = scene();
    assembly([cab(0), cab(600)], 'L');
    assembly([cab(5000), cab(5600)], 'P');
    const [far, near] = [cab(3000), cab(1200)];
    const [w1, w2] = [cab(8000), cab(8600)];
    c.ai.call('worktop.create', { cabinetIds: [w1, w2] });
    const l = list('L');
    expect(l.joinCabinetIds).toEqual([near, far]);
    expect(l.joinAssemblyIds).toEqual([list('P').id]);
  });

  it(`${N} 3.6: skříň ve skupině se sestavě mimo skupinu nenabízí`, () => {
    const { c, cab, assembly, list } = scene();
    assembly([cab(0)], 'L');
    const inner = cab(1200);
    const wall = must(
      c.ai.call<string[]>('wall.chain', {
        storeyId: c.storeyId,
        typeId: c.typeId,
        points: [
          { x: 0, y: 1500 },
          { x: 3000, y: 1500 },
        ],
      })[0],
    );
    c.ai.call('group.create', { memberIds: [inner, wall], name: 'G' });
    expect(list('L').joinCabinetIds).toEqual([]);
  });
});

describe(`${N} Rozhodl Code 9: pracovní deska patří jedné nábytkové sestavě`, () => {
  it(`${N} Rozhodl Code 9: deska přes dvě sestavy nebo sestavu a volnou skříň se odmítne, v jedné sestavě projde`, () => {
    const { c, cab, assembly } = scene();
    const [a1, a2, b1, x] = [cab(0), cab(600), cab(1200), cab(1800)];
    assembly([a1, a2], 'L');
    assembly([b1], 'P');
    expect(() => c.ai.call('worktop.create', { cabinetIds: [a2, b1] })).toThrow(/jedné nábytkové sestavě/);
    expect(() => c.ai.call('worktop.create', { cabinetIds: [a2, x] })).toThrow(/volné skříně/);
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: [a1, a2] });
    expect(() => c.ai.call('worktop.update', { worktopId: wt, cabinetIds: [a1, a2, b1] })).toThrow(
      /jedné nábytkové sestavě/,
    );
  });
});
