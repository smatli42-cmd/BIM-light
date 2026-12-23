import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import type { DormerType } from '../dormer/types.ts';
import { dormerSample, dormerTypeCut, dormerTypeSolids, hostRoofType } from './index.ts';

const P = 'maketa-editor-typu-ostatni 2.7 / vzorový vikýř';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-schodiste') as Sample, sequentialIds());
  const type = (mark: string) => Object.values(m.dormerTypes).find((t) => t.mark === mark) as DormerType;
  const layers = (parts: readonly { layer: number | null }[]) =>
    new Set(parts.flatMap((p) => (p.layer === null ? [] : [p.layer]))).size;

  it(`${P}: řez ukáže všechny vrstvy čela i střechy vikýře ze skladeb typu a okno v čele`, () => {
    const t = type('VK1');
    const c = dormerTypeCut(dormerSample(m, t), -300, 4200);
    const wall = m.wallTypes[t.frontWallTypeId]?.bands[0]?.layers.length;
    const roof = m.compositions[m.roofTypes[t.roofTypeId ?? '']?.compositionId ?? '']?.layers.length;
    expect([layers(c.front), layers(c.roof)]).toEqual([wall, roof]);
    expect(c.fill.map((x) => x.role)).toContain('frame');
    expect(c.env.length).toBeGreaterThan(3);
  });

  it(`${P}: silnější čelo druhého typu posune líc bočnice, střecha „jako hlavní“ má skladbu hostitele`, () => {
    const [a, b] = [dormerSample(m, type('VK1')), dormerSample(m, { ...type('VK2'), roofTypeId: null })];
    expect(b.g.tw - a.g.tw).toBe(300 - a.g.tw);
    expect(b.window?.opening.sill).toBeGreaterThan(a.window?.opening.sill ?? 0);
    expect(b.roof.typeId).toBe(hostRoofType(m, type('VK2').id));
  });

  it(`${P}: 3D má čelo, dvě bočnice, střechu, hlavní střechu a zasklení`, () => {
    const list = dormerTypeSolids(dormerSample(m, type('VK1'))).map((s) => s.piece);
    const count = (k: string) => list.filter((x) => x === k).length;
    expect([count('side'), count('roof'), count('main'), count('glass')]).toEqual([2, 1, 1, 2]);
    expect(count('front')).toBe(4);
  });
});
