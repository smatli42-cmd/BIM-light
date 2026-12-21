// Scéna deska-spoje (docs/STAV-nabytek-e4f.md): roh do L na pokos, T na tupo, sestava s deskou, výřez dílce.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { buildSample, findSample } from './index.ts';

const m = () => buildSample(findSample('deska-spoje')!, sequentialIds());

describe('E4f: scéna deska-spoje', () => {
  it('E4f / 2: PD1 roh na pokos = dva kusy a šikmá spára, PD2 do T na tupo = dva kusy', () => {
    const model = m();
    const byMark = (mark: string) => Object.values(model.worktops).find((w) => w.mark === mark)!;
    const pd1 = worktopGeometry(model, byMark('PD1'))!;
    expect(byMark('PD1').junctions?.map((j) => j.kind)).toEqual(['miter']);
    expect(pd1.pieces).toHaveLength(2);
    const [s] = pd1.joints;
    expect(Math.abs(s!.a.x - s!.b.x)).toBeGreaterThan(100);
    expect(Math.abs(s!.a.y - s!.b.y)).toBeGreaterThan(100);
    expect(byMark('PD2').junctions?.map((j) => j.kind)).toEqual(['butt']);
    expect(worktopGeometry(model, byMark('PD2'))!.pieces).toHaveLength(2);
  });

  it('E4f / 3: sestava poloostrova obsahuje pracovní desku PD2 i Volnou desku VD1', () => {
    const model = m();
    const pd2 = Object.values(model.worktops).find((w) => w.mark === 'PD2')!;
    const a = Object.values(model.furnitureAssemblies)[0]!;
    // 6 skříněk pod PD2 a Volná deska
    expect(a.memberIds).toHaveLength(7);
    expect(pd2.cabinetIds.every((id) => a.memberIds.includes(id))).toBe(true);
  });

  it('E4f / 1: K9 má v horní desce dva výřezy', () => {
    const k9 = Object.values(m().cabinets).find((c) => c.mark === 'K9')!;
    expect(k9.boards.find((b) => b.gen === 'top')!.cutouts).toHaveLength(2);
  });
});
