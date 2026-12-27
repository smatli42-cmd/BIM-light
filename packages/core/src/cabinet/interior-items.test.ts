// Výkres interiéru I1 (STAV-interier 6, 7): skryté hrany nábytku i v pohledu z boku a řez nábytkem tlustou
// čarou jako položka stylu (pokyny uživatele 2026-12-12 přes koordinátora).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

function scene(line: { start: ReturnType<typeof vec>; end: ReturnType<typeof vec> }, kind: string) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 820,
    height: 1500,
    depth: 400,
    plinth: 80,
    shelves: 2,
    doors: 2,
  });
  const [sid] = f.run('section.create', { ...line, direction: 'left', kind });
  return { f, id: id as string, sid: sid as string };
}

const SIDE = { start: vec(-1000, 1000), end: vec(-1000, -1000) };
const INSIDE = { start: vec(200, 1500), end: vec(200, -1000) };
const ACROSS = { start: vec(410, 1000), end: vec(410, -1000) };

describe('STAV-interier 6 – skryté hrany nábytku', () => {
  it('STAV-interier 6: pohled z boku – police za bokem skříně čárkovaně (jemně čárkovaná)', () => {
    const { f, id, sid } = scene(SIDE, 'elevation');
    const shelves = f.model.cabinets[id]!.boards.filter((b) => b.role === 'shelfAdjustable');
    const ps = drawSection(f.model, sid).primitives.filter((p) => p.source.role.startsWith('skrytý dílec'));
    for (const s of shelves) expect(ps.some((p) => p.source.role === `skrytý dílec ${s.id}`)).toBe(true);
    for (const p of ps) if (p.kind === 'line') expect(p.stroke.lineType).toBe('dashed-fine');
  });

  it('STAV-interier 6: položka Skryté hrany nábytku jde vypnout a změnit typ čáry', () => {
    const { f, sid } = scene(SIDE, 'elevation');
    const styleId = f.model.sections[sid]!.styleId;
    f.run('display.setItems', { styleId, items: { 'cabinet.viewHidden': { lineType: 'dotted' } } });
    const ps = drawSection(f.model, sid).primitives.filter((p) => p.source.role.startsWith('skrytý dílec'));
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) if (p.kind === 'line') expect(p.stroke.lineType).toBe('dotted');
    f.run('display.setItems', { styleId, items: { 'cabinet.viewHidden': { visible: false } } });
    expect(drawSection(f.model, sid).primitives.some((p) => p.source.role.startsWith('skrytý dílec'))).toBe(
      false,
    );
  });
});

describe('STAV-interier 6 – kontrola: značky skříně za stavbou', () => {
  it('STAV-interier 6: skříň za zdí ve venkovním pohledu – žádné skryté hrany ani otevírání nepresvítá', () => {
    const { f, id, sid } = scene({ start: vec(-500, -1000), end: vec(1500, -1000) }, 'elevation');
    const marks = () =>
      drawSection(f.model, sid).primitives.filter(
        (p) => p.source.elementId === id && /^(skrytý dílec|otevírání)/.test(p.source.role),
      );
    expect(marks().length).toBeGreaterThan(0);
    f.line(vec(-1000, -300), vec(2000, -300));
    expect(marks()).toEqual([]);
  });
});

describe('STAV-interier 7 – řez nábytkem tlustou čarou', () => {
  const cutPens = (f: ReturnType<typeof fixture>, sid: string, id: string) =>
    drawSection(f.model, sid)
      .primitives.filter((p) => p.source.elementId === id && p.kind === 'line' && p.source.role === 'obrys')
      .map((p) => (p.kind === 'line' ? p.stroke.pen : 0));

  it('STAV-interier 7: vypnutá položka Řez nábytkem tlustou čarou kreslí obrys řezu perem pohledu', () => {
    const { f, id, sid } = scene(ACROSS, 'section');
    const before = cutPens(f, sid, id);
    expect(before.length).toBeGreaterThan(0);
    const styleId = f.model.sections[sid]!.styleId;
    f.run('display.setItems', { styleId, items: { 'cabinet.cutBold': { visible: false } } });
    const after = cutPens(f, sid, id);
    expect(Math.max(...after)).toBeLessThan(Math.max(...before));
  });

  it('STAV-interier 7: pero, typ čáry a barva položky platí pro obrys řezu skříně, pracovní desky i předmětu', () => {
    const { f, id, sid } = scene(INSIDE, 'section');
    f.run('worktop.create', { cabinetIds: [id] });
    const [fridge] = f.run('item.place', { template: 'fridge', storeyId: f.storeyId, point: vec(200, 800) });
    const styleId = f.model.sections[sid]!.styleId;
    // Obrys desky je spojený s obrysem skříně pod ní do jedné čáry: desku pozná výška nad skříní (1500).
    const strokes = (el: string) =>
      drawSection(f.model, sid).primitives.flatMap((p) => {
        if (p.kind !== 'line' || p.source.role !== 'obrys') return [];
        const own = el === 'deska' ? p.source.elementId === id && p.points.some((q) => q.y > 1501) : false;
        return own || p.source.elementId === el ? [p.stroke] : [];
      });
    const els = [id, 'deska', fridge as string];
    const own = els.map((el) => strokes(el));
    expect(own.map((st) => st.length > 0)).toEqual([true, true, true]);
    const look = { pen: 7, lineType: 'dotted', color: '#123456' };
    f.run('display.setItems', { styleId, items: { 'cabinet.cutBold': look } });
    for (const el of els) for (const st of strokes(el)) expect(st).toEqual(look);
    // Vypnuto = perem pohledu, u předmětu stejně jako u skříně.
    f.run('display.setItems', { styleId, items: { 'cabinet.cutBold': { visible: false } } });
    els.forEach((el, k) => {
      for (const st of strokes(el)) expect(st.pen).toBeLessThan(own[k]![0]!.pen);
    });
  });
});
