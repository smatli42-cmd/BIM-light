// Scéna D (docs/STAV-tvary-3d.md): vlastní podnože, konzole a madlo v jednom domě – nic nenaráží, výpis je zná.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import { cabinetFittings } from '../cabinet/handles.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-tvary-3d / D: scéna vlastních dílů', () => {
  it('STAV-tvary-3d / D 9: podnože tří druhů, konzole a madlo; bez kolizí, výpis s materiálem', () => {
    const m = buildSample(findSample('vlastni-dily')!, sequentialIds());
    const by = Object.fromEntries(
      Object.values(m.cabinets).map((c) => [c.mark, cabinetCustomParts(m, c).map((p) => p.type.name)]),
    );
    expect(by).toEqual({
      J1: ['Rám X', 'Rám X'],
      J2: ['Rám lichoběžník'],
      J3: ['Trubková podnož'],
      P1: ['Ohýbaná konzole', 'Ohýbaná konzole'],
      P2: ['Ohýbaná konzole', 'Ohýbaná konzole', 'Ohýbaná konzole'],
      K1: ['Ohýbaná konzole', 'Ohýbaná konzole'],
    });
    expect(cabinetClashes(m)).toEqual([]);
    // Police i skříňka stojí zády na líci stěny (y = 4800), konzole nevisí ve vzduchu.
    const backs = Object.values(m.cabinets).filter((c) => /^[PK]/.test(c.mark));
    expect(backs.map((c) => c.position.y + (c.mark === 'K1' ? 350 : 250))).toEqual([4800, 4800, 4800]);
    const rows = Object.values(m.cabinets).flatMap((c) => cabinetFittings(c, m));
    const parts = rows.filter((r) => r.typeId);
    expect(parts).toHaveLength(6);
    expect(parts.every((r) => r.material)).toBe(true);
    expect(rows.some((r) => r.name === 'Třmen oblý')).toBe(true);
    expect(checkIntegrity(m)).toEqual([]);
  });
});
