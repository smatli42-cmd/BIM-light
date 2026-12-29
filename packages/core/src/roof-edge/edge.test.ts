import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Roof } from '../roof/types.ts';
import { roofEdgeSolids } from './profiles.ts';
import { area3, roofLineLengths, roofPlaneAreas } from './report.ts';
import { roofSolidsCut, solidTriangles } from '../roof/solids.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { ROOF_LINES_SCHEDULE, ROOF_PLANES_SCHEDULE } from '../schedule/source-roofs.ts';

type F = ReturnType<typeof fixture>;
const TYPE = 'roof-type-tiles-240';

function roof(f: F, p: Record<string, unknown>): Roof {
  const [id] = f.run('roof.create', { storeyId: f.storeyId, typeId: TYPE, slope: 40, overhang: 500, ...p });
  return f.model.elements[id!] as Roof;
}
const rect = { a: vec(0, 0), b: vec(10000, 6000) };
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const lengths = (r: ReturnType<typeof roofLineLengths>, kind: string) =>
  r.filter((l) => l.kind === kind).map((l) => Math.round(l.length * 100) / 100);

describe('STAV-strechy P3: výměry střechy', () => {
  it('STAV-strechy P3 / 1: sedlová 10 × 6 m, 40°, přesah 500 – rovina 50,26 m², nad stavbou 39,16, přesah 11,10', () => {
    const f = fixture();
    const planes = roofPlaneAreas(f.model, roof(f, { rect, shape: 'gable' }));
    expect(planes).toHaveLength(2);
    for (const p of planes) {
      expect(p.area).toBeCloseTo(50.26, 2);
      expect(p.main).toBeCloseTo(39.16, 2);
      expect(p.overhang).toBeCloseTo(11.1, 2);
    }
  });

  it('kontrola výstupů 2026-12-29 (V-3): střešní okno se z plochy roviny odečte jako vikýř a komín', () => {
    const f = fixture();
    const r = roof(f, { rect, shape: 'gable', refOffset: 800 });
    const [id = ''] = f.run('roofWindow.place', { point: vec(5000, 1200), template: 'stresni-kyvne-78x118' });
    const at = f.model.slabOpenings[id]!.roofPlace!;
    const [cut, whole] = roofPlaneAreas(f.model, r).sort((a, b) => a.area - b.area);
    // Stavební otvor v rovině střechy: šířka × výška (rám 78 × 118 cm + spáry), jen v rovině okna nad stavbou.
    const hole = (at.width * at.height) / 1e6;
    expect(hole).toBeGreaterThan(0.78 * 1.18);
    expect(cut!.area).toBeCloseTo(whole!.area - hole, 6);
    expect(cut!.main).toBeCloseTo(whole!.main - hole, 6);
    expect(cut!.overhang).toBeCloseTo(11.1, 2);
    // Vrchní vrstva (tašky) ve 3D má stejnou díru.
    const tiles = (plane: number) => {
      const own = roofSolidsCut(f.model, r).filter((s) => s.plane === plane);
      const top = Math.max(...own.map((s) => s.layer));
      return sum(own.filter((s) => s.layer === top).map((s) => area3(s.top)));
    };
    expect(tiles(whole!.plane) - tiles(cut!.plane)).toBeCloseTo(hole, 3);
  });

  it('STAV-strechy P3 / 1: podbití okapu a štítu z typu se sečte po rovinách', () => {
    const f = fixture();
    f.run('roofType.setOverhang', { typeId: TYPE, eave: { thickness: 20 }, gable: { thickness: 20 } });
    const planes = roofPlaneAreas(f.model, roof(f, { rect, shape: 'gable' }));
    for (const p of planes) {
      expect(p.soffitEave).toBeGreaterThan(4);
      expect(p.soffitGable).toBeGreaterThan(1);
    }
  });

  it('STAV-strechy P3 / 2: valba – součet rovin = půdorys / cos sklonu, nad stavbou = 60 m² / cos', () => {
    const f = fixture();
    const planes = roofPlaneAreas(f.model, roof(f, { rect, shape: 'hip' }));
    const cos = Math.cos((40 * Math.PI) / 180);
    expect(sum(planes.map((p) => p.area))).toBeCloseTo(77 / cos, 1);
    expect(sum(planes.map((p) => p.main))).toBeCloseTo(60 / cos, 1);
  });

  it('STAV-strechy P3 / 3: sedlová – hřeben 11,0 m, okap 2 × 11,0, štít 4 × 4,57', () => {
    const f = fixture();
    const lines = roofLineLengths(f.model, roof(f, { rect, shape: 'gable' }));
    expect(lengths(lines, 'ridge')).toEqual([11]);
    expect(lengths(lines, 'eave')).toEqual([11, 11]);
    expect(lengths(lines, 'gable')).toEqual([4.57, 4.57, 4.57, 4.57]);
    expect(lines.find((l) => l.kind === 'ridge')?.element).toBe('Hřebenáč');
    expect(lines.find((l) => l.kind === 'gable')?.element).toBe('Závětrná lišta');
  });

  it('STAV-strechy P3 / 4: valba má nároží, L úžlabí; délky ve 3D', () => {
    const f = fixture();
    const hip = roofLineLengths(f.model, roof(f, { rect, shape: 'hip' }));
    expect(lengths(hip, 'hip')).toHaveLength(4);
    expect(lengths(hip, 'hip')[0]).toBeGreaterThan(Math.hypot(3500, 3500) / 1000);
    const outline = [
      vec(0, 0),
      vec(10000, 0),
      vec(10000, 4000),
      vec(4000, 4000),
      vec(4000, 10000),
      vec(0, 10000),
    ];
    const l = roofLineLengths(f.model, roof(f, { outline, shape: 'hip' }));
    expect(l.filter((x) => x.kind === 'valley')).toHaveLength(1);
    expect(l.find((x) => x.kind === 'valley')?.element).toBe('Úžlabní plech');
  });

  it('STAV-strechy P3 / 1, 3: předvolby výkazu sečtou roviny a hrany po druzích', () => {
    const f = fixture();
    roof(f, { rect, shape: 'gable' });
    const planes = computeSchedule(f.model, ROOF_PLANES_SCHEDULE);
    expect(planes.rows.filter((r) => r.kind === 'item')).toHaveLength(2);
    const lines = computeSchedule(f.model, ROOF_LINES_SCHEDULE);
    const ridge = lines.rows.find((r) => r.kind === 'item' && r.cells.kind === 'hřeben');
    expect(ridge?.cells.length).toBeCloseTo(11, 2);
  });
});

