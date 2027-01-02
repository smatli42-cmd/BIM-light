// Pohled na fasádu vynechá jen prvky, které stěna prokazatelně celé zakryje: co je kouskem vidět, kreslí se dál.
import { describe, expect, it } from 'vitest';
import { rect } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { rng } from '../standards/fuzz.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { prismRise } from '../wall-roof/section.ts';
import { coveredBy, coveredItems, coveringWalls } from './covered.ts';
import { SkipLog } from '../draw-guard/skip-log.ts';
import { drawSection } from './draw.ts';
import { effectiveFrame, sectionFrame } from './frame.ts';
import { sectionItems } from './items.ts';
import { occluder, visibleParts } from './occlude.ts';
import { sectionElements } from './visible.ts';

const P = 'STAV-vykon / zakryté prvky v pohledu';

/** Spodek fasády je pod podlahou: hrana skříně na podlaze tak neleží na jejím okraji (tam by zůstala vidět). */
const setHeight = (f: Fixture, id: string, top: number) =>
  void f.run('wall.setHeight', {
    wallIds: [id],
    height: { baseOffset: -300, top: { kind: 'height', value: top + 300 } },
  });

/** Stěna podél x, za ní skříň 1000 × 1500 (x 2000–3000), pohled zepředu. */
function scene(change?: (f: Fixture, wall: string) => void) {
  const f = fixture();
  const wall = f.line(vec(0, 0), vec(6000, 0));
  setHeight(f, wall, 3000);
  const [cabinet] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(2000, 1500), width: 1000, height: 1500, depth: 400 },
    ...{ shelves: 2, doors: 2 },
  });
  const [id] = f.run('section.create', {
    ...{ start: vec(-1000, -3000), end: vec(7000, -3000), direction: 'left', kind: 'elevation' },
  });
  change?.(f, wall);
  const s = f.model.sections[id as string]!;
  const els = sectionElements(f.model, s);
  const { proj } = sectionItems(els.model, s, els, effectiveFrame(f.model.sectionPresets, s), new SkipLog());
  const own = proj.filter((p) => p.elementId === cabinet);
  const left = coveredItems(proj, coveringWalls(proj));
  return {
    all: own.length,
    skipped: own.filter((p) => left.has(p)).length,
    lines: drawSection(f.model, s.id).primitives.filter((p) => p.source.elementId === cabinet).length,
  };
}
const hole =
  (offset: number, sill: number, width = 900, height = 600) =>
  (f: Fixture, wallId: string) =>
    void f.run('opening.create', { wallId, offset, sill, width, height });

