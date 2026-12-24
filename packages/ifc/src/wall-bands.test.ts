// Stěna s výškovými pásy v IFC (docs/editor-typu-skladby.md, akceptační list 4 a Rozhodl Code 20).
import { describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { wallQuantities } from '@bim-light/core';
import { fixture } from '../../core/src/testing/fixture.ts';
import { height3000, plainType, plinthType } from '../../core/src/testing/stacked-wall.ts';
import { exportIfc } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const v = (x: number, y: number) => ({ x, y });

describe('editor-typu-skladby / pásy: export IFC', () => {
  it('editor-typu-skladby / pásy 4: jedna IfcWall, objem = výkaz, složky s podíly pro každou vrstvu pásu', async () => {
    const f = fixture();
    const typeId = plinthType(f);
    const wall = f.line(v(0, 0), v(4000, 0), { typeId, height: height3000(f) });
    // Soused s jedním pásem v rohu: jeho tělo se u soklu liší.
    const next = f.line(v(4000, 0), v(4000, -3000), {
      height: height3000(f),
      connections: [{ end: 'start', wallId: wall, at: 'ATEND' }],
    });
    const text = exportIfc(f.model);
    expect(stepProblems(text)).toEqual([]);
    const ifc = (await ifcReader())(text);
    const walls = ifc.lines(WebIFC.IFCWALL);
    expect(walls).toHaveLength(2);
    const volumes = walls.map((w) => ifc.body(w.expressID).volume / 1e9).sort((a, b) => b - a);
    const bill = [wall, next]
      .map((id) => wallQuantities(f.model, f.wall(id), 0).volume)
      .sort((a, b) => b - a);
    volumes.forEach((x, i) => expect(x).toBeCloseTo(bill[i] as number, 4));
    // Typ a stěna: 2 × (4 + 4) složek, podíly stěny dají dohromady 1.
    const parts = ifc.lines(WebIFC.IFCMATERIALCONSTITUENT) as unknown as {
      Name: { value: string };
      Fraction: { value: number } | null;
    }[];
    expect(parts).toHaveLength(16);
    expect(parts.reduce((s, p) => s + (p.Fraction?.value ?? 0), 0)).toBeCloseTo(1, 4);
    expect(ifc.lines(WebIFC.IFCMATERIALLAYERSETUSAGE)).toHaveLength(1);
  });

  it('editor-typu-skladby / pásy 8: stěna s jedním pásem má dál sadu vrstev', () => {
    const f = fixture();
    f.line(v(0, 0), v(4000, 0), { typeId: plainType(f) });
    const text = exportIfc(f.model);
    expect(text).toContain('IFCMATERIALLAYERSETUSAGE');
    expect(text).not.toContain('IFCMATERIALCONSTITUENT');
  });
});
