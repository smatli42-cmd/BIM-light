// Doplněno podle schválných chyb (revize 30. 12. 2026): ručně upravený krov po druzích trámů a poloha prvků vazby,
// kterou nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import type { Beam, BeamRole } from '../beam/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const N = 'základ 16 / ručně upravený krov';
const SLOPE = 35;

/** Sedlová střecha 10 × 8 m natočená o 27° s krovem „stojatá stolice se 2 vaznicemi“. */
function house(deg = 27, slope = SLOPE) {
  const f = fixture();
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const p = (x: number, y: number) => ({ x: x * c - y * s, y: x * s + y * c });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope },
    ...{ outline: [p(0, 0), p(10000, 0), p(10000, 8000), p(0, 8000)], overhang: 500, refOffset: 600 },
  });
  f.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000 });
  const beams = () => Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam');
  const spacing = (v: number) => f.run('roofFrame.update', { roofId, spacing: v });
  const tilt = (v: number) => f.run('roof.update', { roofIds: [roofId], slope: v });
  return {
    f,
    roofId,
    beams,
    spacing,
    tilt,
    byKey: (key?: string) => beams().find((b) => b.generator?.key === key),
  };
}
const axis = (b: Beam) =>
  `${b.role} ${[b.start, b.end].map((q) => [q.x, q.y, q.z].map(Math.round).join(',')).join(' → ')}`;
const all = (list: readonly Beam[]) => list.map(axis).sort();

const ROLES: BeamRole[] = ['wallplate', 'rafter', 'purlin', 'post', 'collar', 'strut', 'brace', 'collarBeam'];

describe(`${N}: každý druh trámu`, () => {
  it.each(ROLES)(`${N}: %s – posunutý drží, nezdvojí se, vrácený sedí a smazaný se nevrátí`, (role) => {
    const h = house();
    const fresh = all(h.beams());
    const b = h.beams().find((x) => x.role === role)!;
    const key = b.generator?.key;
    h.f.run('beam.move', { beamIds: [b.id], vector: { x: 40, y: 25, z: 30 } });
    const moved = axis(h.f.model.elements[b.id] as Beam);
    h.spacing(700);
    h.tilt(SLOPE + 5);
    expect(axis(h.f.model.elements[b.id] as Beam)).toBe(moved);
    expect(h.beams().filter((x) => x.generator?.key === key)).toHaveLength(1);
    expect(new Set(all(h.beams())).size).toBe(h.beams().length);
    h.spacing(900);
    h.tilt(SLOPE);
    h.f.run('beam.restoreGenerator', { beamIds: [b.id] });
    expect(all(h.beams())).toEqual(fresh);
    h.f.run('selection.delete', { beamIds: [b.id] });
    h.tilt(SLOPE + 5);
    expect(h.byKey(key)).toBeUndefined();
    expect(h.beams()).toHaveLength(fresh.length - 1);
  });
});

describe('rozhodnutí 11 / zaměření stávajícího krovu: posun plné vazby', () => {
  it('rozhodnutí 11 / zaměření krovu: vazba se posune celá po hřebeni i svisle, ostatní trámy stojí', () => {
    const h = house(0);
    const r = h.f.editor.query('roofFrame.trusses', { roofId: h.roofId });
    if (!r.ok) throw new Error(r.error.message);
    const { truss, beamIds } = (r.data as { truss: string; beamIds: string[] }[])[0]!;
    const before = h.f.model.elements;
    h.f.run('roofFrame.moveTruss', { roofId: h.roofId, truss, along: 250, dz: -40 });
    const shift = (b: Beam) => {
      const old = before[b.id] as Beam;
      const by = (k: 'start' | 'end') =>
        [b[k].x - old[k].x, b[k].y - old[k].y, b[k].z - old[k].z].map((v) => Math.round(v) + 0);
      return [by('start'), by('end')];
    };
    for (const b of h.beams())
      if (beamIds.includes(b.id))
        expect(shift(b).map(([x = 0, ...r]) => [Math.abs(x), ...r])).toEqual([[250, 0, -40], [250, 0, -40]]); // prettier-ignore
      else expect(b).toBe(before[b.id]);
    // Nastavení střechy posunutou vazbu nepřepíše.
    h.tilt(SLOPE + 4);
    expect(shift(h.f.model.elements[beamIds[0]!] as Beam)[0]?.[2]).toBe(-40);
  });
});

