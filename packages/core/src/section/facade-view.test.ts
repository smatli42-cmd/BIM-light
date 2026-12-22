// Pohled na fasádu (ukázka domu s podkrovím, fronta-nalezu-2 DP-15): hrana okapu a neprůhledné sklo.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
const lines = (f: Fixture, sectionId: string, elementId: string, role: string) =>
  drawSection(f.model, sectionId).primitives.filter(
    (p): p is Line => p.kind === 'line' && p.source.elementId === elementId && p.source.role === role,
  );
const south = (f: Fixture) => Object.values(f.model.sections).find((s) => s.name === 'Jižní')?.id ?? '';

describe('fronta-nalezu-2 / DP-15: pohled na fasádu', () => {
  it('střecha má čáru okapu na spodním konci krytiny, ze strany štítu ne', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(10000, 0));
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 2500 },
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
    });
    const eave = lines(f, south(f), roofId, 'hrana tvaru');
    expect(eave).toHaveLength(1);
    const [a, b] = eave[0]?.points ?? [];
    expect(a?.y).toBeCloseTo(b?.y ?? 0, 6);
    expect(Math.abs((b?.x ?? 0) - (a?.x ?? 0))).toBeGreaterThan(9999);
    const west = Object.values(f.model.sections).find((s) => s.name === 'Západní')?.id ?? '';
    expect(lines(f, west, roofId, 'hrana tvaru')).toHaveLength(0);
  });

  it('přes okno v pohledu není vidět příčka za ním; v řezu (pohled ven) ano', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    const inner = f.line(vec(3000, 2000), vec(3000, 4000));
    f.run('window.place', { wallId: wall, template: 'okno-1k', offset: 2500 });
    // Jen svislé hrany příčky (vodorovné splývají s vrškem a patou zdi).
    const seen = (id: string) =>
      lines(f, id, inner, 'pohledová hrana').filter((l) => l.points.some((q) => q.y > 100 && q.y < 2900));
    expect(seen(south(f))).toHaveLength(0);
    const [cutId = ''] = f.run('section.create', { start: vec(-1000, -1000), end: vec(7000, -1000) });
    expect(seen(cutId).length).toBeGreaterThan(0);
  });
});
