// Pročištění anotací schodiště (K5, kontrola K5a): schodiště, které teď nejde postavit, nezná hrany podesty
// `auto` – jeho kóty se nesmažou (oprava schodiště nebo Undo je vrátí); smazaná zóna je smaže.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/index.ts';
import type { Sample } from '../samples/types.ts';
import { STAIR_DIM_STRIDE } from './dim-edges.ts';
import { pruneStairAnnotations } from './follow-annotations.ts';
import type { StairZone } from './footprint.ts';

const P = 'navrh-schodiste-ai-2 5.1 / kóty v půdorysu (K5)';

const AUTO: Sample = {
  key: 'test-podesta-auto',
  title: 'test',
  kind: 'scena',
  date: '2026-12-07',
  description: 'test',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    // Tvar L: podesta „auto“ v rohu mezi rameny.
    const zones: StairZone[] = [
      {
        kind: 'flight',
        left: [vec(0, 1000), vec(2200, 1000)],
        right: [vec(0, 0), vec(2200, 0)],
        risers: null,
      },
      { kind: 'landing', outline: 'auto', level: null },
      {
        kind: 'flight',
        left: [vec(2200, 1000), vec(2200, 3200)],
        right: [vec(3200, 1000), vec(3200, 3200)],
        risers: null,
      },
    ];
    const [id] = c.run('stair.create', { storeyId: c.storeyId, footprint: zones, division: { risers: 18 } });
    c.run('stair.dimension', { stairId: id, viewId: c.viewId });
  },
};

const onLanding = (refs: readonly unknown[]) =>
  refs.some((r) => {
    const e = (r as { outline?: string; edge?: number }).edge;
    return (r as { outline?: string }).outline === 'stair' && e !== undefined && e >= STAIR_DIM_STRIDE;
  });

describe(`${P} – pročištění anotací`, () => {
  it(`${P} (kontrola K5a): přechodně neplatné schodiště kóty na podestě auto nesmaže`, () => {
    const m = buildSample(AUTO, sequentialIds());
    const s = Object.values(m.stairs)[0]!;
    const landing = Object.values(m.dimensions).filter((d) => d.kind === 'linear' && onLanding(d.refs));
    expect(landing.length).toBeGreaterThan(0);
    const broken = { ...m, stairs: { ...m.stairs, [s.id]: { ...s, typeId: 'neni' } } };
    expect(Object.keys(pruneStairAnnotations(broken).dimensions)).toEqual(Object.keys(m.dimensions));
    // Ubraná podesta (jen první rameno) kóty na ní smaže.
    const cut = { ...s, footprint: s.footprint.slice(0, 1).map((z) => ({ ...z })) };
    const out = pruneStairAnnotations({ ...m, stairs: { ...m.stairs, [s.id]: cut } });
    expect(landing.every((d) => !out.dimensions[d.id])).toBe(true);
  });
});
