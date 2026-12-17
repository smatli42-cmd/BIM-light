// Scéna strechy-p3 (STAV-strechy P3): obě střechy s prknem a žlabem, výkazy mají řádky, valba L má úžlabí.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { allRoofs } from '../roof/queries.ts';
import { roofEdgeSolids, roofLineLengths } from '../roof-edge/index.ts';
import { computeSchedule } from '../schedule/index.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-strechy P3 / scéna strechy-p3', () => {
  it('STAV-strechy P3 / scéna: dvě střechy se žlabem, valba L s úžlabím, výkaz střech a klempířské prvky', () => {
    const m = buildSample(findSample('strechy-p3')!, sequentialIds());
    const roofs = allRoofs(m);
    expect(roofs).toHaveLength(2);
    for (const r of roofs) expect(roofEdgeSolids(m, r).some((s) => s.profile === 'gutter')).toBe(true);
    const kinds = roofs.flatMap((r) => roofLineLengths(m, r).map((l) => l.kind));
    expect(kinds).toContain('valley');
    expect(kinds).toContain('hip');
    const tables = Object.values(m.schedules)
      .filter((d) => d.source === 'roof-planes' || d.source === 'roof-lines')
      .map((d) => computeSchedule(m, d));
    expect(tables).toHaveLength(2);
    for (const t of tables) expect(t.rows.length).toBeGreaterThan(2);
  });
});
