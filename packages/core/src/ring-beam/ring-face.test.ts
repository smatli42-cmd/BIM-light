// Věnec na holém zdivu v pohledu a ve 3D (docs/navrh-podkrovi-detaily.md 5): má svůj materiál, šrafa zdiva přes něj
// nejde. Omítnutá, obložená nebo přetřená zeď se věncem nemění.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { paintedFaceColors3d } from '../surface-pattern/color-3d.ts';
import { elementPatterns3d } from '../surface-pattern/element-3d.ts';
import type { Plane3 } from '../surface-pattern/mesh.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
const PLECH = 'hatch.plech-falc-500';
const mat = (f: Fixture, name: RegExp) =>
  Object.values(f.model.materials).find((m) => name.test(m.name))?.id as Id;

/** Svislé čáry (plech po 500 mm) na jižním líci zdi 6 m vysoké 2750; vrací jejich výškové úseky. */
function facade(type = 'Zdivo 300') {
  const f = fixture();
  const top = { kind: 'height', value: 2750 };
  const wall = f.line(
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { typeId: f.type(type), height: { baseStoreyId: f.storeyId, baseOffset: 0, top } },
  );
  const look = (name: string, on: RegExp | null, hatchId = PLECH) => {
    const [id] = f.run('appearance.create', { name, color: '#5a6066', hatchId });
    if (on) f.run('material.update', { materialId: mat(f, on), appearanceId: id });
    return id as string;
  };
  const south = () => {
    const s = Object.values(f.model.sections).find((x) => x.kind === 'elevation' && x.mark === '1');
    return drawSection(f.model, s?.id as Id).primitives.filter(
      (p): p is Line => p.kind === 'line' && p.source.role === 'povrchová šrafa',
    );
  };
  const spans = () => [
    ...new Set(
      south()
        .map((l) => l.points.map((p) => Math.round(p.y)).sort((a, b) => a - b))
        .map(([a, b]) => `${a}–${b}`),
    ),
  ];
  const ring = () => f.run('wall.setRingBeam', { wallIds: [wall] });
  return { f, wall, look, south, spans, ring };
}

const paint = (f: Fixture, elementId: Id, appearanceId: string) => {
  for (const face of ['ref', 'opp']) f.run('surface.paint', { elementId, face, appearanceId });
};

/** Rovina jižního líce zdi pro 3D. */
function southPlane(f: Fixture, wall: Id): Plane3 {
  const ys = wallGeometry(f.model, f.wall(wall)).outlines.flatMap((o) => o.map((p) => p.y));
  return { n: { x: 0, y: -1, z: 0 }, d: -Math.min(...ys) };
}

describe('navrh-podkrovi-detaily 5 / věnec na zdi v pohledu', () => {
  it('šrafa zdiva končí pod věncem; beton bez povrchu je hladký', () => {
    const { look, spans, ring } = facade();
    look('Cihla', /^Zdivo keramické$/);
    expect(spans()).toEqual(['0–2750']);
    ring();
    expect(spans()).toEqual(['0–2500']);
  });

  it('beton s vlastním povrchem má ve věnci svou šrafu, i když zdivo žádnou nemá', () => {
    const { look, spans, ring } = facade();
    look('Beton', /^Železobeton$/);
    expect(spans()).toEqual([]);
    ring();
    expect(spans()).toEqual(['2500–2750']);
  });

  it('omítnutá zeď a přetřené zdivo se v pohledu věncem nezmění', () => {
    const plaster = facade('Obvodová zateplená 465');
    for (const m of Object.values(plaster.f.model.materials))
      if (!/Železobeton|Zdivo/.test(m.name))
        plaster.look(`P ${m.name}`, new RegExp(`^${m.name.replace(/[^\p{L}\d ]/gu, '.')}$`, 'u'));
    const painted = facade();
    paint(painted.f, painted.wall, painted.look('Nátěr', null));
    for (const { south, ring } of [plaster, painted]) {
      const before = JSON.stringify(south());
      expect(south().length).toBeGreaterThan(0);
      ring();
      expect(JSON.stringify(south())).toBe(before);
    }
  });
});

describe('navrh-podkrovi-detaily 5 / věnec na zdi ve 3D', () => {
  it('beton věnce má svůj povrch, přetření zdi jde i přes věnec', () => {
    const { f, wall, look, ring } = facade();
    look('Beton', /^Železobeton$/);
    ring();
    const view = Object.values(f.model.views3d)[0] as Parameters<typeof elementPatterns3d>[1];
    const concrete = mat(f, /^Železobeton$/);
    const plane = southPlane(f, wall);
    expect(elementPatterns3d(f.model, view, wall, concrete)?.(plane)?.pattern).toBeDefined();
    expect(paintedFaceColors3d(f.model, wall, concrete)).toBeNull();
    const [coat = ''] = f.run('appearance.create', { name: 'Nátěr', color: '#aa0000', hatchId: PLECH });
    paint(f, wall, coat);
    expect(paintedFaceColors3d(f.model, wall, concrete)?.(plane)).toBe('#aa0000');
    expect(elementPatterns3d(f.model, view, wall, concrete)?.(plane)?.paint).toBe(coat);
  });
});
