// Objem a světlá výška místnosti pod stropem, který kryje jen její část (zkouška podkroví 31. 12. 2026). Místnost je
// 7,2 × 5,0 m, podlaží 3 000; čísla jsou spočítaná ručně.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { roomGeometry } from '../room/geometry.ts';
import type { Room } from '../room/types.ts';
import { roomList } from '../queries/rooms.ts';
import { ROOMS_SOURCE } from '../schedule/source-rooms.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { stampLines } from '../room/draw.ts';
import { stampValue } from '../room/stamp.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { clearHeightRange, prevailingHeight } from './heights-text.ts';
import { ATTIC, atticRoom } from './testing-attic.ts';
import { box, flat } from './testing.ts';
import { roomHeights } from './zones.ts';

const P = 'zkouska-podkrovi 31. 12. 2026 / objem místnosti';
type F = ReturnType<typeof flat>['f'];

/** Deska se spodním lícem `bottom` nad podlahou. */
function slab(f: F, outline: Vec2[], bottom: number): Id {
  const typeId = Object.values(f.model.slabTypes).find((t) => t.loadBearing)?.id;
  const [id = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, outline });
  const l = slabLevels(f.model, f.model.elements[id] as Slab);
  f.run('slab.update', { slabIds: [id], topOffset: bottom + l.top - l.bottom });
  return id;
}
const bare = () => {
  const t = flat(false);
  const geo = () => roomGeometry(t.f.model, t.room());
  const zones = () =>
    roomHeights(t.f.model, t.room())
      .zones.map((z) => z.height)
      .sort((a, b) => a - b);
  return { ...t, geo, zones, slab: (o: Vec2[], z: number) => slab(t.f, o, z), m3: () => geo().volume / 1e9 };
};