describe('schéma krovu: dolní kleštiny plné vazby', () => {
  it.each([25, 35, 45, 55])(
    'schéma krovu: sklon %s° – kleština začíná přesně na horním líci krokve',
    (slope) => {
      const h = house(0, slope);
      const tan = Math.tan((slope * Math.PI) / 180);
      const rafter = h.beams().find((b) => b.role === 'rafter' && b.start.y < 0)!;
      const height = h.f.model.beamTypes[rafter.typeId]!.height;
      // Osa krokve leží na jejím spodním líci; horní líc je o výšku / cos sklonu svisle výš.
      const top = (y: number) =>
        rafter.start.z + (y - rafter.start.y) * tan + height * Math.sqrt(1 + tan * tan);
      const lower = h.beams().filter((b) => b.role === 'collar' && /k.[LR]$/.test(b.generator?.key ?? '') && b.start.y < 4000 && b.end.y < 4000); // prettier-ignore
      expect(lower.length).toBeGreaterThanOrEqual(2);
      for (const b of lower) expect(b.start.z).toBeCloseTo(top(b.start.y), 0);
    },
  );
});

describe('rozhodnutí 11 / střešní okno v krovu: výměny', () => {
  /** Okno ve střeše 40° (spodní hrana `sill` nad podlahou) a jeho výměny; y = vzdálenost od okapu v půdorysu. */
  const window = (sill: number) => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 40, refOffset: 1000 },
      ...{ rect: { a: vec(0, 0), b: vec(10000, 8000) }, overhang: 450 },
    });
    f.run('roofFrame.create', { roofId, spacing: 980 });
    f.run('roofWindow.place', {
      ...{ roofId, point: vec(5450, 2000), sill, template: 'stresni-kyvne-78x118', fitRafters: false },
    });
    const hole = Object.values(f.model.slabOpenings)[0]!.outline.map((p) => p.y);
    const beams = Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam');
    const of = (role: string) => beams.filter((b) => b.role === role);
    const width = f.model.beamTypes[of('rafter')[0]!.typeId]!.width;
    return { of, width, lo: Math.min(...hole), hi: Math.max(...hole) };
  };

  it('rozhodnutí 11 / střešní okno: výměny leží těsně nad a pod otvorem a krokev mezi nimi chybí', () => {
    const w = window(1500);
    const ys = w.of('trimmer').map((b) => b.start.y).sort((a, b) => a - b); // prettier-ignore
    expect(ys).toHaveLength(2);
    // Otvor jde skrz krokve šikmo a ostění se rozevírá: výměny nechávají volný aspoň otvor ve střeše.
    expect(ys[1]! - ys[0]! - w.width).toBeGreaterThan(w.hi - w.lo - 1);
    // Přerušená krokev: dolní kus končí u dolní výměny, horní začíná u horní, vždy na straně od otvoru.
    const piece = (part: string) => w.of('rafter').filter((b) => b.generator?.key?.endsWith(`.${part}`));
    const [low, high] = [piece('d'), piece('h')];
    expect([low.length, high.length]).toEqual([1, 1]);
    expect(Math.max(low[0]!.start.y, low[0]!.end.y)).toBeCloseTo(ys[0]! - w.width / 2, 0);
    expect(Math.min(high[0]!.start.y, high[0]!.end.y)).toBeCloseTo(ys[1]! + w.width / 2, 0);
  });
});
