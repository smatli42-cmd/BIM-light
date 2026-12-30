// Řada kót celé stěny je čitelná i v 1 : 100 (zkušební stavby 2026-12-29, nález 1-8).
import { describe, expect, it } from 'vitest';
import { textWidth } from '../drawing/text-width.ts';
import { dist, dot, vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { dimensionDefaults } from '../style/dimension-settings.ts';
import { fixture } from '../testing/fixture.ts';
import { drawDimension } from './draw.ts';
import { layoutDimension } from './layout.ts';
import { numberAt } from './row.ts';
import { dimensionLookIn } from './look.ts';
import { drawSectionMarks } from '../section/mark.ts';
import { textShiftAt } from './text-shift.ts';
import { dimensionFacts, drawView } from '../view/draw-view.ts';
import { allWalls } from '../wall/queries.ts';

/** Dům 10 × 6 m, dvě příčky 125 blízko sebe a okno; kóta celé spodní stěny se všemi stěnami. */
function house(scale: number) {
  const f = fixture();
  const [, , wallId] = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(10000, 6000),
  });
  for (const x of [5000, 5600])
    f.line(vec(x, 0), vec(x, 6000), { typeId: f.type('Příčka 125'), autoConnect: true });
  f.run('opening.create', { wallId, offset: 2000, width: 1500, height: 1500, sill: 900 });
  f.run('view.setScale', { viewId: f.viewId, scale });
  const ids = f.run('dimension.wholeWall', { wallId, viewId: f.viewId, walls: true });
  const view = f.model.views[f.viewId]!;
  const texts = () =>
    ids.flatMap((id) => {
      const d = f.model.dimensions[id]!;
      const look = dimensionLookIn(f.model.display, view, dimensionFacts(d));
      return drawDimension(f.model, d, scale, look).flatMap((p) => (p.kind === 'text' ? [p] : []));
    });
  return { f, ids, texts, scale };
}

/** Dvojice textů, které se na papíře kryjí. */
function clashes({ texts, scale }: Pick<ReturnType<typeof house>, 'texts' | 'scale'>): string[] {
  const boxes = texts().map((t) => {
    const u = vec(Math.cos(t.angle), Math.sin(t.angle));
    const half = (textWidth(t.text, t.heightMm) * scale) / 2;
    return { t, s: dot(t.at, u), n: dot(t.at, vec(-u.y, u.x)), half, high: t.heightMm * scale };
  });
  return boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter((b) => Math.abs(a.s - b.s) < a.half + b.half && Math.abs(a.n - b.n) < a.high - 1e-6)
      .map((b) => `${a.t.text} × ${b.t.text}`),
  );
}

