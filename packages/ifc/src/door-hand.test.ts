// Nález revize 2026-12-24: strana dveří v IFC (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../../core/src/geometry/index.ts';
import { windowList } from '../../core/src/queries/windows.ts';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

describe('RV-51', () => {
  it('revize 12-24 RV-51: IFC: zrcadlené (pravé) dveře nemají stejné OperationType jako levé', () => {
    const run = (mirror: boolean) => {
      const f = fixture();
      const w = f.line(vec(0, 0), vec(6000, 0));
      f.run('window.place', { wallId: w, template: 'dvere-1k', offset: 2500, mirror });
      const line = exportIfc(f.model)
        .split('\n')
        .find((l) => l.includes('=IFCDOOR('))!;
      return {
        ifc: /SINGLE_SWING_(LEFT|RIGHT)/.exec(line)?.[1],
        hand: (windowList.run(f.model, {}) as { hand: string }[])[0]!.hand,
      };
    };
    const [l, p] = [run(false), run(true)];
    expect(l.hand).not.toBe(p.hand);
    expect(l.ifc).not.toBe(p.ifc);
  });
});
