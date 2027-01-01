// Výkazy kolem vikýře proti ručnímu výpočtu (nález z praxe 2026-12-28) na scéně vikyr-siroky: valba 28,6 × 19 m,
// 22°, přesah 0,5 m; vikýř 19,31 m se sklonem 3°, čelo v líci fasády, devět oken 1,5 × 1,5 m.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec } from '../geometry/index.ts';
import { roofEdgeSolids } from '../roof-edge/index.ts';
import { roofLineLengths, roofPlaneAreas } from '../roof-edge/report.ts';
import { computeSchedule, scheduleToCsv } from '../schedule/index.ts';
import { ROOF_LINES_SCHEDULE, ROOF_PLANES_SCHEDULE } from '../schedule/source-roofs.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { fixture } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import { WIDE_DORMER_SCENE } from './scenes-vikyr-siroky.ts';

const P = 'prvky stavby 15 / nález 2026-12-28 výkazy kolem vikýře';
const COS = Math.cos((22 * Math.PI) / 180);
/** Šířka vikýře a délka otvoru v půdorysu: od okapu (přesah 0,5) po styk horních líců střech (m). */
const [WIDTH, OVER, HOLE] = [19.31, 0.5, 3.9369];

function scene() {
  const f = fixture();
  WIDE_DORMER_SCENE.build(f as never);
  const roofs = Object.values(f.model.elements).filter((e) => e.category === 'roof');
  const main = roofs.find((r) => !r.joinRoof)!;
  const part = (key: string) =>
    Object.values(f.model.elements).find((e) => e.category === 'wall' && e.generator?.key === key) as Wall;
  return { f, main, part };
}

