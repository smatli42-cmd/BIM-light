// Návrh elektro K2, 3.3 a 3.4 (E2a): kam klik vloží prvek a výběr klikem do značky.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { furnitureFactsOf } from '../furniture/facts.ts';
import { room } from '../testing/fixture.ts';
import { electroAt } from './pick.ts';
import { electroPlaceAt } from './place-at.ts';
import { electroRoom } from './room.ts';
import { electroFixture, T } from './test-helpers.ts';

describe('návrh elektro K2 3.3: vkládání na stěnu a strop', () => {
  it('návrh elektro K2 3.3 / 1: typ na stěnu se přichytí na bližší líc, poloha po 10 mm', () => {
    const f = electroFixture();
    const r = electroPlaceAt(f.model, f.storeyId, T('socket'), vec(2004, -400));
    expect(r).toMatchObject({
      ok: true,
      snap: 'face',
      params: { wallId: f.wallId, offset: 2000, side: 'ref' },
    });
    expect(r.ok && r.point).toEqual({ x: 2000, y: -150 });
    const opp = electroPlaceAt(f.model, f.storeyId, T('socket'), vec(2000, 200));
    expect(opp.ok && opp.params).toMatchObject({ side: 'opp' });
  });

  it('návrh elektro K2 3.3 / 2: mezerník (flip) přehodí stranu stěny', () => {
    const f = electroFixture();
    const r = electroPlaceAt(f.model, f.storeyId, T('socket'), vec(2000, -400), { flip: true });
    expect(r.ok && r.params).toMatchObject({ side: 'opp' });
    expect(r.ok && r.point).toEqual({ x: 2000, y: 150 });
  });

  it('návrh elektro K2 3.3 / 4: typ na stěnu dál než 300 mm od líce se nevloží – „Klikni na stěnu“', () => {
    const f = electroFixture();
    expect(electroPlaceAt(f.model, f.storeyId, T('socket'), vec(2000, -451))).toEqual({
      ok: false,
      hint: 'Klikni na stěnu',
    });
  });

  it('návrh elektro K2 3.3 / 4b: klik v prodloužení stěny za koncem se počítá jako vzdálenost od konce', () => {
    const f = electroFixture();
    expect(electroPlaceAt(f.model, f.storeyId, T('socket'), vec(6400, -100))).toEqual({
      ok: false,
      hint: 'Klikni na stěnu',
    });
    const near = electroPlaceAt(f.model, f.storeyId, T('socket'), vec(6200, -200));
    expect(near.ok && near.params).toMatchObject({ wallId: f.wallId, offset: 6000, side: 'ref' });
  });

  it('zkušební stavby 2-7: bouraná místnost svítidlo ke středu nechytá a nedává mu své jméno', () => {
    const f = electroFixture();
    const wallIds = [f.wallId, ...room(f)];
    f.run('wall.setProperties', { wallIds, status: 'existing' });
    const [old] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Stará' });
    f.run('room.update', { roomId: old, status: 'demolished' });
    expect(electroPlaceAt(f.model, f.storeyId, T('lamp'), vec(2150, 1400))).toMatchObject({ snap: 'free' });
    const [now] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Nová' });
    expect(electroPlaceAt(f.model, f.storeyId, T('lamp'), vec(2150, 1400))).toMatchObject({
      snap: 'roomCenter',
    });
    const point = vec(2000, 1500);
    const [lamp] = f.run('electro.create', { typeId: T('lamp'), storeyId: f.storeyId, point });
    const el = f.model.electroElements[lamp as string];
    expect(el && electroRoom(f.model, el)?.id).toBe(now);
    const [bed] = f.run('item.place', { template: 'nightstand', storeyId: f.storeyId, point });
    expect(furnitureFactsOf(f.model, bed as string)?.roomId).toBe(now);
  });

  it('návrh elektro K2 3.3 / 3: stropní typ se do 300 mm přichytí ke středu místnosti, Shift = volný bod', () => {
    const f = electroFixture();
    room(f);
    f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const snap = electroPlaceAt(f.model, f.storeyId, T('lamp'), vec(2150, 1400));
    expect(snap).toMatchObject({ ok: true, snap: 'roomCenter' });
    expect(snap.ok && snap.point.x).toBeCloseTo(2000);
    // Stěna pomůcky v y = 0 (líc +150) zúží místnost: střed y = (150 + 3000) / 2.
    expect(snap.ok && snap.point.y).toBeCloseTo(1575);
    const free = electroPlaceAt(f.model, f.storeyId, T('lamp'), vec(2153, 1400), { free: true });
    expect(free).toMatchObject({ ok: true, snap: 'free', point: { x: 2150, y: 1400 } });
    const far = electroPlaceAt(f.model, f.storeyId, T('lamp'), vec(800, 700));
    expect(far).toMatchObject({ snap: 'free', params: { storeyId: f.storeyId, point: { x: 800, y: 700 } } });
  });
});

describe('návrh elektro K2 3.4: výběr klikem', () => {
  it('návrh elektro K2 3.4: klik do značky najde prvek, klik vedle ne', () => {
    const f = electroFixture();
    const [id] = f.run('electro.create', {
      typeId: T('socket'),
      wallId: f.wallId,
      offset: 2000,
      side: 'ref',
    });
    const view = f.model.views[f.viewId];
    if (!view) throw new Error('pohled');
    // Značka 4 mm na papíře × 1:50 = 200 mm od líce do místnosti.
    expect(electroAt(f.model, view, vec(2000, -250), 0)).toEqual([id]);
    expect(electroAt(f.model, view, vec(2600, -250), 0)).toEqual([]);
  });
});
