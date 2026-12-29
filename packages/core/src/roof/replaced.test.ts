// Výměna střechy a oken při rekonstrukci (rozhodnutí 6, revize 12-29): bouraná střecha leží nad domem spolu s novou.
// Okno, vikýř i vršek stěny patří té, která zůstane; osvětlení místnosti počítá jen okna její fáze.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { dormerHostAt } from '../dormer/host.ts';
import { vec } from '../geometry/index.ts';
import type { Status } from '../model/types.ts';
import { roomDaylight } from '../room/daylight.ts';
import { roofPlaneAt } from '../roof-window/place.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { roofAboveWall } from '../wall-roof/attach.ts';

const R = 'rozhodnutí 6 (stavy prvků)';
const roof = (f: Fixture, status: Status, lift: number) =>
  must(
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(0, 0), b: vec(12000, 8000) },
      shape: 'gable',
      slope: 40,
      overhang: 500,
      refOffset: 3000 + lift,
      status,
    })[0],
  );

describe(`${R}: nová střecha místo bourané`, () => {
  it.each([
    ['bouraná níž a nakreslená dřív', true, 500],
    ['bouraná níž a nakreslená později', false, 500],
    ['bouraná výš', true, -500],
  ])(`${R}: %s – okno, vikýř i stávající stěna jdou k nové`, (_n, oldFirst, lift) => {
    const f = fixture();
    let old = oldFirst ? roof(f, 'demolished', 0) : '';
    const next = roof(f, 'new', lift);
    old ||= roof(f, 'demolished', 0);
    const at = vec(6000, 2000);
    expect(roofPlaneAt(f.model, at, f.storeyId)?.roofId).toBe(next);
    expect(roofPlaneAt(f.model, at, f.storeyId, old)?.roofId).toBe(old);
    expect(dormerHostAt(f.model, at, f.storeyId)).toBe(next);
    const wall = (status: Status) => f.wall(f.line(vec(300, 300), vec(11000, 300), { status }));
    const above = (s: Status) => roofAboveWall(f.model, wall(s))?.id;
    expect([above('existing'), above('new'), above('demolished')]).toEqual([next, next, old]);
  });

  it(`${R}: jen bouraná střecha – stávající stěna se připojí k ní, nová nemá kam`, () => {
    const f = fixture();
    const old = roof(f, 'demolished', 0);
    const above = (status: Status) =>
      roofAboveWall(f.model, f.wall(f.line(vec(300, 300), vec(11000, 300), { status })))?.id;
    expect([above('existing'), above('new')]).toEqual([old, undefined]);
    expect(roofPlaneAt(f.model, vec(6000, 2000), f.storeyId)?.roofId).toBe(old);
  });
});

describe(`${R}: osvětlení místnosti`, () => {
  it(`${R}: bourané okno neosvětlí novou místnost a nové okno stávající`, () => {
    const f = fixture();
    const [w] = f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(8000, 4000),
      status: 'existing',
    });
    const window = (offset: number, status: Status) =>
      f.run('window.place', { wallId: w, template: 'okno-1k', offset, status });
    const room = (status: Status) =>
      f.run('room.create', { storeyId: f.storeyId, point: vec(4000, 2000), status })[0];
    const glass = (id: string | undefined) =>
      must(roomDaylight(f.model).find((d) => d.roomId === id)).wallGlass;
    const [now, was] = [room('new'), room('existing')];
    expect([glass(now), glass(was)]).toEqual([0, 0]);
    window(1000, 'existing');
    const one = glass(now);
    expect(one).toBeGreaterThan(0);
    expect(glass(was)).toBe(one);
    window(3000, 'demolished');
    expect([glass(now), glass(was)].map((x) => x / one)).toEqual([1, 2]);
    window(5000, 'new');
    expect([glass(now), glass(was)].map((x) => x / one)).toEqual([2, 2]);
  });
});
