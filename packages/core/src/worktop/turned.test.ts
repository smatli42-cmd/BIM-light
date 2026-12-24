// Revize 2026-12-24 (RD-59): pracovní deska nad natočenou skříní zmizela ze 3D, řezu, výpisu a IFC.
import { expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { fixture } from '../testing/fixture.ts';
import { worktopGeometry } from './geometry.ts';

it('revize 2026-12-24 RD-59: kusy natočené desky mají dohromady plochu celé desky v každém natočení', () => {
  const f = fixture();
  const point = { x: 1567.665034356138, y: -2915.475933229475 };
  const wrong: number[] = [];
  for (let i = 0; i < 180; i++) {
    const angle = 159.750657 + i * 2.0037;
    const box = { width: 1200, height: 900, depth: 600 };
    const [cabinetId] = f.run('cabinet.create', { storeyId: f.storeyId, point, angle, ...box });
    const [id = ''] = f.run('worktop.create', { cabinetIds: [cabinetId], joints: [500] });
    const w = f.model.worktops[id];
    const g = w && worktopGeometry(f.model, w);
    const pieces = g?.pieces.reduce((s, p) => s + polygonsArea(p.outline), 0) ?? 0;
    if (g?.pieces.length !== 2 || Math.abs(pieces - 1200 * 620) > 10) wrong.push(angle);
  }
  expect(wrong).toEqual([]);
});
