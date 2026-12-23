// Revize 2026-12-24, zábradlí: chyby nalezené čtením kódu (docs/revize/2026-12-24-schodiste-zaklady-situace.md).
import { describe, expect, it } from 'vitest';
import { allRailings } from './geometry.ts';
import { drawRailings } from './draw-view.ts';
import { house, vec } from '../stair/test-house.ts';

type House = ReturnType<typeof house>;
const checks = (e: House) =>
  e.call<{ checks: { key: string; ok: boolean; text: string }[] }[]>('railing.list')[0]!.checks;

describe('revize 2026-12-24 (RS-15 až RS-17): zábradlí na schodišti', () => {
  it.each(['straight-landing', 'L-landing', 'U-landing'])(
    '%s s jednou stupnicí v ramenech: trasa, délka a volná hloubka jsou čísla',
    (shape) => {
      const e = house();
      e.preset(shape, { railings: 'left', height: 500 });
      const g = e.rail();
      expect(g.path.every((p) => Number.isFinite(p.z))).toBe(true);
      expect(Number.isFinite(g.lengths.real) && Number.isFinite(g.depth)).toBe(true);
      expect(
        checks(e)
          .map((c) => c.text)
          .join(),
      ).not.toContain('NaN');
    },
  );

  it('výstup v úrovni podlahy (flush): madlo ze stopy z čáry je stejně vysoko jako ze zón', () => {
    const lengths = (footprintFrom: string) => {
      const e = house();
      const id = e.preset('straight', { railings: 'left', footprintFrom });
      e.call('stair.setDivision', { stairId: id, top: 'flush' });
      return e.posts().map((p) => Math.round(p.length));
    };
    expect(lengths('line')).toEqual(lengths('zones'));
  });

  it('přesun schodiště na jiné podlaží vezme zábradlí s sebou (podlaží i kresba)', () => {
    const e = house();
    e.call('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    const id = e.preset('straight', { railings: 'left' });
    e.call('stair.update', { stairId: id, storeyId: e.up });
    const view = Object.values(e.model().views).find((v) => v.storeyId === e.up && v.kind !== 'site')!;
    expect(allRailings(e.model())[0]!.storeyId).toBe(e.up);
    expect(drawRailings(e.model(), view).length).toBeGreaterThan(0);
  });
});

describe('revize 2026-12-24 (RS-13, RS-24): volná hloubka (Rozhodl Code 30)', () => {
  it('bere i místo mezi lomy trasy, ne jen její body', () => {
    const e = house();
    const s = e.slab(vec(0, 0), vec(6000, 4000));
    // Nižší desky (−400) jen u obou konců hrany; mezi nimi je volno až na ±0.
    e.slab(vec(-500, -2000), vec(500, 0), { topOffset: -400 });
    e.slab(vec(5500, -2000), vec(6500, 0), { topOffset: -400 });
    const o = (e.model().elements[s] as unknown as { outline: { y: number }[] }).outline;
    const from = o.findIndex((p, k) => p.y === 0 && o[(k + 1) % o.length]!.y === 0);
    e.call('railing.create', {
      storeyId: e.up,
      segments: [{ kind: 'slab-edge', slabId: s, from, to: from + 1 }],
    });
    expect(Math.round(e.rail().depth)).toBe(3000);
  });

  it('u schodiště přes 3 m platí celá hloubka až k výstupu (zábradlí 1000 mm)', () => {
    const e = house();
    e.call('storey.update', { storeyId: e.storeyId, height: 3100 });
    e.slab(vec(-3000, -3000), vec(9000, 4000));
    e.preset('straight', { railings: 'right' });
    expect(e.rail().height).toBe(1000);
  });

  it('volné zábradlí uprostřed stropní desky má volnou hloubku 0', () => {
    const e = house();
    e.slab(vec(0, 0), vec(6000, 6000));
    e.call('railing.create', {
      storeyId: e.up,
      segments: [{ kind: 'free', points: [vec(1000, 3000), vec(5000, 3000)] }],
    });
    expect(Math.round(e.rail().depth)).toBe(0);
  });
});

describe('revize 2026-12-24 (RS-23, RS-25): kontroly a příkazy zábradlí', () => {
  it('bez výplně: spodní mezera typu nezakryje volný prostor pod madlem', () => {
    const e = house();
    e.preset('straight', { railings: 'left' });
    const typeId = allRailings(e.model())[0]!.typeId;
    e.call('railingType.update', { typeId, infill: { kind: 'none', bottomGap: 780 } });
    expect(checks(e).find((c) => c.key === 'gap')?.ok).toBe(false);
  });

  it('neceločíselná hrana desky je chyba příkazu, ne pád', () => {
    const e = house();
    const slabId = e.slab(vec(0, 0), vec(6000, 4000));
    const run = () =>
      e.raw('railing.create', {
        storeyId: e.up,
        segments: [{ kind: 'slab-edge', slabId, from: 0.5, to: 1.5 }],
      });
    expect(run).not.toThrow();
    expect(run().ok).toBe(false);
  });
});
