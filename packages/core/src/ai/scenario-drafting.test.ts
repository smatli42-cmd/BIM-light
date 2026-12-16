// AI scénář 2D kresby (základy 6, 15, 22; docs/STAV-kresba-2d.md): jen JSON voláními nástrojů – stejný výsledek
// jako nástroje Čára, Řetězová čára, Oblouk, Kružnice, Obdélník a Šrafa v půdorysu i v řezu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  kind: string;
  owner: { kind: string };
  vertices: { x: number; y: number }[];
  length: number;
  area?: number;
  pen: number;
  lineType: string;
  locked: boolean;
}

function setup() {
  const c = start();
  const create = (shape: unknown, extra: Record<string, unknown> = {}) =>
    must(c.ai.call<string[]>('draft.create', { storeyId: c.storeyId, shape, ...extra })[0]);
  const list = () => c.ai.call<Row[]>('draft.list', { storeyId: c.storeyId });
  const get = (id: string) => must(list().find((r) => r.id === id));
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => create({ kind: 'line', a, b });
  return { ...c, create, list, get, line };
}

const rect = (x: number, y: number, w: number, h: number) => ({
  points: [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ],
  bulges: [0, 0, 0, 0],
  closed: true,
});

describe('AI scénář: 2D kresba (základ 22)', () => {
  it('základ 22: čára, obdélník, oblouk, kružnice a šrafa s ostrůvkem; pero a typ čáry', () => {
    const c = setup();
    const l = c.create(
      { kind: 'line', a: { x: 0, y: 0 }, b: { x: 3000, y: 0 } },
      { pen: 4, lineType: 'dash-dot' },
    );
    const r = c.create({ kind: 'polyline', path: rect(0, 1000, 2000, 1000) });
    const a = c.create({ kind: 'arc', center: { x: 0, y: 0 }, radius: 1000, start: 0, end: Math.PI / 2 });
    const k = c.create({ kind: 'circle', center: { x: 5000, y: 0 }, radius: 500 });
    const h = c.create({
      kind: 'hatch',
      boundary: rect(0, 3000, 4000, 2000),
      holes: [rect(1000, 3500, 1000, 1000)],
      hatchId: 'hatch.beton-prosty',
      hatchPen: 1,
      fillColor: null,
      outline: true,
    });
    expect(c.get(l)).toMatchObject({ kind: 'line', length: 3000, pen: 4, lineType: 'dash-dot' });
    expect(c.get(r).length).toBe(6000);
    expect(c.get(a).length).toBeCloseTo(1570.8, 1);
    expect(c.get(k).kind).toBe('circle');
    expect(c.get(h).area).toBe(7);
    // Šrafa z knihovny se zkopírovala do projektu (základ 21).
    expect(c.ai.call<{ id: string }[]>('hatch.list').some((x) => x.id === 'hatch.beton-prosty')).toBe(true);
  });

  it('pravidla-interakce / přesun a kopie: kresba se posune, zkopíruje, otočí a smaže výběrem', () => {
    const c = setup();
    const l = c.line({ x: 0, y: 0 }, { x: 1000, y: 0 });
    c.ai.call('selection.move', { draftIds: [l], vector: { x: 0, y: 500 } });
    expect(c.get(l).vertices).toEqual([
      { x: 0, y: 500 },
      { x: 1000, y: 500 },
    ]);
    const [copy] = c.ai.call<string[]>('selection.copy', { draftIds: [l], vector: { x: 0, y: 1000 } });
    expect(c.get(must(copy)).vertices[0]).toEqual({ x: 0, y: 1500 });
    c.ai.call('selection.transform', { draftIds: [l], rotate: { center: { x: 0, y: 500 }, angleDeg: 90 } });
    expect(c.get(l).vertices[1]).toEqual({ x: 0, y: 1500 });
    c.ai.call('selection.delete', { draftIds: [l] });
    expect(c.list().map((r) => r.id)).toEqual([copy]);
  });

  it('základ 28: zamčenou kresbu nejde posunout ani smazat, jen odemknout', () => {
    const c = setup();
    const l = c.line({ x: 0, y: 0 }, { x: 1000, y: 0 });
    c.ai.call('draft.update', { draftIds: [l], locked: true });
    expect(() => c.ai.call('selection.move', { draftIds: [l], vector: { x: 10, y: 0 } })).toThrow(/zamčen/);
    expect(() => c.ai.call('draft.delete', { draftIds: [l] })).toThrow(/zamčen/);
    c.ai.call('draft.update', { draftIds: [l], locked: false });
    c.ai.call('draft.setVertex', { draftId: l, index: 1, point: { x: 2000, y: 0 } });
    expect(c.get(l).length).toBe(2000);
  });

  it('pravidla-interakce / prodloužit a oříznout: 2D čára k jiné čáře a ke stěně', () => {
    const c = setup();
    const border = c.line({ x: 3000, y: -1000 }, { x: 3000, y: 1000 });
    const l = c.line({ x: 0, y: 0 }, { x: 2000, y: 0 });
    const t = c.ai.call<{ targetId: string; distance: number }>('element.extendTarget', {
      elementId: l,
      end: 'end',
    });
    expect(t).toMatchObject({ targetId: border, distance: 1000 });
    c.ai.call('element.extend', { elementId: l, end: 'end' });
    expect(c.get(l).length).toBe(3000);
    // Střed čáry mezi dvěma hranicemi: vyřízne se, vzniknou dvě čáry.
    c.line({ x: 1000, y: -1000 }, { x: 1000, y: 1000 });
    const [second] = c.ai.call<string[]>('element.trim', { elementId: border, point: { x: 3000, y: 500 } });
    expect(second).toBeUndefined();
    expect(c.get(border).vertices[1]).toEqual({ x: 3000, y: 0 });
    // Konec za řeznou čarou x = 1000 se odstraní (druhá čára nevznikne).
    expect(c.ai.call<string[]>('element.trim', { elementId: l, point: { x: 2000, y: 0 } })).toEqual([]);
    expect(c.get(l).length).toBe(1000);
    // Střed mezi dvěma řeznými čarami se vyřízne a vzniknou dvě čáry (AutoCAD TRIM).
    const h = c.line({ x: 0, y: 5000 }, { x: 4000, y: 5000 });
    c.line({ x: 1000, y: 4000 }, { x: 1000, y: 6000 });
    c.line({ x: 3000, y: 4000 }, { x: 3000, y: 6000 });
    const [part] = c.ai.call<string[]>('element.trim', { elementId: h, point: { x: 2000, y: 5000 } });
    expect(c.get(h).length).toBe(1000);
    expect(c.get(must(part)).vertices).toEqual([
      { x: 3000, y: 5000 },
      { x: 4000, y: 5000 },
    ]);
    // Stěna jako hranice: čára se prodlouží k jejímu líci.
    c.ai.call('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 6000, y: -2000 }, end: { x: 6000, y: 2000 } },
    });
    const free = c.line({ x: 4000, y: 1500 }, { x: 5000, y: 1500 });
    c.ai.call('element.extend', { elementId: free, end: 'end' });
    expect(c.get(free).vertices[1]?.y).toBe(1500);
    expect(c.get(free).vertices[1]?.x).toBeGreaterThan(5500);
  });

  it('připomínka uživatele 2026-12-16 / TR: úsek obdélníku po kusech, čára dotčená jen konci se smaže', () => {
    const c = setup();
    const r = c.create({ kind: 'polyline', path: rect(0, 0, 4000, 1000) });
    c.line({ x: 1000, y: -1000 }, { x: 1000, y: 2000 });
    const t = c.ai.call<{ mode: string; removed: unknown[] }>('element.trimTarget', {
      elementId: r,
      point: { x: 500, y: 1000 },
    });
    expect(t).toMatchObject({ mode: 'open' });
    expect(t.removed).toHaveLength(1);
    c.ai.call('element.trim', { elementId: r, point: { x: 500, y: 1000 } });
    expect(c.get(r).length).toBeCloseTo(10000 - 1000, 0);
    const v = c.line({ x: 6000, y: 0 }, { x: 6000, y: 1000 });
    c.line({ x: 5000, y: 0 }, { x: 7000, y: 0 });
    c.line({ x: 5000, y: 1000 }, { x: 7000, y: 1000 });
    expect(
      c.ai.call<{ mode: string }>('element.trimTarget', { elementId: v, point: { x: 6000, y: 500 } }).mode,
    ).toBe('delete');
    c.ai.call('element.trim', { elementId: v, point: { x: 6000, y: 500 } });
    expect(c.list().find((x) => x.id === v)).toBeUndefined();
  });

  it('pravidla-interakce / oříznout: kružnice se dvěma řeznými čarami dá oblouk', () => {
    const c = setup();
    const k = c.create({ kind: 'circle', center: { x: 0, y: 0 }, radius: 1000 });
    c.line({ x: -2000, y: 0 }, { x: 2000, y: 0 });
    c.ai.call('element.trim', { elementId: k, point: { x: 0, y: -1000 } });
    const r = c.get(k);
    expect(r.kind).toBe('arc');
    expect(r.length).toBeCloseTo(Math.PI * 1000, 0);
  });

  it('základ 20: přichycení ke konci a středu 2D čáry (plan.snapPoint)', () => {
    const c = setup();
    c.line({ x: 0, y: 0 }, { x: 2000, y: 0 });
    const end = c.ai.call<{ x: number; label: string }>('plan.snapPoint', {
      storeyId: c.storeyId,
      point: { x: 1990, y: 20 },
    });
    expect(end).toMatchObject({ x: 2000, label: 'konec čáry' });
    const mid = c.ai.call<{ x: number; label: string }>('plan.snapPoint', {
      storeyId: c.storeyId,
      point: { x: 1010, y: 10 },
    });
    expect(mid).toMatchObject({ x: 1000, label: 'střed čáry' });
  });

  it('Rozhodl Code 1: kresba v řezu patří řezu – v půdorysu ani v jiném řezu není', () => {
    const c = setup();
    const sec = must(
      c.ai.call<string[]>('section.create', { start: { x: -1000, y: 2000 }, end: { x: 7000, y: 2000 } })[0],
    );
    const d = must(
      c.ai.call<string[]>('draft.create', {
        sectionId: sec,
        shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 3000 } },
      })[0],
    );
    expect(c.list()).toEqual([]);
    expect(c.ai.call<Row[]>('draft.list', { sectionId: sec }).map((r) => r.id)).toEqual([d]);
    c.ai.call('section.delete', { sectionId: sec });
    expect(c.ai.call<Row[]>('draft.list')).toEqual([]);
  });
});