describe(P, () => {
  it(`${P} 1: deska nad třetinou místnosti sníží jen svou část`, () => {
    const t = bare();
    t.slab(box(-300, -300, 2400, 5300), 2500);
    expect(t.zones()).toEqual([2500, 3000]);
    // 2,4 × 5 × 2,5 + 4,8 × 5 × 3,0
    expect(t.m3()).toBeCloseTo(30 + 72, 6);
    expect([t.geo().height, t.geo().area / 1e6]).toEqual([2500, 36]);
  });

  it(`${P} 1: deska nad dvěma třetinami nechá zbytek až k podlaží`, () => {
    const t = bare();
    t.slab(box(-300, -300, 4800, 5300), 2500);
    // 4,8 × 5 × 2,5 + 2,4 × 5 × 3,0
    expect(t.m3()).toBeCloseTo(60 + 36, 6);
    expect(t.geo().structureHeight).toBe(2500);
  });

  it(`${P} 2: jeden strop přes celou místnost má stejná čísla, i s mezerou u stěny a otvorem pro schodiště`, () => {
    const t = bare();
    t.slab(box(20, 20, 7180, 4980), 2800);
    expect(t.zones()).toEqual([2800]);
    expect(t.m3()).toBeCloseTo(36 * 2.8, 9);
    const u = bare();
    const id = u.slab(box(-300, -300, 7500, 5300), 2800);
    u.f.run('slabOpening.create', {
      ...{ storeyId: u.f.storeyId, slabIds: [id], outline: box(1000, 1000, 2000, 4000) },
    });
    expect(u.zones()).toEqual([2800]);
    expect(u.m3()).toBeCloseTo(36 * 2.8, 9);
  });

  it(`${P} 2: pevně zadaná výška se deskou nemění`, () => {
    const t = bare();
    t.f.run('room.update', { roomId: t.roomId, top: { kind: 'height', value: 2700 } });
    t.slab(box(-300, -300, 2400, 5300), 2500);
    expect(t.m3()).toBeCloseTo(36 * 2.7, 9);
  });

  it(`${P} 2: strop ze dvou desek ve stejné výšce je jeden strop`, () => {
    const t = bare();
    t.slab(box(-300, -300, 3000, 5300), 2600);
    t.slab(box(3000, -300, 5000, 5300), 2600);
    t.slab(box(5000, -300, 7500, 5300), 2600);
    expect(t.zones()).toEqual([2600]);
    expect(t.m3()).toBeCloseTo(36 * 2.6, 9);
    expect(t.geo().structureHeight).toBe(2600);
  });

  it(`${P} 3: dva stropy vedle sebe a snížený pás u stěny dají přesný součet`, () => {
    const t = bare();
    t.slab(box(-300, -300, 3000, 5300), 2400);
    t.slab(box(3000, -300, 7500, 5300), 2800);
    expect(t.m3()).toBeCloseTo(15 * 2.4 + 21 * 2.8, 6);
    // Pás 1 m u severní stěny pod oběma: 7,2 × 1 × 2,2.
    t.slab(box(-300, 4000, 7500, 5300), 2200);
    expect(t.m3()).toBeCloseTo(7.2 * 2.2 + 12 * 2.4 + 16.8 * 2.8, 6);
    expect(t.zones()).toEqual([2200, 2400, 2800]);
  });

  it(`${P} 3: mezipodesta ve výšce 1 300 stropem není`, () => {
    const t = bare();
    t.slab(box(-300, -300, 2400, 5300), 1300);
    expect(t.zones()).toEqual([3000]);
    expect(t.m3()).toBeCloseTo(36 * 3, 9);
  });

  it(`${P} 3: strop ze tří desek v různé výšce má konstrukci u nejvyšší z nich, ne u podlaží`, () => {
    const t = bare();
    t.slab(box(-300, -300, 2400, 5300), 2400);
    t.slab(box(2400, -300, 4800, 5300), 2600);
    t.slab(box(4800, -300, 7500, 5300), 2800);
    expect(t.m3()).toBeCloseTo(12 * (2.4 + 2.6 + 2.8), 6);
    expect(t.geo().structureHeight).toBe(2800);
  });

  it(`${P} 3: bouraný strop novou místnost nesníží`, () => {
    const t = bare();
    const id = t.slab(box(-300, -300, 2400, 5300), 2500);
    t.f.run('slab.update', { slabIds: [id], status: 'demolished' });
    expect(t.zones()).toEqual([3000]);
  });

  it(`${P} 3: podhled pod dvěma stropy: kde je deska níž, platí deska`, () => {
    const t = bare();
    t.slab(box(-300, -300, 3000, 5300), 2400);
    t.slab(box(3000, -300, 7500, 5300), 2800);
    t.add({ points: box(0, 0, 5000, 5000), clearHeight: 2600 });
    // 3 × 5 × 2,4 + 2 × 5 × 2,6 + 2,2 × 5 × 2,8
    expect(t.m3()).toBeCloseTo(36 + 26 + 30.8, 6);
  });

  it(`${P} 6: razítko píše rozsah (podhledy, rozhodnutí 2), výchozí razítko bez podhledu se nemění`, () => {
    const t = bare();
    t.slab(box(-300, -300, 2400, 5300), 2500);
    expect(stampValue(t.f.model, t.room(), t.geo(), 'height')).toBe('sv. v. 2 500–3 000');
    const lines = stampLines(t.f.model, t.room(), t.geo(), { fields: ['area'], ceilingHeight: true });
    expect(lines.map((l) => l.text)).toEqual(['36,00 m²']);
  });

  it(`${P} 6, 7: panel, výkaz a dotazy pro AI mají stejná čísla a řeknou, že výšek je víc`, () => {
    const t = bare();
    t.slab(box(-300, -300, 2400, 5300), 2500);
    const h = roomHeights(t.f.model, t.room());
    expect(clearHeightRange(h)).toBe('2 500–3 000');
    expect(prevailingHeight(h).height).toBe(3000);
    expect(prevailingHeight(h).share).toBeCloseTo(2 / 3, 9);
    const def = {
      ...{ id: 'x', name: 'x', source: 'rooms', fields: ['height', 'volume'], groupBy: [], sortBy: [] },
      filter: { storeyIds: [], statuses: [], variants: 'main' },
    } as unknown as ScheduleDef;
    expect(ROOMS_SOURCE.rows(t.f.model, def)[0]).toMatchObject({ height: '2500–3000', volume: 102 });
    expect(roomList.run(t.f.model, {})).toMatchObject([{ height: 2500, maxHeight: 3000, volume: 102 }]);
    // Jediná výška zůstává číslem.
    t.f.run('room.update', { roomId: t.roomId, top: { kind: 'height', value: 2700 } });
    expect(ROOMS_SOURCE.rows(t.f.model, def)[0]?.height).toBe(2700);
  });

  it(`${P} 7: skříň se dolištuje ke stropu nad sebou, ne k nejnižšímu v místnosti`, () => {
    const t = bare();
    t.slab(box(-300, -300, 2400, 5300), 2500);
    const gap = (x: number) => {
      const [cabinetId = ''] = t.f.run('cabinet.create', {
        ...{ storeyId: t.f.storeyId, point: { x, y: 2000 }, width: 800, height: 2450, depth: 600, doors: 1 },
      });
      t.f.run('cabinet.fitFillers', { cabinetId, sides: ['top'] });
      return t.f.model.cabinets[cabinetId]?.boards.find((b) => b.gen === 'filler-t')?.width;
    };
    expect(gap(1000)).toBe(50);
    // Pod 3 000 zbývá 550, to už lišta nezakryje.
    expect(gap(5000)).toBeUndefined();
  });

  it(`${P} 7: strop a malba jdou po částech`, () => {
    const t = bare();
    t.slab(box(-300, -300, 4800, 5300), 2200);
    const s = roomSurfaces(t.f.model, t.room());
    const sum = (place: string) => s.filter((x) => x.place === place).reduce((a, x) => a + x.area, 0) / 1e6;
    expect(s.filter((x) => x.place === 'ceiling').map((x) => x.area / 1e6)).toEqual([24, 12]);
    // Obvod 24,4 × 3,0 bez pásu 0,8 nad nižším stropem (4,8 + 5 + 4,8).
    expect(sum('wall')).toBeCloseTo(24.4 * 3 - 14.6 * 0.8, 4);
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
  });
});

