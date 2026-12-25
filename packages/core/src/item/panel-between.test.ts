// Panel mezi skříněmi a řada panelů (docs/STAV-nabytek-atyp.md, akceptační list „Čalouněný panel“ 5–6).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { board, boxIn, cabinet, panel } from '../testing/panel.ts';

const N = 'STAV-nabytek-atyp / panel';

describe(`${N} 5: mezi dvěma skříněmi`, () => {
  const pair = (f: Fixture, gap = 700) => [cabinet(f, 0), cabinet(f, 800 + gap)] as const;

  it(`${N} 5: sedák převezme šířku mezery, výška sedu je horní líc`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b], level: 450 }, { height: 480, thickness: 80 });
    const k = boxIn(f, id, a);
    expect(k.x).toEqual([802, 1498]);
    expect(k.z).toEqual([370, 450]);
    expect(k.y[1]! - k.y[0]!).toBeCloseTo(480, 0);
    expect(f.model.items[id]!.params.width).toBe(696);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N} 5: posun skříně sedák přizpůsobí; mezera mimo míry ho nechá a ohlásí`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    f.run('selection.move', { cabinetIds: [b], vector: { x: 200, y: 0, z: 0 } });
    expect(f.model.items[id]!.params.width).toBe(896);
    const r = f.editor.execute('selection.move', { cabinetIds: [b], vector: { x: 9000, y: 0, z: 0 } });
    expect(r.ok && r.notes?.join()).toMatch(/už mezi skříněmi nesedí/);
    expect(f.model.items[id]!.mount?.kind).toBe('between');
  });

  it(`${N} 5: opěrák mezi skříněmi stojí u zad ve zvolené výšce`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [b, a], pose: 'back', level: 500 }, { height: 300 });
    const k = boxIn(f, id, a);
    expect(k.x).toEqual([802, 1498]);
    expect(k.z).toEqual([500, 800]);
    expect(k.y[1]).toBeCloseTo(500, 0);
  });

  it(`${N} 5: chyby – mezera není, výška bez boku, pevná šířka nesedí`, () => {
    const f = fixture();
    const [a, b] = pair(f, 700);
    const c = cabinet(f, 2300);
    expect(() => panel(f, { kind: 'between', cabinets: [b, c] })).toThrow(/žádná mezera/);
    expect(() => panel(f, { kind: 'between', cabinets: [a, b], level: 1400 })).toThrow(/bok, na kterém/);
    expect(() => panel(f, { kind: 'between', cabinets: [a, b], fit: 'none' })).toThrow(/užší než mezera/);
    expect(() =>
      f.run('item.place', { template: 'chair', mount: { kind: 'between', cabinets: [a, b] } }),
    ).toThrow(/cushionPanel/);
  });

  it(`${N} 5: smazaná skříň sedák uvolní, položit ho jde na korpus`, () => {
    const f = fixture();
    const [a, b] = pair(f);
    const id = panel(f, { kind: 'between', cabinets: [a, b] });
    f.run('selection.delete', { cabinetIds: [b] });
    expect(f.model.items[id]!.mount).toBeUndefined();
    f.run('item.update', {
      itemId: id,
      mount: { kind: 'face', host: { board: [a, board(f, a, 'strop').id] } },
    });
    expect(boxIn(f, id, a).z).toEqual([900, 960]);
  });
});

describe(`${N} 6: opakování`, () => {
  it(`${N} 6: mřížka 2 × 2 souměrně podle osy boku, jeden krok Zpět`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const side = board(f, cab, 'bok pravý');
    const steps = f.editor.history.length;
    const ids = f.run('item.place', {
      ...{ template: 'cushionPanel', params: { width: 200, height: 200 } },
      mount: { kind: 'face', host: { board: [cab, side.id] } },
      array: { cols: 2, rows: 2, gap: [20, 40] },
    });
    expect(ids).toHaveLength(4);
    const boxes = ids.map((id) => boxIn(f, id, cab));
    const mid = side.y + side.length / 2;
    expect(Math.min(...boxes.map((b) => b.y[0]!))).toBeCloseTo(mid - 210, 0);
    expect(Math.max(...boxes.map((b) => b.y[1]!))).toBeCloseTo(mid + 210, 0);
    expect(Math.min(...boxes.map((b) => b.z[0]!))).toBeCloseTo(450 - 220, 0);
    expect(new Set(ids.map((id) => f.model.items[id]!.mark)).size).toBe(1);
    expect(f.editor.history.length).toBe(steps + 1);
  });

  it(`${N} 6: item.array z jednoho kusu; bez rozteče stejné mezery; co se nevejde, je chyba`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const id = panel(
      f,
      { kind: 'face', host: { board: [cab, board(f, cab, 'strop').id] } },
      { width: 200, height: 200 },
    );
    const more = f.run('item.array', { itemId: id, cols: 3 });
    const top = board(f, cab, 'strop');
    const gap = (top.length - 600) / 4;
    expect(boxIn(f, id, cab).x[0]).toBeCloseTo(top.x + gap, 0);
    expect(boxIn(f, more[1]!, cab).x[1]).toBeCloseTo(top.x + top.length - gap, 0);
    expect(() => f.run('item.array', { itemId: id, cols: 9 })).toThrow(/nevejde/);
  });
});
