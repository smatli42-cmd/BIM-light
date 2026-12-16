// AI scénář: pravidla přepsaného textu kóty 2D (standard ručního kreslení 2.21, pokyn uživatele 2026-12-16 –
// „přepsat text kóty je nebezpečné, musí mít svá pravidla“; Revit nedovolí nahradit rozměr jiným číslem).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

type P = { x: number; y: number };
const T = 'standard-rucni-kresleni 2.21';

function setup() {
  const c = start();
  const owner = { storeyId: c.storeyId };
  const line = (a: P, b: P) =>
    must(c.ai.call<string[]>('draft.create', { ...owner, shape: { kind: 'line', a, b } })[0]);
  const a = line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  const b = line({ x: 0, y: -3000 }, { x: 6000, y: -3000 });
  const picks = [
    { point: { x: 1000, y: 0 }, id: a },
    { point: { x: 1000, y: -3000 }, id: b },
  ];
  const dim = must(
    c.ai.call<string[]>('draft.dimension', { ...owner, dim: 'linear', picks, at: { x: 4000, y: -1500 } })[0],
  );
  const text = () => c.ai.call<{ id: string; text?: string }[]>('draft.list').find((r) => r.id === dim)?.text;
  return { ...c, owner, line, a, b, dim, text };
}

describe(`AI scénář: ${T} – přepsaný text kóty`, () => {
  it(`${T}: jiné číslo místo rozměru se odmítne (příkaz i AI), text bez číslic a <> projdou`, () => {
    const c = setup();
    expect(() => c.ai.call('draft.setDimText', { id: c.dim, text: '2800' })).toThrow(
      /nahradil naměřený rozměr/,
    );
    c.ai.call('draft.setDimText', { id: c.dim, text: 'EQ' });
    expect(c.text()).toBe('EQ');
  });

  it(`${T}: <> drží skutečnou hodnotu i po posunu čáry`, () => {
    const c = setup();
    c.ai.call('draft.setDimText', { id: c.dim, text: 'cca <>' });
    expect(c.text()).toBe('cca 3000');
    c.ai.call('draft.update', {
      draftIds: [c.b],
      shape: { kind: 'line', a: { x: 0, y: -3500 }, b: { x: 6000, y: -3500 } },
    });
    expect(c.text()).toBe('cca 3500');
  });

  it(`${T}: kontrola modelu hlásí kótu s přepsaným textem, vrácení ji smaže`, () => {
    const c = setup();
    c.ai.call('draft.setDimText', { id: c.dim, text: '<> světlá' });
    const issues = () =>
      c.ai.call<{ kind: string; message: string }[]>('model.check', { storeyId: c.storeyId });
    expect(
      issues()
        .filter((i) => i.kind === 'dimText')
        .map((i) => i.message),
    ).toEqual(['Kóta s přepsaným textem „3000 světlá“ (skutečně 3000)']);
    c.ai.call('draft.setDimText', { id: c.dim, text: null });
    expect(issues().some((i) => i.kind === 'dimText')).toBe(false);
  });

  it(`${T}: hodnota kóty bez vazby posune bod pod jejím koncem; bez bodu se odmítne`, () => {
    const c = setup();
    const p = c.line({ x: 10000, y: 0 }, { x: 13000, y: 0 });
    const [free] = c.ai.call<string[]>('draft.dimension', {
      ...c.owner,
      dim: 'aligned',
      points: [
        { x: 10000, y: 0 },
        { x: 13000, y: 0 },
      ],
      at: { x: 11500, y: 500 },
    });
    // Vazbu kóta má (úchyty), proto ji odpojím: bez refs je to kóta „bez vazby“.
    const row = c.ai
      .call<{ id: string; shape: Record<string, unknown> }[]>('draft.list')
      .find((r) => r.id === free);
    const { refs: _r, ...shape } = must(row).shape;
    c.ai.call('draft.update', { draftIds: [must(free)], shape });
    c.ai.call('draft.setDimValue', { id: must(free), value: 2500 });
    const moved = c.ai.call<{ id: string; shape: { b: P } }[]>('draft.list').find((r) => r.id === p);
    expect(must(moved).shape.b).toEqual({ x: 12500, y: 0 });
    const [lone] = c.ai.call<string[]>('draft.dimension', {
      ...c.owner,
      dim: 'aligned',
      points: [
        { x: 20000, y: 0 },
        { x: 21000, y: 0 },
      ],
      at: { x: 20500, y: 500 },
    });
    expect(() => c.ai.call('draft.setDimValue', { id: must(lone), value: 800 })).toThrow(/není navázaná/);
  });
});
