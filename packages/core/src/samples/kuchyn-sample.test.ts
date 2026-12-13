// Scéna kuchyň (STAV-nabytek E4e): deska do L přes obě řady a mezeru na myčku, spoj v rohu = dva kusy.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-nabytek E4e: scéna kuchyň', () => {
  it('STAV-nabytek E4e 1, 3: jedna deska tvaru L přes šest skříněk, spoj v rohu dělí desku na dva kusy', () => {
    const m = buildSample(findSample('kuchyn')!, sequentialIds());
    const [w] = Object.values(m.worktops);
    const g = worktopGeometry(m, w!)!;
    expect(w!.cabinetIds).toHaveLength(6);
    expect(g.outline).toHaveLength(1);
    expect(g.outline[0]!.outer).toHaveLength(6);
    expect(g.pieces.map((p) => p.length)).toEqual([3040, 560]);
    const cabs = w!.cabinetIds.map((id) => m.cabinets[id]!);
    expect(cabs.every((c) => c.boards.some((b) => b.role === 'drawerFront'))).toBe(true);
  });

  it('STAV-nabytek E4e 8–10: dřez nad K2 má výřez v desce, K2 je skříňka pod dřez s výřezem pro sifon', () => {
    const m = buildSample(findSample('kuchyn')!, sequentialIds());
    const [w] = Object.values(m.worktops);
    expect(w!.cutouts?.map((c) => [c.shape, Boolean(c.source)])).toEqual([
      ['circle', false],
      ['polygon', false],
      ['rect', true],
    ]);
    const k2 = Object.values(m.cabinets).find((c) => c.mark === 'K2')!;
    expect(k2.boards.find((b) => b.role === 'back')!.cutouts).toHaveLength(1);
    expect(k2.boards.some((b) => b.gen === 'top-rail-f')).toBe(true);
  });

  it('STAV-nabytek E4e náhled 3: K1 má madlo dvířek vodorovně nahoře', () => {
    const m = buildSample(findSample('kuchyn')!, sequentialIds());
    const k1 = Object.values(m.cabinets).find((c) => c.mark === 'K1')!;
    const sp = k1.spaces?.kind === 'split' ? k1.spaces.children[1] : null;
    expect(sp?.kind === 'panel' && sp.handle).toMatchObject({ orient: 'horizontal', place: 'top', edge: 50 });
  });
});
