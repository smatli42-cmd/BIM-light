import { describe, expect, it } from 'vitest';
import type { Vec2 } from '@bim-light/core';
import { PlaneDrag, type PlaneDragHost } from './plane-drag.ts';

const N = 'standard-rucni-kresleni 2.3–2.12 (RK2)';

function host(axis: 'x' | 'y' | null = null) {
  const log: string[] = [];
  let value: Vec2 = { x: 0, y: 0 };
  const h: PlaneDragHost & { log: string[]; value: () => Vec2 } = {
    axis,
    log,
    value: () => value,
    apply(d, free) {
      // Přichycení: na násobky 100 do 8 mm, popisek „mřížka“.
      const snapX = Math.round(d.x / 100) * 100;
      const at = !free && Math.abs(snapX - d.x) <= 8 ? { x: snapX, y: d.y } : d;
      value = at;
      log.push(`apply ${at.x},${at.y}${free ? ' free' : ''}`);
      return { at, label: at === d ? null : 'mřížka', guides: [[at, { x: at.x, y: 1000 }]] };
    },
    begin: () => log.push('begin'),
    rollback: () => log.push('rollback'),
    cancel: () => log.push('cancel'),
    commit: () => log.push('commit'),
    click: () => log.push('click'),
  };
  return h;
}

const px = (x: number) => ({ x, y: 0 });

describe(`${N}: tah v rovině plochy (společná služba)`, () => {
  it(`${N}: pod 4 px je to klik; tah přichytí, ukáže značku a popisek; Alt přichycení vypne`, () => {
    const h = host();
    const d = new PlaneDrag(h, { x: 0, y: 0 }, px(0));
    d.move({ x: 2, y: 0 }, px(2), false);
    d.up();
    expect(h.log).toEqual(['click']);

    const g = host();
    const t = new PlaneDrag(g, { x: 0, y: 0 }, px(0));
    t.move({ x: 95, y: 0 }, px(19), false);
    expect(g.value()).toEqual({ x: 100, y: 0 });
    expect(t.view().snap).toEqual({ point: { x: 100, y: 0 }, label: 'mřížka' });
    expect(t.view().guides).toHaveLength(1);
    t.move({ x: 95, y: 0 }, px(19), true);
    expect(g.value()).toEqual({ x: 95, y: 0 });
    t.up();
    expect(g.log).toEqual(['begin', 'apply 100,0', 'rollback', 'apply 95,0 free', 'commit']);
    expect(t.view().snap).toBeNull();
  });

  it(`${N}: číslo během tahu = přesná délka ve směru tahu; Backspace maže znak, Enter potvrdí`, () => {
    const h = host('y');
    const t = new PlaneDrag(h, { x: 0, y: 0 }, px(0));
    t.move({ x: 30, y: -40 }, px(10), false);
    for (const k of ['2', '5', '9', 'Backspace', ',', '5']) expect(t.key(k)).toBe(true);
    expect(t.view().typed).toBe('25.5');
    t.up(); // puštění myši při psaní tah neukončí
    expect(t.active).toBe(true);
    t.key('Enter');
    expect(h.value()).toEqual({ x: 0, y: -25.5 });
    expect(h.log.at(-1)).toBe('commit');
    expect(t.active).toBe(false);
  });

  it(`${N}: Esc tah zruší a vrátí změny`, () => {
    const h = host();
    const t = new PlaneDrag(h, { x: 0, y: 0 }, px(0));
    t.move({ x: 50, y: 0 }, px(10), false);
    t.key('Escape');
    t.up();
    expect(h.log).toEqual(['begin', 'apply 50,0', 'rollback', 'cancel']);
  });

  it(`${N} (kontrola rozdílu): po puštění myši při psaní tah myš nesleduje; Enter s prázdným číslem potvrdí`, () => {
    const h = host();
    const t = new PlaneDrag(h, { x: 0, y: 0 }, px(0));
    t.move({ x: 50, y: 0 }, px(10), false);
    t.key('7');
    t.up();
    t.key('Backspace');
    t.move({ x: 300, y: 0 }, px(60), false);
    expect(h.value()).toEqual({ x: 50, y: 0 });
    t.key('Enter');
    expect(t.active).toBe(false);
    expect(h.log.at(-1)).toBe('commit');
  });
});