describe(P, () => {
  it(`${P}: skříň celá za plnou stěnou se vynechá a nemá žádnou čáru`, () => {
    const r = scene();
    expect(r.all).toBeGreaterThan(3);
    expect(r.skipped).toBe(r.all);
    expect(r.lines).toBe(0);
  });

  it(`${P}: skříň viditelná otvorem i jen jeho rohem se kreslí`, () => {
    const through = scene(hole(2050, 300));
    expect(through.skipped).toBeLessThan(through.all);
    expect(through.lines).toBeGreaterThan(0);
    // Otvor zasahuje do horního rohu skříně 40 × 40 mm.
    const corner = scene(hole(2960, 1460));
    expect(corner.skipped).toBeLessThan(corner.all);
    expect(corner.lines).toBeGreaterThan(0);
  });

  it(`${P}: okno nic nezakrývá pro vynechání, za ním se počítá jako dosud`, () => {
    const r = scene(
      (f, wallId) => void f.run('window.place', { wallId, template: 'okno-1k', offset: 2000, sill: 300 }),
    );
    expect(r.skipped).toBeLessThan(r.all);
  });

  it(`${P}: skříň vyčnívající nad nižší zeď se kreslí`, () => {
    const r = scene((f, id) => setHeight(f, id, 1200));
    expect(r.skipped).toBeLessThan(r.all);
    expect(r.lines).toBeGreaterThan(0);
  });

  it(`${P}: zábradlí, skrytá vrstva stěn ani stěna za skříní nic nevynechají`, () => {
    const railing = scene((f, id) => {
      f.run('wall.delete', { wallIds: [id] });
      const points = [vec(0, 0), vec(6000, 0)];
      f.run('railing.create', { storeyId: f.storeyId, segments: [{ kind: 'free', points }] });
    });
    const hidden = scene((f, id) => {
      for (const viewId of Object.keys(f.model.sections))
        f.run('view.hideCategoryOf', { viewId, elementIds: [id] });
    });
    const behind = scene((f, id) => {
      f.run('wall.delete', { wallIds: [id] });
      f.line(vec(0, 4000), vec(6000, 4000));
    });
    for (const r of [railing, hidden, behind]) {
      expect(r.skipped).toBe(0);
      expect(r.lines).toBeGreaterThan(0);
    }
  });

  it(`${P}: co se vynechá, by zakrývání hran zakrylo celé (náhodné stěny, i pod šikmou střechou)`, () => {
    const r = rng(7);
    const num = (a: number, b: number) => a + r() * (b - a);
    const frame = sectionFrame({ points: [vec(0, 0), vec(6000, 0)], direction: 'left', depth: null });
    const skipped = { flat: 0, sloped: 0 };
    for (let i = 0; i < 4000; i++) {
      const [w, h, thick] = [num(2000, 6000), num(1500, 4000), num(100, 500)];
      const sloped = i % 2 === 0;
      // Líc stěny v hloubce 1000; vršek může stoupat po délce i směrem od diváka.
      const top = { a: sloped ? num(-0.3, 0.3) : 0, b: sloped ? num(0, 1.2) : 0, c: h };
      const z = (x: number, y: number) => top.a * x + top.b * y + top.c;
      const plan = [vec(0, 1000), vec(w, 1000), vec(w, 1000 + thick), vec(0, 1000 + thick)];
      const back = 1000 + thick;
      const outline = [vec(0, 0), vec(w, 0), vec(w, z(w, back)), vec(0, z(0, back))];
      const [hx, hy] = [num(0, w), num(0, h)];
      const rise = sloped ? prismRise([{ polygon: plan, bottom: 0, top }], frame) : undefined;
      const rings = [outline, rect(hx, hy, hx + num(50, 900), hy + num(50, 900))];
      const wall = occluder('w', 1000, rings, () => 1000, undefined, undefined, rise);
      const [x, y] = [num(-200, w), num(-200, h + 600)];
      const box = rect(x, y, x + num(1, 1500), y + num(1, 1500));
      const depth = num(990, 1100);
      if (!coveredBy([wall], box, depth)) continue;
      skipped[sloped ? 'sloped' : 'flat']++;
      for (const at of [undefined, () => depth])
        box.forEach((a, k) => {
          const e = { elementId: 'e', depth, ...(at && { at }) };
          expect(visibleParts(a, box[(k + 1) % 4] as Vec2, e, [wall])).toEqual([]);
        });
    }
    expect(Math.min(skipped.flat, skipped.sloped)).toBeGreaterThan(100);
  });

  it(`${P}: v pochybnosti se nevynechá – úsek, kde vršek stěny není`, () => {
    const front = (depth: number, id: string, fullTo?: number) => {
      const rise = fullTo === undefined ? undefined : Object.assign(() => depth, { fullTo: () => fullTo });
      return occluder(id, depth, [rect(0, 0, 6000, 3000)], () => depth, undefined, undefined, rise);
    };
    const box = rect(1000, 500, 2000, 1500);
    expect(coveredBy([front(1000, 'w', 3000)], box, 2000)).toBe(true);
    expect(coveredBy([front(1000, 'w', Infinity)], box, 2000)).toBe(false);
  });

  it(`${P}: čára prvku před fasádou (zábradlí balkonu) v obrysu skříně ji nevynechá`, () => {
    const r = scene((f) => {
      const points = [vec(0, -1000), vec(6000, -1000)];
      f.run('railing.create', { storeyId: f.storeyId, segments: [{ kind: 'free', points }] });
    });
    expect(r.skipped).toBeLessThan(r.all);
    expect(r.lines).toBe(0);
  });
});