describe(P, () => {
  it(`${P}: výkaz střech odečte z hlavní střechy otvor pod vikýřem, zvlášť nad stavbou a v přesahu`, () => {
    const { f, main } = scene();
    const [front, side, back] = roofPlaneAreas(f.model, main);
    // Celá rovina: lichoběžník (29,6 + 9,6) / 2 × 10 ve sklonu; protější rovina zůstane celá.
    const whole = (((29.6 + 9.6) / 2) * 10) / COS;
    expect(back!.area).toBeCloseTo(whole, 2);
    expect(side!.area).toBeCloseTo((20 * 10) / 2 / COS, 2);
    // Otvor 19,31 × (0,5 + 3,9369) ve sklonu = 92,41 m².
    expect(front!.area).toBeCloseTo(whole - (WIDTH * (OVER + HOLE)) / COS, 2);
    expect(front!.area).toBeCloseTo(118.99, 2);
    expect(back!.main - front!.main).toBeCloseTo((WIDTH * HOLE) / COS, 2);
    expect(back!.overhang - front!.overhang).toBeCloseTo((WIDTH * OVER) / COS, 2);
    const cells = computeSchedule(f.model, ROOF_PLANES_SCHEDULE).rows.map((r) => Number(r.cells['area']));
    expect(cells.some((a) => Math.abs(a - 118.99) < 0.006)).toBe(true);
  });

  it(`${P}: klempířské prvky, žlab i podbití v přerušeném okapu nejsou`, () => {
    const { f, main } = scene();
    const eaves = () => roofLineLengths(f.model, main).filter((l) => l.kind === 'eave');
    const total = (ls: readonly { length: number }[]) => ls.reduce((s, l) => s + l.length, 0);
    // Obvod okapu 2 × (29,6 + 20) bez šířky vikýře; zbydou dva kusy po (29,6 − 19,31) / 2 = 5,145 m.
    expect(total(eaves())).toBeCloseTo(2 * (29.6 + 20) - WIDTH, 3);
    expect(eaves().filter((l) => Math.abs(l.length - 5.145) < 1e-6)).toHaveLength(2);
    const other = roofLineLengths(f.model, main).filter((l) => l.kind !== 'eave');
    expect(other.map((l) => l.kind).sort()).toEqual(['hip', 'hip', 'hip', 'hip', 'ridge']);
    expect(computeSchedule(f.model, ROOF_LINES_SCHEDULE).rows.length).toBeGreaterThan(2);
    f.run('roofType.setEdgeProfiles', { typeId: main.typeId, fascia: null, gutter: {} });
    const gutters = roofEdgeSolids(f.model, main).filter((s) => s.profile === 'gutter');
    expect(total(gutters) / 1000).toBeCloseTo(total(eaves()), 3);
    expect(roofSoffits(f.model, main)).toEqual([]);
  });

  it.each([false, true])(
    `${P}: výkaz povrchů má vnitřní líc čela a boky jen vnitřním lícem (odpojený vikýř: %s)`,
    (detached) => {
      const { f, part } = scene();
      const [knee] = Object.values(f.model.openings).filter((o) => o.width === 19310);
      const parts = ['front', 'cheekA', 'cheekB'].map((k) => part(k).id);
      const [front, ...cheeks] = parts;
      if (detached) f.run('dormer.detach', { dormerIds: Object.keys(f.model.dormers ?? {}) });
      const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(14300, 9000) });
      const rows = roomSurfaces(f.model, f.model.rooms[roomId!]!);
      const of = (id?: string) => rows.filter((r) => r.wallId === id && r.place === 'wall');
      const sum = (id?: string) => of(id).reduce((s, r) => s + r.area, 0) / 1e6;
      // Čelo: mezi boky 19,31 − 2 × 0,2575, výška pod střechou vikýře 2,5995, minus devět oken
      // (1,5 − 2 × 0,0125) × (1,5 − 0,0125) po omítku v ostění.
      // Pod začátkem boků (od podlahy po šikminu, 1,10 m) jde čelo až do kraje: 2 × 0,2575 × 1,10.
      // Boky stojí až nad obložením šikminy (desky a fólie, svisle 15 mm), čelo za ním pokračuje.
      const corners = 2 * 0.2575 * (1.1 + 0.015);
      expect(sum(front)).toBeCloseTo((WIDTH - 2 * 0.2575) * 2.5995 + corners - 9 * 1.475 * 1.4875, 2);
      expect(new Set(of(front).map((r) => r.side))).toEqual(new Set(['ref']));
      // Bok: lichoběžník délky 3,2566 od líce nadezdívky, výška 2,6017 − 1,1061 vpředu a 2,7724 − 2,4219 vzadu, obojí
      // bez obložení šikminy pod ním.
      for (const c of cheeks) {
        expect(of(c).map((r) => r.side)).toEqual(['ref']);
        expect(sum(c)).toBeCloseTo(3.2566 * ((2.6017 - 1.1061 + 2.7724 - 2.4219) / 2 - 0.015), 2);
      }
      // Nadezdívka: jen vedle vikýře, 2 × (4,645 − 0,3) × 1,1061; ostění jejího otvoru není.
      expect(sum(knee!.hostId)).toBeCloseTo(2 * 4.345 * 1.1061, 2);
      expect(rows.filter((r) => r.openingId === knee!.id)).toEqual([]);
    },
  );

  it(`${P}: řádek střechy vikýře je ve výkazu i v CSV poznat a dva vikýře jdou rozlišit`, () => {
    const { f, main } = scene();
    const marks = () => computeSchedule(f.model, ROOF_PLANES_SCHEDULE).rows.map((r) => r.cells['mark']);
    expect(marks().filter((x) => x === 'R1')).toHaveLength(4);
    expect(marks()).toContain('R1, vikýř V1');
    expect(scheduleToCsv(computeSchedule(f.model, ROOF_PLANES_SCHEDULE))).toContain('R1, vikýř V1');
    const typeId = Object.values(f.model.dormers ?? {})[0]!.settings.typeId;
    const small = { width: 2000, frontHeight: 1200, eaveDistance: 1500, roofTo: 'slope', slope: 5 };
    f.run('dormer.create', { roofId: main.id, edge: 2, along: 14300, typeId, ...small });
    expect(marks()).toEqual(expect.arrayContaining(['R1, vikýř V1 č. 1', 'R1, vikýř V1 č. 2']));
    f.run('dormer.detach', { dormerIds: Object.keys(f.model.dormers ?? {}) });
    expect(marks()).toEqual(expect.arrayContaining(['R1, vikýř 1', 'R1, vikýř 2']));
    expect(marks().filter((x) => x === 'R1')).toHaveLength(4);
  });
});