describe('zkušební stavby 1-8: řada kót celé stěny', () => {
  it('ČSN 01 3130: v 1 : 100 se čísla krátkých kót, výška okna ani celková délka nekryjí', () => {
    expect(clashes(house(100))).toEqual([]);
  });

  it('v 1 : 50 je na čísla místo a zůstanou uprostřed', () => {
    const h = house(50);
    const paper = dimensionDefaults(h.f.model.display.paperSizes);
    const moved = h.ids.filter(
      (id) => layoutDimension(h.f.model, h.f.model.dimensions[id]!, 50, paper)?.moved,
    );
    expect(clashes(h)).toEqual([]);
    expect(moved.length).toBeLessThanOrEqual(2);
  });

  it('ČSN 01 3130: celková délka je aspoň 7 mm papíru za řetězem', () => {
    const { f, ids } = house(100);
    const paper = dimensionDefaults(f.model.display.paperSizes);
    const y = (id: string) => layoutDimension(f.model, f.model.dimensions[id]!, 100, paper)!.line[0]!.y;
    expect(Math.abs(y(ids.at(-1)!) - y(ids[0]!))).toBeGreaterThanOrEqual(700);
  });

  it('číslo, které ustoupilo, jde rukou posunout přesně k myši a pak už samo neuhýbá', () => {
    const { f, ids } = house(100);
    const paper = dimensionDefaults(f.model.display.paperSizes);
    const lay = (id: string) => layoutDimension(f.model, f.model.dimensions[id]!, 100, paper)!;
    const id = ids.find((x) => lay(x).moved)!;
    const mouse = vec(lay(id).ticks[0]!.at.x + 900, 0);
    const shift = textShiftAt(lay(id), f.model.dimensions[id]!, mouse);
    f.run('dimension.setTextShift', { dimensionIds: [id], shift });
    expect(lay(id).moved).toBeUndefined();
    expect(lay(id).textAt.x).toBeCloseTo(mouse.x);
  });

  it('číslo krátké kóty se nezvedne na číslo sousední řady (ukázka schodiste-vykres)', () => {
    const m = buildSample(findSample('schodiste-vykres')!, sequentialIds());
    const view = Object.values(m.views).find((v) => v.name.includes('1.NP'))!;
    const texts = () =>
      Object.values(m.dimensions).flatMap((d) =>
        drawDimension(m, d, 100, dimensionLookIn(m.display, view, dimensionFacts(d))).flatMap((p) =>
          p.kind === 'text' ? [p] : [],
        ),
      );
    expect(texts().map((t) => t.text)).toContain('100');
    expect(clashes({ texts, scale: 100 })).toEqual([]);
  });

  it('celková délka jde za řetěz jen do volného místa; mezi hotovými kótami zůstane blíž', () => {
    const paper = (f: ReturnType<typeof fixture>) => dimensionDefaults(f.model.display.paperSizes);
    const total = (obstacle: boolean) => {
      const f = fixture();
      const [, , wallId] = f.run('wall.rectangle', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(8000, 6000) }); // prettier-ignore
      f.run('opening.create', { wallId, offset: 2000, width: 1500, height: 1500, sill: 900 });
      f.run('view.setScale', { viewId: f.viewId, scale: 100 });
      const y = (id: string) => layoutDimension(f.model, f.model.dimensions[id]!, 100, paper(f))!.line[0]!.y;
      const first = f.run('dimension.wholeWall', { wallId, viewId: f.viewId });
      const [chain, last] = [y(first[0]!), y(first.at(-1)!)];
      f.run('dimension.delete', { dimensionIds: obstacle ? first.slice(0, -1) : first });
      const again = f.run('dimension.wholeWall', { wallId, viewId: f.viewId });
      expect(y(again[0]!)).toBeCloseTo(chain);
      return { step: Math.abs(y(again.at(-1)!) - chain), wide: Math.abs(last - chain) };
    };
    const free = total(false);
    expect(free.step).toBeCloseTo(free.wide);
    expect(free.wide).toBeGreaterThanOrEqual(800);
    expect(total(true).step).toBeLessThan(700);
  });

  it('celková délka nejde za řetěz, když by tam padla na šipku nebo písmeno řezu; čára řezu nevadí', () => {
    // Stejný krok od řetězu bez řezu, s řezem, který v pásu končí, a s řezem, který jím jen prochází.
    const step = (endY: number | null) => {
      const f = fixture();
      const [, , wallId] = f.run('wall.rectangle', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(8000, 6000) }); // prettier-ignore
      f.run('view.setScale', { viewId: f.viewId, scale: 100 });
      if (endY !== null) f.run('section.create', { start: vec(4000, 9000), end: vec(4000, endY) });
      const ids = f.run('dimension.wholeWall', { wallId, viewId: f.viewId, walls: true });
      const paper = dimensionDefaults(f.model.display.paperSizes);
      const y = (id: string) => layoutDimension(f.model, f.model.dimensions[id]!, 100, paper)!.line[0]!.y;
      return { step: Math.abs(y(ids.at(-1)!) - y(ids[0]!)), at: y(ids.at(-1)!) };
    };
    const free = step(null);
    expect(free.step).toBeGreaterThanOrEqual(800);
    expect(step(free.at).step).toBeLessThan(700);
    expect(step(free.at - 3000).step).toBeCloseTo(free.step);
  });

  it('v ukázkovém domě celkové délky nekryjí šipky ani písmena řezů', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    const view = Object.values(m.views).find((v) => v.name === '1.NP – Studie')!;
    const marks = drawSectionMarks(m, view).flatMap((p) =>
      p.kind === 'text' ? [p.at] : p.kind === 'line' && p.source.role === 'šipka řezu' ? p.points : [],
    );
    const totals = Object.values(m.dimensions)
      .filter((d) => d.storeyId === view.storeyId)
      .flatMap((d) => drawDimension(m, d, view.scale, dimensionLookIn(m.display, view, dimensionFacts(d))))
      .flatMap((p) => (p.kind === 'text' && /^(9.930|12.930)$/.test(p.text) ? [p] : []));
    expect(totals).toHaveLength(2);
    for (const t of totals) {
      const u = vec(Math.cos(t.angle), Math.sin(t.angle));
      const [w, h] = [textWidth(t.text, t.heightMm) * 50, t.heightMm * 50];
      const hit = marks.filter((q) => {
        const d = vec(q.x - t.at.x, q.y - t.at.y);
        // Písmeno značky má výšku 5 mm, od středu 2,5 mm papíru.
        return Math.abs(dot(d, u)) < w + 250 && Math.abs(dot(d, vec(-u.y, u.x))) < h + 200;
      });
      expect(hit).toEqual([]);
    }
  });
});

