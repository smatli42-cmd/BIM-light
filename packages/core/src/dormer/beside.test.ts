// Zkouška vydání 6 (docs/revize/2027-01-01-zkouska-vydani-6.md): vikýř v podkroví se stropem, příčkou a věncem.
import { describe, expect, it } from 'vitest';
import { solvedCeiling } from '../ceiling/solve.ts';
import { checkRingBeams } from '../check/ring-beams.ts';
import { intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { openingReveal } from '../reveal/build.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture } from '../testing/fixture.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import type { Wall } from '../wall/types.ts';
import { dormerCeiling } from './ceiling-part.ts';

const Z = 'zkouska-vydani-6';

/** Dům 16 × 14 m, nadezdívka 1 200, střecha 22°; vikýř v líci fasády s rovným podhledem +2 700. */
function attic() {
  const f = fixture();
  const height = (value: number) => ({
    ...{ baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value } },
  });
  // Referenční čára zdi je vnitřní líc (315 mm), okap střechy vnější líc jádra.
  const walls = f
    .run('wall.chain', {
      ...{
        storeyId: f.storeyId,
        typeId: f.type('Obvodová zateplená 465'),
        closed: true,
        height: height(1200),
      },
      points: [vec(315, 315), vec(315, 13685), vec(15685, 13685), vec(15685, 315)],
    })
    .filter((id) => f.model.elements[id]?.category === 'wall');
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22 },
    ...{ rect: { a: vec(0, 0), b: vec(16000, 14000) }, overhang: 600, refOffset: 1200 },
  });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  const dormer = () =>
    f.run('dormer.create', {
      ...{ roofId, edge: 0, along: 6000, front: 'facade', eaveDistance: 0, width: 5000, window: false },
      ...{ frontHeight: 3000, roofTo: 'slope', slope: 3, flatCeiling: true, clearHeight: 2700 },
    })[0] as string;
  const plan = (dormerId: string): readonly PlanePolygon[] => {
    const c = dormerCeiling(f.model, dormerId);
    return (c && solvedCeiling(f.model, c.id)?.plan) ?? [];
  };
  return { f, walls, roofId, dormer, plan, height };
}
const poly = (...outer: Vec2[]): PlanePolygon => ({ outer, holes: [] });
const common = (a: readonly PlanePolygon[], b: PlanePolygon) => polygonsArea(intersectPolys(a, [b]));

