// Scéna vyklopy-nohy (docs/maketa-menu-nabytku.md, etapa 7): nic nenaráží, výpis zná výklop, LED i nohy.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import { cabinetFittings } from '../cabinet/handles.ts';
import { mirroredCabinet } from '../cabinet/mirror.ts';
import { profilePartRows } from '../cabinet/profile-part-rows.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

describe('maketa-menu-nabytku E7: ukázka vyklopy-nohy', () => {
  it('maketa-menu-nabytku E7 / ukázka: kusy bez kolizí, nohy z AI a kování ve výpisu', () => {
    const m = buildSample(findSample('vyklopy-nohy')!, sequentialIds());
    const by = Object.fromEntries(
      Object.values(m.cabinets).map((c) => [c.mark, cabinetCustomParts(m, c).map((p) => p.type.name)]),
    );
    const cone = Array(4).fill('Kuželová noha');
    expect(by).toMatchObject({
      K1: cone,
      K2: ['Ližiny'],
      L1: expect.arrayContaining(cone) as string[],
      J1: [],
      J2: Array(4).fill('Vlásenková noha'),
    });
    expect(cabinetClashes(m)).toEqual([]);
    expect(checkIntegrity(m)).toEqual([]);
    const kinds = Object.values(m.cabinets).flatMap((c) => cabinetFittings(c, m).map((r) => r.kind));
    expect(kinds.filter((k) => k === 'lift')).toHaveLength(2);
    expect(kinds.filter((k) => k === 'led')).toHaveLength(4);
  });

  it('kontrola výstupů / kusovník: zrcadlený stůl má stejné pokosy nohou i jeden řádek jako původní', () => {
    const m = buildSample(findSample('vyklopy-nohy')!, sequentialIds());
    const legs = (c: Cabinet) =>
      profilePartRows(m, c, 0)
        .filter((r) => r.note.includes('pokos'))
        .map((r) => [r.name, r.count, r.length, r.note]);
    const table = Object.values(m.cabinets).find((c) => c.mark === 'J1')!;
    expect(legs(table).length).toBeGreaterThan(0);
    expect(legs(mirroredCabinet(table))).toEqual(legs(table));
  });
});