describe('zkušební stavby 1-8 a 4-8: číslo neustupuje kótě, kterou pohled nekreslí', () => {
  /** Dům s dvojicí příček: levá stávající, pravá nová. */
  const scene = () => {
    const h = house(100);
    const walls = allWalls(h.f.model);
    const neu = walls.at(-1)!.id;
    h.f.run('wall.setProperties', {
      wallIds: walls.map((w) => w.id).filter((id) => id !== neu),
      status: 'existing',
    });
    return h;
  };
  const drawn = ({ f, ids }: ReturnType<typeof house>) =>
    drawView(f.model, f.viewId).primitives.flatMap((p) =>
      p.kind === 'text' && ids.includes(p.source.dimensionId ?? '') ? [p] : [],
    );
  /** Číslo levé příčky: posun od polohy, kterou by mělo bez ustupování. */
  const moved = (h: ReturnType<typeof house>) => {
    const { f, ids } = h;
    const paper = dimensionLookIn(
      f.model.display,
      f.model.views[f.viewId]!,
      dimensionFacts(f.model.dimensions[ids[0]!]!),
    ).set;
    const texts = drawn(h);
    return [...new Set(texts.map((x) => x.source.dimensionId!))].filter((id) => {
      const { at } = numberAt(f.model, f.model.dimensions[id]!, 100, paper)[0]!.number;
      return !texts.some((x) => x.source.dimensionId === id && dist(x.at, at) < 1);
    });
  };

  it('ve výkresu bourání zůstane číslo stávající příčky na místě, ve Vše ustoupí nové', () => {
    const h = scene();
    expect(moved(h).length).toBeGreaterThan(0);
    const phase = Object.values(h.f.model.display.overrideCombinations).find(
      (c) => c.name === 'Fáze – bourací práce',
    )!;
    h.f.run('view.setPhaseFilter', { viewId: h.f.viewId, filterId: phase.id });
    expect(drawn(h).map((t) => t.text)).toContain('125');
    expect(moved(h)).toEqual([]);
  });

  it('stejně kótě skryté v pohledu', () => {
    const h = house(100);
    const all = moved(h);
    const keep = all[0]!;
    h.f.run('view.hideElements', { viewId: h.f.viewId, elementIds: h.ids.filter((id) => id !== keep) });
    expect(new Set(drawn(h).map((x) => x.source.dimensionId))).toEqual(new Set([keep]));
    expect(moved(h)).toEqual([]);
  });
});

describe('zkušební stavby 9: číslo krátké kóty, které ustoupí, nepadne na značku řezu', () => {
  it('pootočený dům s řezem končícím v řadě kót: číslo uhne písmenu i šipce a na jiné číslo nepadne', () => {
    const h = house(100);
    const { f } = h;
    const drawn = () => {
      const view = f.model.views[f.viewId]!;
      return drawView(f.model, view.id).primitives.flatMap((p) => (p.kind === 'text' ? [p] : []));
    };
    f.run('selection.transform', { wallIds: allWalls(f.model).map((w) => w.id), rotate: { center: vec(0, 0), angleDeg: 15 } }); // prettier-ignore
    const numbers = () => drawn().filter((t) => t.source.role === 'číslo kóty');
    const short = h.ids.filter((id) => {
      const paper = dimensionDefaults(f.model.display.paperSizes);
      return layoutDimension(f.model, f.model.dimensions[id]!, 100, paper)?.moved;
    });
    const was = numbers().find((t) => t.source.dimensionId === short[0])!;
    // Písmeno značky je 950 mm (9,5 mm papíru) před koncem řezu: konec se zvolí tak, aby padlo na číslo.
    const [x, y] = [was.at.x + 950, was.at.y];
    f.run('section.create', { start: vec(x, y), end: vec(x, y + 9000) });
    const letter = drawn().find((t) => t.source.role !== 'číslo kóty' && dist(t.at, was.at) < 1);
    expect(letter).toBeDefined();
    const now = numbers();
    const mine = now.find((t) => t.source.dimensionId === short[0])!;
    expect(dist(mine.at, was.at)).toBeGreaterThan(300);
    expect(clashes({ texts: () => now, scale: 100 })).toEqual([]);
    // Jen čísla, která ustupují; číslo na svém místě uprostřed kóty zůstává.
    const away = now
      .filter((t) => short.includes(t.source.dimensionId!))
      .map((t) => {
        const [u, d] = [vec(Math.cos(t.angle), Math.sin(t.angle)), vec(t.at.x - was.at.x, t.at.y - was.at.y)];
        const [s, n] = [Math.abs(dot(d, u)), Math.abs(dot(d, vec(-u.y, u.x)))];
        return s >= (textWidth(t.text, t.heightMm) * 100) / 2 + 250 || n >= (t.heightMm * 100) / 2 + 250;
      });
    expect(away.length).toBeGreaterThan(0);
    expect(away).not.toContain(false);
  });
});
