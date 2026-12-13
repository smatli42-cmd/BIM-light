// Místnost se vybírá jen za popisku (pokyn uživatele 2026-12-13, jako tag v Revitu) a tah posouvá vybraný
// prvek, i když je v místě stisku jiný (základ 25).
import {
  buildSample,
  cabinetsAt,
  findSample,
  roomsAt,
  roomStampsAt,
  sequentialIds,
  type Id,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { hitAt } from './hits.ts';
import { Session } from '../session/session.ts';
import { at, attachPlan } from '../testing/house-session.ts';

/** Šatna se skříní S1 a místností; popisku místnosti jde posunout nad skříň. */
function scene() {
  const sample = findSample('interier');
  if (!sample) throw new Error('Ukázka „interier“ chybí');
  const s = new Session(buildSample(sample, sequentialIds()));
  const cabinet = Object.keys(s.model.cabinets)[0] as Id;
  const grid = (test: (p: Vec2) => boolean): Vec2[] => {
    const out: Vec2[] = [];
    for (let x = 0; x <= 2400; x += 100)
      for (let y = 0; y <= 2000; y += 100) if (test({ x, y })) out.push({ x, y });
    return out;
  };
  // Místo na skříni mimo kóty (kóta má při kliku přednost).
  const inCabinet = grid(
    (p) => cabinetsAt(s.model, s.view, p).length > 0 && !hitAt(s, s.viewport.toScreen(p)),
  );
  const onCabinet = inCabinet[Math.floor(inCabinet.length / 2)] as Vec2;
  s.run('room.create', { storeyId: s.storeyId, point: { x: 1200, y: 1400 } });
  const room = Object.keys(s.model.rooms)[0] as Id;
  const free = grid(
    (p) =>
      roomsAt(s.model, s.view, p).length > 0 &&
      cabinetsAt(s.model, s.view, p).length === 0 &&
      roomStampsAt(s.model, s.view, p, 200).length === 0,
  )[0] as Vec2;
  const plan = attachPlan(s);
  const raw = (w: Vec2) => {
    const q = s.viewport.toScreen(w);
    return at(q.x, q.y);
  };
  const click = (w: Vec2) => {
    plan.controller.down(raw(w));
    plan.controller.up(raw(w));
  };
  const drag = (a: Vec2, v: Vec2) => {
    const b = { x: a.x + v.x, y: a.y + v.y };
    plan.controller.down(raw(a));
    plan.controller.move(raw(b));
    plan.controller.up(raw(b));
  };
  const tab = () => plan.controller.key({ key: 'Tab', shift: false, ctrl: false, alt: false });
  const hover = (w: Vec2) => plan.controller.move(raw(w));
  const pos = () => ({ ...s.model.cabinets[cabinet]!.position });
  const stamp = (p: Vec2) => s.run('room.update', { roomId: room, stampAt: p });
  return { s, plan, cabinet, room, onCabinet, free, click, drag, tab, hover, pos, stamp };
}

const V = { x: 0, y: 300 };

describe('pokyn 2026-12-13: místnost se vybírá jen za popisku', () => {
  it('pokyn 2026-12-13: klik do plochy místnosti ji nevybere', () => {
    const t = scene();
    t.click(t.free);
    expect(t.s.selection.rooms).toEqual([]);
  });

  it('pokyn 2026-12-13: klik na popisku místnost vybere', () => {
    const t = scene();
    t.click(t.s.model.rooms[t.room]!.seed);
    expect(t.s.selection.rooms).toEqual([t.room]);
  });

  it('pokyn 2026-12-13: klik a tah na skříň v místnosti posune skříň, popisek stojí', () => {
    const t = scene();
    const before = t.pos();
    t.drag(t.onCabinet, V);
    expect(t.s.selection.rooms).toEqual([]);
    expect(t.pos().y - before.y).toBeCloseTo(300, 0);
    expect(t.s.model.rooms[t.room]!.stampAt).toBeUndefined();
  });

  it('pokyn 2026-12-13: rámeček přes plochu místnosti ji nevybere, přes popisku ano', () => {
    const t = scene();
    // Zprava doleva = i protnuté; okno jen v ploše, mimo popisku.
    t.drag({ x: t.free.x + 40, y: t.free.y + 40 }, { x: -80, y: -80 });
    expect(t.s.selection.rooms).toEqual([]);
    const seed = t.s.model.rooms[t.room]!.seed;
    t.drag({ x: 3500, y: 3000 }, { x: seed.x - 3500, y: seed.y - 3000 });
    expect(t.s.selection.rooms).toEqual([t.room]);
  });
});

describe('základ 25: tah posouvá vybraný prvek, ne ten, který by vybral nový klik', () => {
  it('základ 25: vybraná skříň pod popiskou místnosti se tahem posune, popisek stojí', () => {
    const t = scene();
    t.stamp(t.onCabinet);
    t.s.selection.only('cabinetIds', [t.cabinet]);
    const before = t.pos();
    t.drag(t.onCabinet, V);
    expect(t.pos().y - before.y).toBeCloseTo(300, 0);
    expect(t.s.model.rooms[t.room]!.stampAt).toEqual(t.onCabinet);
  });

  it('základ 25: klik bez tahu na popisku nad vybranou skříní vybere místnost', () => {
    const t = scene();
    t.stamp(t.onCabinet);
    t.s.selection.only('cabinetIds', [t.cabinet]);
    t.click(t.onCabinet);
    expect(t.s.selection.rooms).toEqual([t.room]);
  });

  it('základ 25: po Tabu na skříň tah posune skříň', () => {
    const t = scene();
    t.stamp(t.onCabinet);
    t.hover(t.onCabinet);
    // Pod kurzorem skříň a popisek: dvakrát Tab = dokola zpět na skříň.
    t.tab();
    t.tab();
    const before = t.pos();
    t.drag(t.onCabinet, V);
    expect(t.s.selection.byKind()).toEqual({ cabinetIds: [t.cabinet] });
    expect(t.pos().y - before.y).toBeCloseTo(300, 0);
    expect(t.s.model.rooms[t.room]!.stampAt).toEqual(t.onCabinet);
  });
});
