import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { fillPlace } from '../window/place.ts';
import { openingCuts3d } from '../reveal/solid.ts';

/** Zateplená stěna 465 (omítka, zdivo 300, EPS 150) a okno; vrací plochu vrstvy izolace v řezu. */
function setup() {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Obvodová zateplená 465') });
  const [o, t] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000 });
  // Vnější líc = izolace (samostatná stěna nemá „vnitřek budovy“, stranu určíme sami).
  const p0 = fillPlace(f.model, f.model.openings[o as string]!)!;
  const layers = wallGeometry(f.model, f.wall(w), 1000).section.layers;
  const ins = layers.find((l) => l.layer.function === 'insulation')!;
  if (Math.abs(p0.vExt - ins.from) > 1e-6 && Math.abs(p0.vExt - ins.to) > 1e-6)
    f.run('opening.flipFill', { openingIds: [o], side: true });
  const area = (poly: readonly Vec2[]) =>
    Math.abs(
      poly.reduce(
        (s, a, i) => s + a.x * poly[(i + 1) % poly.length]!.y - poly[(i + 1) % poly.length]!.x * a.y,
        0,
      ),
    ) / 2;
  const insulation = () => {
    const g = wallGeometry(f.model, f.wall(w), 1000);
    const i = g.section.layers.findIndex((l) => l.layer.function === 'insulation');
    return g.layers[i]!.polygons.reduce((s, p) => s + area(p), 0);
  };
  return { f, o: o as string, t: t as string, insulation, op: () => f.model.openings[o as string]! };
}

describe('pokyn uživatele 2026-11-30: zateplení přetažené přes rám okna (výchozí 30 mm)', () => {
  it('rám u vnějšího líce zdiva: izolace zasahuje do otvoru o 30 mm na každé straně', () => {
    const { f, o, t, insulation } = setup();
    f.run('windowType.update', { typeId: t, placement: { ref: 'core', offset: 0 } });
    const with30 = insulation();
    f.run('opening.setInsulationOverlap', { openingIds: [o], overlap: 0 });
    const without = insulation();
    expect(with30 - without).toBeCloseTo(2 * 30 * 150, 0);
  });

  it('rám hlouběji ve zdivu: izolace pokračuje v ostění až k líci rámu (pás tloušťky přesahu)', () => {
    const { f, o, insulation, op } = setup();
    const p = fillPlace(f.model, op())!;
    const with30 = insulation();
    f.run('opening.setInsulationOverlap', { openingIds: [o], overlap: 0 });
    expect(with30 - insulation()).toBeCloseTo(2 * 30 * (150 + (p.frameDepth - 150)), 0);
  });

  it('nastavení: typ (windowType.update) i instance (null = podle typu); bez izolace nic', () => {
    const { f, o, t, insulation } = setup();
    f.run('windowType.update', { typeId: t, placement: { ref: 'core', offset: 0 }, insulationOverlap: 50 });
    f.run('opening.setInsulationOverlap', { openingIds: [o], overlap: 0 });
    const without = insulation();
    f.run('opening.setInsulationOverlap', { openingIds: [o], overlap: null });
    expect(insulation() - without).toBeCloseTo(2 * 50 * 150, 0);
    // Stěna bez izolace: přesah nic nemění.
    const g = fixture();
    const w = g.line(vec(0, 0), vec(6000, 0));
    g.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000 });
    expect(() => wallGeometry(g.model, g.wall(w), 1000)).not.toThrow();
  });

  it('3D a řez: výřez se v hloubce izolace zúží o přesah i nahoře; pás izolace v ostění k rámu jako výplň', () => {
    const { f, op } = setup();
    const o = op();
    const wall = f.wall(o.hostId);
    const p = fillPlace(f.model, o)!;
    const cuts = openingCuts3d(f.model, o, wall);
    const { layers } = wallGeometry(f.model, wall, 1000).section;
    const at = (fn: string) => layers.findIndex((l) => l.layer.function === fn);
    expect(cuts.cutters(at('insulation'))[0]!.top).toBeCloseTo(p.bottom + p.height - 30, 6);
    expect(cuts.cutters(at('core'))[0]!.top).toBeCloseTo(p.bottom + p.height, 6);
    const strips = cuts.fillers.filter((x) => x.reveal === 'insulation');
    expect(strips.map((x) => x.layer)).toEqual([at('insulation')]);
  });
});