describe('STAV-strechy P3: čelní prkno a žlab', () => {
  it('STAV-strechy P3 / 5: prkno po okapu a štítu, žlab jen po okapu; délky po hraně', () => {
    const f = fixture();
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: { edges: 'eave-gable' }, gutter: {} });
    const solids = roofEdgeSolids(f.model, roof(f, { rect, shape: 'gable' }));
    const fascia = solids.filter((s) => s.profile === 'fascia');
    const gutter = solids.filter((s) => s.profile === 'gutter');
    expect(fascia).toHaveLength(6);
    expect(gutter.map((s) => Math.round(s.length))).toEqual([11000, 11000]);
    const t = f.model.roofTypes[TYPE]!.edgeProfiles!;
    expect(t.gutter).toMatchObject({ shape: 'half', size: 125 });
    expect(f.model.materials[t.gutter!.materialId]?.category).toBe('Kov');
    expect(t.fascia).toMatchObject({ thickness: 24, height: 200 });
  });

  it('STAV-strechy P3 / 5: žlab leží vně prkna, horní okraj nad spodním lícem krokví', () => {
    const f = fixture();
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: {}, gutter: { shape: 'box', size: 100 } });
    const r = roof(f, { rect: { a: vec(0, 0), b: vec(10000, 6000) }, shape: 'gable' });
    const [fascia, gutter] = ['fascia', 'gutter'].map((k) =>
      roofEdgeSolids(f.model, r).find((s) => s.profile === k && s.bottom[0]!.y < 0),
    );
    const ys = (s: typeof fascia) => s!.bottom.map((p) => p.y);
    expect(Math.min(...ys(gutter))).toBeCloseTo(Math.min(...ys(fascia)) - 100, 0);
    expect(Math.max(...gutter!.bottom.map((p) => p.z))).toBeGreaterThan(fascia!.bottom[0]!.z);
  });

  it('STAV-strechy P3 / 6: valba – žlab obíhá dokola, rohy na pokos (konce se potkají)', () => {
    const f = fixture();
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, gutter: { size: 150 } });
    const solids = roofEdgeSolids(f.model, roof(f, { rect, shape: 'hip' }));
    expect(solids).toHaveLength(4);
    const ends = solids.flatMap((s) => [s.bottom[0]!, s.top[0]!]);
    for (const p of ends) {
      const twin = ends.filter((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.01);
      expect(twin).toHaveLength(2);
    }
    // Uzavřená tělesa (prkno i žlab na všech stranách): normály ven, objem = průřez × délka.
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: {} });
    const all = roofEdgeSolids(f.model, roof(f, { rect, shape: 'hip' }));
    for (const s of all) {
      const vol = solidTriangles(s).reduce(
        (v, [a, b, c]) =>
          v +
          (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6,
        0,
      );
      expect(vol).toBeGreaterThan(0);
      if (s.profile === 'fascia') expect(vol / (24 * 200 * s.length)).toBeCloseTo(1, 1);
    }
  });

  it('STAV-strechy P3 / 6: i u zkoseného rohu (135°) běží prkno a žlab rovnoběžně s okapem', () => {
    const f = fixture();
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: {}, gutter: { size: 150 } });
    const outline = [vec(0, 0), vec(10000, 0), vec(10000, 4000), vec(8000, 6000), vec(0, 6000)];
    const edges = outline.map(() => ({ kind: 'slope', slope: 30, overhang: 500 }));
    const solids = roofEdgeSolids(f.model, roof(f, { outline, edges }));
    expect(solids).toHaveLength(10);
    for (const s of solids)
      s.bottom.forEach((p, i) => {
        const q = s.top[i]!;
        const angle = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
        expect(Math.abs(angle / 45 - Math.round(angle / 45))).toBeLessThan(1e-6);
      });
  });

  it('STAV-strechy P3 / 7: null profil odebere, neplatná velikost žlabu se odmítne', () => {
    const f = fixture();
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: {}, gutter: {} });
    f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: null });
    expect(f.model.roofTypes[TYPE]!.edgeProfiles).toMatchObject({ fascia: null, gutter: { size: 125 } });
    expect(() => f.run('roofType.setEdgeProfiles', { typeId: TYPE, gutter: { size: 80 } })).toThrow();
  });
});
