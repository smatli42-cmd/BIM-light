// Revize 2026-12-24 (RD-13): nové podlaží příkazem storey.create nesmí změnit výšku toho, co už stojí.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { resolveHeight } from '../../model/height.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'revize 2026-12-24 / RD-13';

function twoStoreys() {
  const f = fixture();
  const base = f.model.storeys[f.storeyId];
  const top = (base?.elevation ?? 0) + (base?.height ?? 0);
  f.run('storey.create', { name: '2.NP', elevation: top, height: 3000 });
  const wall = (storeys: number, y: number) =>
    f.line(vec(0, y), vec(4000, y), {
      height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'storey', storeys, offset: 0 } },
    });
  return { f, top, one: wall(1, 0), two: wall(2, 5000) };
}

describe(`${P}: storey.create`, () => {
  it(`${P}: podlaží vložené mezi dvě nechá stěnám výšku`, () => {
    const { f, one, two } = twoStoreys();
    const tops = () => [one, two].map((id) => resolveHeight(f.model, f.wall(id).height).top);
    const was = tops();
    f.run('storey.create', { name: 'Mezipatro', elevation: 1500, height: 1000 });
    expect(tops()).toEqual(was);
  });

  it(`${P}: podlaží na úrovni jiného podlaží nezmenší stěny na nulu`, () => {
    const { f, top, one, two } = twoStoreys();
    const upper = Object.values(f.model.storeys).find((s) => s.elevation === top)?.id;
    const height = { baseStoreyId: upper, baseOffset: 0, top: { kind: 'storey', storeys: 1, offset: 0 } };
    const above = f.line(vec(0, 8000), vec(4000, 8000), { storeyId: upper, height });
    const tops = () => [one, two, above].map((id) => resolveHeight(f.model, f.wall(id).height).top);
    const was = tops();
    f.run('storey.create', { name: 'Druhé 2.NP', elevation: top, height: 3000 });
    expect(tops()).toEqual(was);
  });

  it(`${P}: podlaží nad budovou výšky stěn nemění`, () => {
    const { f, top, one, two } = twoStoreys();
    const tops = () => [one, two].map((id) => resolveHeight(f.model, f.wall(id).height).top);
    const was = tops();
    f.run('storey.create', { name: '3.NP', elevation: top + 3000, height: 3000 });
    expect(tops()).toEqual(was);
  });
});
