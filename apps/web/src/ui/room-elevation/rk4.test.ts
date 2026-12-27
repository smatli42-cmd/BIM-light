// Standard ručního kreslení, etapa RK4: výkres obkladu na společné službě tahu – číslo během tahu, Enter,
// Backspace, Shift 0° / 90°, dočasné kóty dílu a čáry s přepisem, šipky. Dosavadní chování hlídají ostatní
// testy složky (tah s přichycením, klik = výběr, Shift u Dělit = celá plocha, Esc = Výběr).
import {
  buildSample,
  divisionAt,
  divisionFor,
  elevationDividerById,
  elevationOrigins,
  elevationParts,
  elevationZones,
  findSample,
  roomElevationViewports,
  sequentialIds,
  toDrawing,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { dimAt, editElevationDim, elevationDims } from './elevation-dims.ts';
import { ElevationInput } from './elevation-input.ts';
import { keyDown } from './elevation-keys.ts';

const R = 'standard-rucni-kresleni RK4';

function setup() {
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  v.resize(1600, 1000);
  v.zoomToBox(-2000, -6000, 12000, 3000, 20);
  const input = new ElevationInput(s, id, v);
  const panel = elevationOrigins(s.model, id).find(
    (o) => o.key.includes(':') && !o.panel.openings.length,
  )!.panel;
  const at = (u: number, w: number) => v.toScreen({ x: panel.dx + u, y: panel.dy + w });
  const key = (k: string, more: object = {}) =>
    keyDown(
      s,
      s.active,
      { key: k, code: '', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, preventDefault() {}, ...more } as KeyboardEvent, // prettier-ignore
      input,
    );
  const type = (t: string) => [...t].forEach((c) => key(c));
  const room = () => s.model.rooms[s.model.roomElevations[id]!.roomId]!;
  const lines = () => divisionFor(room(), panel.wallId!, panel.side!).dividers;
  const click = (p: Vec2) => (input.down(p, 0), input.up());
  /** Svislá čára 1000 mm od levého okraje stěny. */
  const divide = (typed = '1000') => {
    s.elevationEdit.draw = 'divide';
    s.elevationEdit.divideDir = 'v';
    input.move(at(700, 1000), true);
    type(typed);
    key('Enter');
  };
  const parts = () => elevationParts(s.model, id).filter((p) => p.wallId === panel.wallId);
  return { s, id, v, input, panel, at, key, type, lines, click, divide, parts };
}

describe(`${R}: čísla při kreslení`, () => {
  it(`${R}: Dělit – číslo = vzdálenost od levého okraje dílu, Backspace maže, Enter rozdělí, jeden krok Zpět`, () => {
    const { s, input, at, key, type, lines } = setup();
    s.elevationEdit.draw = 'divide';
    input.move(at(700, 1000), true);
    type('10005');
    key('Backspace');
    expect(input.regions.dividePoint?.x).toBeCloseTo(input.regions.divideBox!.u0 + 1000);
    key('Enter');
    expect(lines()[0]?.at).toEqual({ from: 'start', d: 1000 });
    expect(s.elevationEdit.draw).toBeUndefined();
    s.undo();
    expect(lines()).toEqual([]);
  });

  it(`${R}: Dělit – číslo mimo díl nic nerozdělí a řekne proč; Esc nejdřív smaže číslo, pak vrátí Výběr`, () => {
    const { s, input, at, key, type, lines } = setup();
    s.elevationEdit.draw = 'divide';
    input.move(at(700, 1000), true);
    type('99999');
    key('Enter');
    expect(lines()).toEqual([]);
    expect(s.toasts.at(-1)?.text).toMatch(/mezi 0 a/);
    type('5');
    key('Escape');
    expect(s.elevationEdit.draw).toBe('divide');
    expect(input.regions.size.any).toBe(false);
    key('Escape');
    expect(s.elevationEdit.draw).toBeUndefined();
  });

  it(`${R}: Plocha – šířka, Tab, výška; po puštění myši čeká na Enter`, () => {
    const { s, input, at, key, type, parts } = setup();
    s.elevationEdit.draw = 'rect';
    input.down(at(400, 700), 0, false, true);
    input.move(at(700, 900), true);
    type('650');
    key('Tab');
    type('480');
    input.up();
    expect(parts()).toEqual([]);
    key('Enter');
    const [r] = parts();
    expect(r!.rects[0]!.x1 - r!.rects[0]!.x0).toBeCloseTo(650);
    expect(r!.rects[0]!.y1 - r!.rects[0]!.y0).toBeCloseTo(480);
    s.undo();
    expect(parts()).toEqual([]);
  });

  it(`${R}: Plocha čekající na Enter – stisk jinam ji zahodí a nic nenakreslí`, () => {
    const { s, input, at, type, parts, click } = setup();
    s.elevationEdit.draw = 'rect';
    input.down(at(400, 700), 0, false, true);
    input.move(at(700, 900), true);
    type('650');
    input.up();
    click(at(900, 900));
    expect(parts()).toEqual([]);
    expect(input.busy && input.regions.active).toBe(false);
  });
});

describe(`${R}: tah s číslem`, () => {
  it(`${R}: dělicí čára – číslo ji posune z její polohy o přesnou délku ve směru tahu, i po puštění myši`, () => {
    const { s, input, at, key, type, lines, divide } = setup();
    divide();
    input.down(at(1003, 1000), 0);
    input.move(at(1100, 1010), false);
    type('250');
    expect(input.typed).toBe('250');
    input.up();
    expect(lines()[0]?.at.d).toBe(1000);
    key('Enter');
    expect(lines()[0]?.at.d).toBe(1250);
    s.undo();
    expect(lines()[0]?.at.d).toBe(1000);
  });

  it(`${R}: stisk mimo tah čekající na číslo tah zahodí, Esc také; čára zůstane`, () => {
    const { input, at, key, type, lines, divide, click } = setup();
    divide();
    const grab = () => {
      input.down(at(1000, 1000), 0);
      input.move(at(1100, 1000), true);
      type('9');
      input.up();
    };
    grab();
    click(at(1500, 500));
    expect(input.typed).toBeNull();
    grab();
    key('Escape');
    expect(input.busy).toBe(false);
    expect(lines()[0]?.at.d).toBe(1000);
  });

  it(`${R}: počátek spárořezu – číslo 200 v mírně šikmém tahu posune přesně vodorovně; Shift drží osu`, () => {
    const { s, id, v, input, key, type } = setup();
    const o = elevationOrigins(s.model, id)[0]!;
    const from = v.toScreen(o.at);
    input.down(from, 0);
    input.move({ x: from.x + 60, y: from.y - 2 }, true);
    type('200');
    key('Enter');
    const moved = () => elevationOrigins(s.model, id)[0]!;
    expect(moved().origin.x - o.origin.x).toBeCloseTo(200);
    expect(moved().origin.y).toBeCloseTo(o.origin.y);
    s.undo();
    input.down(from, 0);
    input.move({ x: from.x + 60, y: from.y - 25 }, false, true);
    expect(input.origins.shown?.at.y).toBeCloseTo(o.at.y);
    input.up();
    expect(moved().origin.y).toBeCloseTo(o.origin.y);
  });

  it(`${R}: výřez – číslo 500 dolů = posun přesně o 500 mm`, () => {
    const { s, id, v, input, key, type } = setup();
    const b = roomElevationViewports(s.model, id).find((x) => x.kind === 'legend')!.box;
    const from = v.toScreen({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
    input.down(from, 0);
    input.move({ x: from.x + 1, y: from.y + 40 }, false);
    type('500');
    key('Enter');
    expect(s.model.roomElevations[id]?.offsets?.['legend']).toEqual({ x: 0, y: -500 });
  });

  it(`${R}: hranice zóny – číslo 100 nahoru zvýší obklad přesně o 100 mm`, () => {
    const s = new Session(buildSample(findSample('pohled-steny-edit')!, sequentialIds()));
    const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
    const v = new Viewport();
    const input = new ElevationInput(s, id, v);
    const z = elevationZones(s.model, id).find((x) => x.panel.mark === 'A' && x.index === 1)!;
    const edge = v.toScreen({ x: z.x0 + 300, y: z.y1 });
    const top = () => s.model.rooms[z.roomId]!.coverings?.wallZones?.[1]?.top;
    const before = top() as number;
    input.down(edge, 0);
    input.move({ x: edge.x, y: edge.y - 10 }, false);
    for (const k of ['1', '0', '0', 'Enter']) expect(input.key(k)).toBe(true);
    expect(top()).toBe(before + 100);
  });
});

describe(`${R}: dočasné kóty a šipky`, () => {
  it(`${R}: vybraná čára má kóty ke krajům; klik na číslo otevře přepis a čáru posune`, () => {
    const { s, id, v, input, at, lines, click, divide, panel } = setup();
    divide();
    click(at(1000, 900));
    const dims = elevationDims(s, s.model, id);
    expect(dims.map((d) => Math.round(d.mm))).toEqual([1000, Math.round(panel.box.u1 - panel.box.u0 - 1000)]);
    const mid = v.toScreen({ x: (dims[0]!.a.x + dims[0]!.b.x) / 2, y: dims[0]!.a.y });
    const num = { x: mid.x + 8, y: mid.y - 8 };
    expect(dimAt(s, v, id, num)).toBe(dims[0]);
    expect(input.cursor(num)).toBe('text');
    click(num);
    expect(s.valueEdit?.value.replace(/\s/g, '')).toBe('1000');
    s.valueEdit!.commit('1200');
    expect(lines()[0]?.at.d).toBe(1200);
    s.undo();
    expect(lines()[0]?.at.d).toBe(1000);
  });

  it(`${R}: jeden vybraný díl má šířku, výšku a odstup; přepis šířky posune jeho čáru, víc dílů kóty nemá`, () => {
    const { s, id, input, at, lines, click, divide, panel } = setup();
    divide();
    click(at(300, 400));
    const w = elevationDims(s, s.model, id).find((d) => Math.round(d.mm) === 1000)!;
    expect(w.line?.boundary.id).toBe('d1');
    // Šířka, zbytek stěny vpravo a výšky (pod dílem, díl, nad dílem) – hranice zón jen jako údaj.
    expect(elevationDims(s, s.model, id)).toHaveLength(5);
    editElevationDim(s, w, { x: 0, y: 0 });
    s.valueEdit!.commit('850');
    expect(lines()[0]?.at.d).toBe(850);
    editElevationDim(s, w, { x: 0, y: 0 });
    s.valueEdit!.commit('99999');
    expect(lines()[0]?.at.d).toBe(850);
    click(at(panel.box.u1 - 200, 400));
    // Druhý díl přidaný Shiftem: dočasné kóty se nekreslí (standard 2.6).
    input.down(at(300, 400), 0, false, false, true);
    input.up();
    expect(elevationDims(s, s.model, id)).toEqual([]);
    expect(lines()).toHaveLength(1);
  });

  it(`${R}: šipka posune vybranou čáru o 10 mm, Shift 100; kolmá šipka nic; bez výběru se nic neděje`, () => {
    const { s, at, key, lines, click, divide } = setup();
    divide();
    s.selection.face = null;
    key('ArrowRight');
    expect(lines()[0]?.at.d).toBe(1000);
    click(at(1000, 900));
    key('ArrowRight');
    key('ArrowLeft', { shiftKey: true });
    key('ArrowUp');
    expect(lines()[0]?.at.d).toBe(910);
  });

  it(`${R}: prostřední tlačítko posouvá výkres i při zapnutém nástroji`, () => {
    const { s, v, input } = setup();
    s.elevationEdit.draw = 'divide';
    const before = v.ox;
    input.down({ x: 300, y: 300 }, 1);
    input.move({ x: 350, y: 300 }, false);
    input.up();
    expect(v.ox - before).toBeCloseTo(50);
    expect(s.elevationEdit.draw).toBe('divide');
  });
});

describe(`${R} / kontrola rozdílu: tah čekající na číslo`, () => {
  /** Tah čáry z 1000 s napsaným číslem a puštěnou myší. */
  function waiting(typed: string) {
    const x = setup();
    x.divide();
    x.input.down(x.at(1000, 1000), 0);
    x.input.move(x.at(1100, 1000), true);
    x.type(typed);
    x.input.up();
    return x;
  }

  it(`${R} / kontrola rozdílu: číslo smazané Backspacem – další stisk tah zahodí, nepotvrdí`, () => {
    const { input, at, key, lines, click } = waiting('9');
    key('Backspace');
    click(at(300, 400));
    click(at(300, 400));
    expect(input.busy).toBe(false);
    expect(lines()[0]?.at.d).toBe(1000);
  });

  it(`${R} / kontrola rozdílu: Ctrl+Z čekající tah zahodí, Enter pak nic nevrátí`, () => {
    const { key, lines } = waiting('50');
    key('z', { ctrlKey: true });
    expect(lines()).toEqual([]);
    key('Enter');
    expect(lines()).toEqual([]);
  });

  it(`${R} / kontrola rozdílu: prostřední tlačítko při čekání výkres posune a pustí, tah trvá`, () => {
    const { v, input, key, lines } = waiting('50');
    input.down({ x: 300, y: 300 }, 1);
    input.move({ x: 340, y: 300 }, false);
    input.up();
    const ox = v.ox;
    input.move({ x: 500, y: 300 }, false);
    expect(v.ox).toBe(ox);
    key('Enter');
    expect(lines()[0]?.at.d).toBe(1050);
  });

  it(`${R} / kontrola rozdílu: číslo nebo šipky mimo plochu čáru nepohnou a řeknou proč`, () => {
    const { s, at, key, lines, click } = waiting('99999');
    key('Enter');
    expect(lines()[0]?.at.d).toBe(1000);
    expect(s.toasts.at(-1)?.text).toMatch(/mimo plochu/);
    click(at(1000, 900));
    for (let i = 0; i < 12; i++) key('ArrowRight', { ctrlKey: true });
    expect(elevationDims(s, s.model, Object.values(s.model.roomElevations)[0]!.id)).toHaveLength(2);
  });

  it(`${R} / kontrola rozdílu: chybný zápis čísla u Dělit ani Plochy nic nenakreslí`, () => {
    const { s, input, at, key, type, lines, parts } = setup();
    s.elevationEdit.draw = 'divide';
    input.move(at(700, 1000), true);
    type('1.2.3');
    key('Enter');
    expect(lines()).toEqual([]);
    s.elevationEdit.draw = 'rect';
    input.down(at(400, 700), 0, false, true);
    input.move(at(700, 900), true);
    type('5-');
    key('Enter');
    expect(parts()).toEqual([]);
    key('Backspace');
    type('00');
    key('Enter');
    expect(parts()).toHaveLength(1);
  });

  it(`${R} / kontrola rozdílu: strop (zrcadlený) – tah nahoru o 200 posune vodorovnou čáru ve výkresu nahoru`, () => {
    const { s, id, v, input, key, type } = setup();
    const roomId = s.model.roomElevations[id]!.roomId;
    const div = () => divisionAt(s.model.rooms[roomId]!, 'ceiling').dividers[0]!;
    const p = elevationZones(s.model, id).find((z) => z.place === 'ceiling')!;
    const mid = v.toScreen({ x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2 });
    s.elevationEdit.draw = 'divide';
    s.elevationEdit.divideDir = 'h';
    input.move(mid, true);
    input.down(mid, 0, false, true);
    input.up();
    const y = () => {
      const h = elevationDividerById(s.model, id, 'ceiling', div().id)!;
      return toDrawing(h.panel, h.boundary.p).y;
    };
    const before = y();
    input.down(mid, 0, false, true);
    input.move({ x: mid.x, y: mid.y - 30 }, true);
    type('200');
    key('Enter');
    expect(y() - before).toBeCloseTo(200);
    s.selection.flat = { roomId, place: 'ceiling', divider: div().id };
    key('ArrowDown', { shiftKey: true });
    expect(y() - before).toBeCloseTo(100);
  });

  it(`${R} / kontrola rozdílu: díl tvaru L ukáže celkovou šířku a výšku své obálky`, () => {
    const { s, id, panel, input, at } = setup();
    const roomId = s.model.roomElevations[id]!.roomId;
    const face = { roomId, surface: `${panel.wallId}:${panel.side}` };
    s.elevationEdit.draw = 'rect';
    input.down(at(400, 400), 0, false, true);
    input.move(at(1000, 1000), true);
    input.up();
    const first = s.selection.face!.region!;
    expect(s.run('covering.divideGrid', { ...face, part: first, cols: 2, rows: 2 }).ok).toBe(true);
    const cells = elevationParts(s.model, id).filter((p) => p.surface === face.surface);
    expect(cells).toHaveLength(4);
    const r = s.run('covering.mergeParts', { ...face, parts: cells.slice(0, 3).map((p) => p.part.id) });
    expect(r.ok).toBe(true);
    const left = elevationParts(s.model, id).filter((p) => p.surface === face.surface);
    const l = left.reduce((a, b) => (b.rects.length > a.rects.length ? b : a));
    s.selection.face = { roomId, wallId: panel.wallId!, side: panel.side!, region: l.part.id };
    const mm = elevationDims(s, s.model, id).map((d) => Math.round(d.mm));
    expect(mm.filter((x) => x === 600)).toHaveLength(2);
  });
});
