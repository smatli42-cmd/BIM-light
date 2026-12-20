import { describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { exportIfcReport } from './export.ts';

describe('navrh-znacky-2d 9: značka do IFC nejde jako stavební prvek', () => {
  it('navrh-znacky-2d 9: export ukázky se značkami je nezapíše ani nevynechá s chybou', () => {
    const model = buildSample(findSample('znacky')!, sequentialIds());
    const ids = Object.keys(model.symbols);
    expect(ids.length).toBeGreaterThan(0);
    const r = exportIfcReport(model);
    for (const id of ids) expect(r.text).not.toContain(id);
    expect(r.skipped.filter((s) => s.kind === 'symbol')).toEqual([]);
  });
});
