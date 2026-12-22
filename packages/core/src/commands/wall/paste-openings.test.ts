// Fronta R1204-2: wall.paste nepustí do modelu neúplný otvor, cizí typ výplně ani značku generátoru.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { specOf } from './instantiate.ts';

type Spec = { openings: Record<string, unknown>[] };

function scene(f: Fixture) {
  const id = f.line(vec(0, 0), vec(6000, 0));
  f.run('opening.create', { wallId: id, offset: 1000 });
  return JSON.parse(JSON.stringify(specOf(f.wall(id), f.model))) as Spec;
}
const paste = (f: Fixture, spec: Spec, change: Record<string, unknown>) =>
  f.editor.execute('wall.paste', {
    storeyId: f.storeyId,
    walls: [{ ...spec, openings: [{ ...spec.openings[0], ...change }] }],
    vector: vec(0, 5000),
  });
const count = (f: Fixture) => Object.keys(f.model.openings).length;

describe('rozhodnutí 6 / fronta R1204-2: otvor ve wall.paste', () => {
  it('rozhodnutí 6 / fronta R1204-2: otvor bez kind, profile nebo side a s neznámým klíčem se odmítne', () => {
    const f = fixture();
    const spec = scene(f);
    for (const change of [{ kind: undefined }, { profile: undefined }, { side: undefined }, { xyz: 1 }]) {
      const r = paste(f, spec, change);
      expect(!r.ok && r.error.code, JSON.stringify(change)).toBe('invalid-params');
    }
    expect(count(f)).toBe(1);
  });

  it('rozhodnutí 6 / fronta R1204-2: výplň s typem, který v projektu není, se odmítne', () => {
    const f = fixture();
    const r = paste(f, scene(f), { fill: { typeId: 'cizi', openSide: 'ref', mirror: false } });
    expect(!r.ok && r.error.code).toBe('invalid');
    expect(count(f)).toBe(1);
  });

  it('základ 16 / fronta R1204-2: vložený otvor nedostane značku generátoru', () => {
    const f = fixture();
    const r = paste(f, scene(f), { generator: { generatorId: 'vikyr', locked: false } });
    expect(r.ok ? '' : r.error.message).toBe('');
    expect(count(f)).toBe(2);
    expect(Object.values(f.model.openings).some((o) => o.generator)).toBe(false);
  });
});
