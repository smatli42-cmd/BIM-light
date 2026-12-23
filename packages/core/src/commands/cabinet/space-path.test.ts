// Cesta k přihrádce, která ve skříni není, je řádné odmítnutí příkazu, ne pád programu.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

describe('revize 2026-12-24 / RD-6: cesta k neexistující přihrádce', () => {
  it('RD-6: sloučení, zdvojení i dělení přihrádky mimo skříň příkaz odmítne a model nechá být', () => {
    const f = fixture();
    const [cabinetId] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 800,
      depth: 600,
      height: 2000,
    });
    const before = f.model;
    const calls: [string, object][] = [
      ['cabinet.mergeSpace', { path: [1] }],
      ['cabinet.doubleBar', { path: [1], double: true }],
      ['cabinet.splitSpace', { path: [3, 1], dir: 'cols' }],
    ];
    for (const [name, p] of calls) {
      const r = f.editor.execute(name, { cabinetId, ...p });
      expect(r.ok ? 'prošlo' : r.error.code, name).toBe('invalid');
    }
    expect(f.model).toBe(before);
  });
});
