import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/index.ts';
import { rect } from '../samples/scene-helpers.ts';
import type { Sample } from '../samples/types.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { stairGeometry, type StairGeometry } from './geometry.ts';

const P = 'navrh-schodiste-ai-2-archicad';

/** Místnost se stropem 2.NP, rovné schodiště ŽB deska vzhůru do 2.NP, řez schodištěm. */
const scene = (top: 'below' | 'flush'): Sample => ({
  key: 'test',
  title: 'test',
  kind: 'scena',
  date: '2026-12-07',
  description: '',
  build(c) {
    rect(c, 'Zdivo 300', 6000, 4000);
    const [up = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    c.run('slab.create', {
      storeyId: up,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(0, 0), b: vec(6000, 4000) },
      topOffset: 0,
    });
    const [id] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(800, 2000),
      width: 1000,
    });
    c.run('stair.setAssembly', { stairId: id, from: 'zb-deska' });
    if (top === 'flush') c.run('stair.setDivision', { stairId: id, top: 'flush' });
    c.run('stair.section', { stairId: id });
  },
});

function setup(top: 'below' | 'flush') {
  const m = buildSample(scene(top), sequentialIds());
  const s = Object.values(m.sections).find((x) => x.name.includes('schodiště'))!;
  const g = stairGeometry(m, Object.values(m.stairs)[0]!) as StairGeometry;
  return { m, s, g, prims: drawSection(m, s.id).primitives };
}

const segs = (ps: readonly Primitive[], roles: readonly string[]): [Vec2, Vec2][] =>
  ps.flatMap((p) =>
    p.kind === 'line' && roles.includes(p.source.role)
      ? p.points.slice(1).map((q, i) => [p.points[i] as Vec2, q] as [Vec2, Vec2])
      : [],
  );

describe(`${P} E6 / E7 – schodiště v řezu (K5)`, () => {
  it(`${P} E6: ŽB těleso schodiště a ŽB strop se v řezu spojí bez čáry (stejný materiál)`, () => {
    const { m, s, g, prims } = setup('below');
    const f = effectiveFrame(m.sectionPresets, s);
    const run = g.layout.runs[0]!;
    const last = run.edges[run.edges.length - 1]!;
    const x = toFrame(f, { x: (last[0].x + last[1].x) / 2, y: (last[0].y + last[1].y) / 2 }).u;
    // Svislá hrana mezi koncem tělesa (nášlap 2833) a nosnou vrstvou stropu (od 2750): žádná čára.
    const shared = segs(prims, ['obrys', 'hranice vrstvy', 'hranice jádra']).filter(
      ([a, b]) =>
        Math.abs(a.x - x) < 1 &&
        Math.abs(b.x - x) < 1 &&
        Math.min(a.y, b.y) < 2825 &&
        Math.max(a.y, b.y) > 2760,
    );
    expect(shared).toEqual([]);
  });

  it(`${P} E7: výstupní stupeň (flush) je v řezu vidět – nášlap v úrovni podlahy, popis ramene`, () => {
    const top = (t: 'below' | 'flush') => {
      const { m, prims } = setup(t);
      const own = prims.filter((p) => !!m.stairs[p.source.elementId ?? '']);
      return Math.max(
        ...segs(own, ['pohledová hrana', 'obrys'])
          .flat()
          .map((p) => p.y),
      );
    };
    expect(top('flush')).toBeCloseTo(3000, 0);
    expect(top('below')).toBeLessThan(2900);
    const { prims } = setup('flush');
    const label = prims.find((p) => p.source.role === 'popis ramene v řezu');
    expect(label?.kind === 'text' && label.text).toMatch(/^\d+ × [\d,]+ × \d+/);
  });

  it(`${P} K5: zakryté hrany se nekreslí uvnitř řezaného ramene (rovné schodiště řezané v ose)`, () => {
    const { m, prims } = setup('below');
    expect(
      prims.filter((p) => p.source.role === 'zakrytá hrana' && m.stairs[p.source.elementId ?? '']),
    ).toEqual([]);
  });
});