describe(`${P} v podkroví`, () => {
  const TAN = Math.tan((ATTIC.slope * Math.PI) / 180);
  /** Střecha nad podlahou u okapové stěny (bez podhledu). */
  const setup = () => {
    const t = atticRoom();
    const low = t.low() - (t.f.model.storeys[t.f.storeyId]?.elevation ?? 0);
    return { ...t, low0: low, half: ATTIC.width / 2, len: ATTIC.length };
  };
  /** Průřez pod šikminou od stěny po výšku `h` (mm²), na jedné polovině pokoje. */
  const cut = (low: number, half: number, h: number) => {
    const x = Math.min(half, (h - low) / TAN);
    return ((low + Math.min(h, low + x * TAN)) / 2) * x + (half - x) * h;
  };

  it(`${P} 5: strop přes celý pokoj a šikminy sedí s ručním výpočtem, plocha od 1,30 m se nezmění`, () => {
    const t = setup();
    const area = t.geo().area;
    slab(t.f, box(-300, -300, t.half * 2 + 300, t.len + 300), 2300);
    expect(t.geo().volume / 1e9).toBeCloseTo((2 * cut(t.low0, t.half, 2300) * t.len) / 1e9, 5);
    expect(t.geo().area).toBeCloseTo(area, 3);
  });

  it(`${P} 5: strop napojený na střechu sahá až k ní, i když je jeho obrys užší`, () => {
    const t = setup();
    const id = slab(t.f, box(900, -300, t.half * 2 - 900, t.len + 300), 2300);
    t.f.run('slab.joinRoof', { slabId: id, roofId: t.roofId });
    expect(t.geo().volume / 1e9).toBeCloseTo((2 * cut(t.low0, t.half, 2300) * t.len) / 1e9, 4);
  });

  it(`${P} 5: strop jen nad částí délky pokoje, zbytek je otevřený do krovu`, () => {
    const t = setup();
    const area = t.geo().area;
    const before = t.geo().volume;
    slab(t.f, box(-300, -300, t.half * 2 + 300, 2000), 2300);
    const top = roomHeights(t.f.model, t.f.model.rooms[t.roomId] as Room).highest;
    const by = 2 * (cut(t.low0, t.half, 3000) - cut(t.low0, t.half, 2300)) * 2000;
    expect((before - t.geo().volume) / 1e9).toBeCloseTo(by / 1e9, 5);
    expect(top).toBeLessThanOrEqual(3000);
    expect(t.geo().area).toBeCloseTo(area, 3);
  });
});
