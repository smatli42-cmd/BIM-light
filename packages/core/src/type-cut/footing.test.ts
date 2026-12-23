// Vzorový pas pro Editor typů (docs/maketa-zaklady.md E1–E3): řez, půdorys rohu a T a tělesa ze stejného výpočtu
// jako výkres.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import type { FootingType } from '../footing/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import {
  footingSample,
  footingSampleHeight,
  footingTypeCut,
  footingTypePlan,
  footingTypeSolids,
} from './index.ts';

const P = 'maketa-zaklady E1–E3 / vzorový pas';

describe(P, () => {
  const m = buildSample(findSample('zaklady') as Sample, sequentialIds());
  const z1 = Object.values(m.footingTypes)[0] as FootingType;
  const [blocks, strip] = [z1.parts[0]!, z1.parts[1]!];
  const box = (t: FootingType, i: number) => {
    const ring = footingTypeCut(footingSample(m, t)).own[i]!.shapes[0]!.outer;
    const [xs, ys] = [ring.map((p) => Math.round(p.x)), ring.map((p) => Math.round(p.y))];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };

  it(`${P}: řez typem Z1 má bednění 300 × 500 a pas 600 × 500, zbytek jde po tvárnicích 250`, () => {
    expect(footingSampleHeight(z1)).toBe(1000);
    expect(box(z1, 0)).toEqual([-150, -500, 150, 0]);
    expect(box(z1, 1)).toEqual([-300, -1000, 300, -500]);
  });

  it(`${P}: nesouměrný přesah a osa na vnější líc posunou pas ven, bednění zůstane pod zdí`, () => {
    const width = { from: 'host', left: 250, right: 50, min: 500 } as const;
    expect(box({ ...z1, parts: [blocks, { ...strip, width }] }, 1)).toEqual([-400, -1000, 200, -500]);
    expect(box({ ...z1, axis: 'outer' }, 1)).toEqual([-150, -1000, 450, -500]);
  });

  it(`${P}: typ bez zbytku má výšku součtu částí, stupňovitá část je jeden obrys se dvěma šířkami`, () => {
    const step = {
      ...strip,
      profile: 'step',
      height: 600,
      topWidth: { fixed: 500 },
      width: { fixed: 800 },
    } as const;
    const t = { ...z1, parts: [step] };
    expect(footingSampleHeight(t)).toBe(600);
    const cut = footingTypeCut(footingSample(m, t)).own[0]!;
    expect(cut.shapes[0]!.outer).toHaveLength(8);
    expect(polygonsArea(cut.shapes)).toBe(500 * 300 + 800 * 300);
  });

  it(`${P}: roh a T se spojí do jednoho obrysu, volný konec přesahuje zeď o přesah typu`, () => {
    const plan = footingTypePlan(footingSample(m, z1));
    expect(plan.outline).toHaveLength(1);
    expect(Math.max(...plan.outline[0]!.outer.map((p) => p.x))).toBe(3750);
    const longer = footingTypePlan(footingSample(m, { ...z1, endExtension: 300 }));
    expect(Math.max(...longer.outline[0]!.outer.map((p) => p.x))).toBe(3900);
    expect(plan.upper.map((u) => u.layer)).toEqual([0]);
  });

  it(`${P}: tělesa 3D se nepřekrývají – součet ploch pasu je plocha sloučeného obrysu`, () => {
    const s = footingSample(m, z1);
    const low = footingTypeSolids(s).filter((x) => x.layer === 1);
    const sum = low.reduce((a, x) => a + polygonsArea([{ outer: x.outline, holes: [] }]), 0);
    expect(sum).toBeCloseTo(polygonsArea(footingTypePlan(s).outline), 0);
  });
});