describe(Z, () => {
  it(`${Z} / 1: rovný podhled vikýře končí u stropu podkroví ve stejné výšce, nižší strop ho nezkrátí`, () => {
    for (const [lower, kept] of [
      [0, false],
      [150, true],
    ] as const) {
      const s = attic();
      const id = s.dormer();
      const whole = polygonsArea(s.plan(id));
      const band = poly(vec(1000, 2000), vec(11000, 2000), vec(11000, 8000), vec(1000, 8000));
      const before = common(s.plan(id), band);
      expect(before).toBeGreaterThan(1e6);
      const [slabId] = s.f.run('slab.create', {
        ...{ storeyId: s.f.storeyId, typeId: 'slab-type-ceiling-attic', slabFunction: 'ceiling' },
        ...{ topOffset: 2914 - lower, rect: { a: vec(1000, 2000), b: vec(11000, 8000) } },
      });
      expect(slabId).toBeTruthy();
      expect(common(s.plan(id), band)).toBeCloseTo(kept ? before : 0, -2);
      expect(polygonsArea(s.plan(id))).toBeCloseTo(kept ? whole : whole - before, -2);
    }
  });

  it(`${Z} / 2: příčka vyšší než podhled vikýře podhled přeruší, nižší pod ním projde`, () => {
    for (const [top, cut] of [
      [2830, true],
      [2700, false],
    ] as const) {
      const s = attic();
      const id = s.dormer();
      s.f.run('wall.create', {
        ...{ storeyId: s.f.storeyId, typeId: s.f.type('Příčka 125'), height: s.height(top) },
        path: { kind: 'line', start: vec(6000, 500), end: vec(6000, 6000) },
      });
      const middle = poly(vec(5800, 800), vec(6200, 800), vec(6200, 1800), vec(5800, 1800));
      expect(common(s.plan(id), middle)).toBeCloseTo((cut ? 400 - 125 : 400) * 1000, 0);
    }
  });

  it(`${Z} / 3 a 5: přerušená nadezdívka nemá nahoře omítku ve vzduchu ani hlášení o otvoru ve věnci`, () => {
    const s = attic();
    s.f.run('wall.setRingBeam', { wallIds: s.walls, height: 250 });
    s.dormer();
    const gap = Object.values(s.f.model.openings).find((o) => s.walls.includes(o.hostId));
    expect(gap).toBeTruthy();
    const reveal = openingReveal(s.f.model, gap!, s.f.wall(gap!.hostId));
    // Omítka zalomená do ostění zůstává po stranách, nahoře žádná vrstva otvor nezmenší.
    expect(reveal!.stack.own.some((o) => o.side > 0)).toBe(true);
    expect(reveal!.stack.own.every((o) => !o.top)).toBe(true);
    expect(checkRingBeams(s.f.model).filter((x) => x.kind === 'openingInRing')).toEqual([]);
  });

  it(`${Z} / 6: zdivo, věnec a plocha nadezdívky přerušené vikýřem odpovídají ručnímu výpočtu`, () => {
    const s = attic();
    s.f.run('wall.setRingBeam', { wallIds: s.walls, height: 250 });
    const south = s.walls.find((id) => {
      const p = s.f.wall(id).path;
      return p.start.y < 1000 && p.end.y < 1000;
    })!;
    const read = () => {
      const q = wallQuantities(s.f.model, s.f.wall(south), 0);
      const ring = q.layers.find((l) => l.part === 'ring')!;
      const core = q.layers.find((l) => !l.part && l.span.layer.function === 'core')!;
      return { q, ring, core };
    };
    const whole = read();
    s.dormer();
    const cut = read();
    // Vikýř široký 5 000 ubere 5 m délky. Zeď bez pozednice jde až pod střechu: uprostřed zdiva 300 je vysoká
    // 1 200 + 150 × tg 22°, z toho 250 je věnec.
    expect(whole.ring.ring!.length - cut.ring.ring!.length).toBeCloseTo(5, 3);
    expect(whole.ring.volume - cut.ring.volume).toBeCloseTo(5 * 0.3 * 0.25, 4);
    expect(whole.core.volume - cut.core.volume).toBeCloseTo(
      5 * 0.3 * (1.2 + 0.15 * Math.tan((22 * Math.PI) / 180) - 0.25),
      3,
    );
    const mean = cut.q.grossArea / cut.q.length;
    expect(cut.q.netArea).toBeCloseTo((cut.q.length - 5) * mean, 1);
  });

  it(`${Z} / 8: rozdělený bok živého vikýře nezmizí, objem obou částí je stejný jako před dělením`, () => {
    const s = attic();
    s.dormer();
    const cheek = Object.values(s.f.model.elements).find(
      (e) => e.category === 'wall' && e.generator?.key === 'cheekA',
    ) as Wall;
    const volume = (id: string) =>
      wallSolids(s.f.model, s.f.wall(id)).reduce((sum, x) => sum + solidVolume(x), 0) / 1e9;
    const before = volume(cheek.id);
    const { start, end } = cheek.path;
    const middle = vec((start.x + end.x) / 2, (start.y + end.y) / 2);
    const [other = ''] = s.f.run('wall.split', { wallId: cheek.id, point: middle });
    expect(volume(other)).toBeGreaterThan(before / 4);
    expect(volume(cheek.id) + volume(other)).toBeCloseTo(before, 2);
  });
});
