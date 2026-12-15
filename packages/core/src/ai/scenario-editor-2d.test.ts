// AI scénář úprav 2D kresby (ED1, docs/STAV-editor-2d.md, akceptační list 1–10): Odsadit, Zaoblit, Zkosit,
// Rozdělit, Spojit, Rozložit, Měřítko s referencí, Protáhnout, polární pole a mřížka, Kopírovat vlastnosti
// a Měřit – jen JSON voláními nástrojů, stejně jako myš v půdorysu, řezu, na výkrese a v razítku.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

type P = { x: number; y: number };
interface Row {
  id: string;
  kind: string;
  owner: { kind: string; sheetId?: string; titleBlockId?: string };
  shape: {
    radius?: number;
    a?: P;
    b?: P;
    center?: P;
    start?: number;
    end?: number;
    path?: { points: P[]; bulges: number[]; closed: boolean };
  };
  length: number;
  pen: number;
}

type Owner = Record<string, string>;

function setup() {
  const c = start();
  const owner: Owner = { storeyId: c.storeyId };
  const create = (shape: unknown, o: Owner = owner, extra: Record<string, unknown> = {}) =>
    must(c.ai.call<string[]>('draft.create', { ...o, shape, ...extra })[0]);
  const line = (a: P, b: P, o: Owner = owner) => create({ kind: 'line', a, b }, o);
  const all = () => c.ai.call<Row[]>('draft.list');
  const get = (id: string) => must(all().find((r) => r.id === id));
  const of = (o: Owner) => {
    const [key, id] = Object.entries(o)[0] as [string, string];
    const kind = { storeyId: 'storey', sectionId: 'section', sheetId: 'sheet', titleBlockId: 'titleBlock' }[
      key
    ];
    return all().filter((r) => r.owner.kind === kind && Object.values(r.owner).includes(id));
  };
  return { ...c, owner, create, line, all, get, of };
}

const rect = (w: number, h: number) => ({
  kind: 'polyline',
  path: {
    points: [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ],
    bulges: [0, 0, 0, 0],
    closed: true,
  },
});

describe('AI scénář: úpravy 2D kresby (ED1)', () => {
  it('navrh-editor-2d-2 / ED1 1: Zaoblit R 20 dvě čáry v pravém úhlu → tečný oblouk, čáry zkrácené', () => {
    const c = setup();
    const a = c.line({ x: 0, y: 0 }, { x: 1000, y: 0 });
    const b = c.line({ x: 1000, y: 0 }, { x: 1000, y: 1000 });
    const [arc] = c.ai.call<string[]>('draft.fillet', {
      a: { id: a, point: { x: 500, y: 0 } },
      b: { id: b, point: { x: 1000, y: 500 } },
      radius: 20,
    });
    expect(c.get(a).length).toBeCloseTo(980, 6);
    expect(c.get(b).length).toBeCloseTo(980, 6);
    const r = c.get(must(arc));
    expect(r.kind).toBe('arc');
    expect(r.shape.radius).toBeCloseTo(20, 6);
    expect(r.shape.center?.x).toBeCloseTo(980, 6);
    expect(r.shape.center?.y).toBeCloseTo(20, 6);
  });

  it('navrh-editor-2d-2 / ED1 2: Zaoblit volbou Křivka obdélník 600 × 400 R 50 → 4 oblouky, jedna křivka', () => {
    const c = setup();
    const id = c.create(rect(600, 400));
    c.ai.call('draft.fillet', { a: { id, point: { x: 300, y: 0 } }, radius: 50, polyline: true });
    const r = c.get(id);
    expect(r.shape.path?.closed).toBe(true);
    expect(r.shape.path?.points).toHaveLength(8);
    expect(r.shape.path?.bulges.filter((b) => Math.abs(b) > 0)).toHaveLength(4);
    expect(r.length).toBeCloseTo(2 * 500 + 2 * 300 + 2 * Math.PI * 50, 0);
    expect(c.of(c.owner)).toHaveLength(1);
  });

  it('navrh-editor-2d-2 / ED1 3: Zaoblit dvě rovnoběžky 40 mm od sebe → půlkruh R 20 na koncích', () => {
    const c = setup();
    const a = c.line({ x: 0, y: 0 }, { x: 1000, y: 0 });
    const b = c.line({ x: 0, y: 40 }, { x: 900, y: 40 });
    const [arc] = c.ai.call<string[]>('draft.fillet', {
      a: { id: a, point: { x: 900, y: 0 } },
      b: { id: b, point: { x: 800, y: 40 } },
      radius: 5,
    });
    const r = c.get(must(arc));
    expect(r.shape.radius).toBeCloseTo(20, 6);
    expect(r.shape.center).toMatchObject({ x: expect.closeTo(1000, 6), y: expect.closeTo(20, 6) });
    expect(c.get(b).shape.b?.x).toBeCloseTo(1000, 6);
  });

  it('navrh-editor-2d-2 / ED1 4: Odsadit křivku s obloukem o 18 ven → ostré rohy, soustředný oblouk R + 18', () => {
    const c = setup();
    // Čára 0,0 → 1000,0, půlkruh R 500 nahoru do 0,0 (uzavřený tvar „náhrobek“).
    const id = c.create({
      kind: 'polyline',
      path: {
        points: [
          { x: 0, y: 0 },
          { x: 1000, y: 0 },
        ],
        bulges: [0, 1],
        closed: true,
      },
    });
    const [o] = c.ai.call<string[]>('draft.offset', { id, distance: 18, side: { x: 500, y: -100 } });
    const r = c.get(must(o));
    const pts = must(r.shape.path).points;
    // Rovný úsek o 18 níž, prodloužený až k soustřednému oblouku R 518 (ostrý roh = průsečík).
    expect(pts).toHaveLength(2);
    for (const q of pts) {
      expect(q.y).toBeCloseTo(-18, 6);
      expect(Math.hypot(q.x - 500, q.y)).toBeCloseTo(518, 6);
    }
    const half = Math.asin(18 / 518);
    expect(r.length).toBeCloseTo(2 * 518 * Math.cos(half) + 518 * (Math.PI + 2 * half), 0);
  });

  it('navrh-editor-2d-2 / ED1 5: Zkosit 30 / 30 → úsečka 42,4; Zkosit 30 a 45° → stejně', () => {
    for (const extra of [{ d2: 30 }, { angleDeg: 45 }]) {
      const c = setup();
      const a = c.line({ x: 0, y: 0 }, { x: 1000, y: 0 });
      const b = c.line({ x: 1000, y: 0 }, { x: 1000, y: 1000 });
      const [ch] = c.ai.call<string[]>('draft.chamfer', {
        a: { id: a, point: { x: 500, y: 0 } },
        b: { id: b, point: { x: 1000, y: 500 } },
        d1: 30,
        ...extra,
      });
      expect(c.get(must(ch)).length).toBeCloseTo(42.4, 1);
      expect(c.get(a).length).toBeCloseTo(970, 6);
    }
  });

  it('navrh-editor-2d-2 / ED1 6: Rozdělit čáru 1000 v bodě 400 → 400 a 600; kružnici dvěma body → oblouk', () => {
    const c = setup();
    const l = c.line({ x: 0, y: 0 }, { x: 1000, y: 0 });
    const [n] = c.ai.call<string[]>('draft.break', { id: l, at: { x: 400, y: 0 } });
    expect([c.get(l).length, c.get(must(n)).length]).toEqual([400, 600]);
    const k = c.create({ kind: 'circle', center: { x: 0, y: 0 }, radius: 100 });
    c.ai.call('draft.break', { id: k, at: { x: 100, y: 0 }, at2: { x: 0, y: 100 } });
    expect(c.get(k).kind).toBe('arc');
    expect(c.get(k).length).toBeCloseTo(1.5 * Math.PI * 100, 0);
  });

  it('navrh-editor-2d-2 / ED1 7: Spojit 4 navazující čáry → uzavřená křivka; Rozložit → zase 4 čáry', () => {
    const c = setup();
    const ids = [
      c.line({ x: 0, y: 0 }, { x: 600, y: 0 }),
      c.line({ x: 600, y: 400 }, { x: 600, y: 0 }),
      c.line({ x: 600, y: 400 }, { x: 0, y: 400 }),
      c.line({ x: 0, y: 0.05 }, { x: 0, y: 400 }),
    ];
    c.ai.call('draft.join', { ids });
    const joined = c.of(c.owner);
    expect(joined).toHaveLength(1);
    expect(joined[0]?.shape.path?.closed).toBe(true);
    expect(joined[0]?.length).toBeCloseTo(2000, 0);
    c.ai.call('draft.explode', { ids: [must(ids[0])] });
    const lines = c.of(c.owner);
    expect(lines.map((r) => r.kind)).toEqual(['line', 'line', 'line', 'line']);
  });

  it('navrh-editor-2d-2 / ED1 8: Měřítko s referencí 2 400 → 3 000 = celý výběr × 1,25 (i text)', () => {
    const c = setup();
    const l = c.line({ x: 0, y: 0 }, { x: 2400, y: 0 });
    const k = c.create({ kind: 'circle', center: { x: 1000, y: 1000 }, radius: 200 });
    c.ai.call('selection.transform', {
      draftIds: [l, k],
      scale: { center: { x: 0, y: 0 }, reference: { a: { x: 0, y: 0 }, b: { x: 2400, y: 0 }, length: 3000 } },
    });
    expect(c.get(l).length).toBe(3000);
    expect(c.get(k).shape).toMatchObject({ radius: 250, center: { x: 1250, y: 1250 } });
  });

  it('navrh-editor-2d-2 / ED1 9: polární pole 6 kopií kolem středu → po 60°, otočené; mřížka 2 × 3', () => {
    const c = setup();
    const l = c.line({ x: 100, y: 0 }, { x: 200, y: 0 });
    const copies = c.ai.call<string[]>('selection.copyArray', {
      draftIds: [l],
      polar: { center: { x: 0, y: 0 }, count: 5 },
    });
    expect(copies).toHaveLength(5);
    const first = c.get(must(copies[0])).shape;
    expect(first.a).toMatchObject({ x: expect.closeTo(50, 6), y: expect.closeTo(86.6025, 3) });
    const grid = c.ai.call<string[]>('selection.copyArray', {
      draftIds: [l],
      grid: { rows: 2, columns: 3, dx: 300, dy: 500 },
    });
    expect(grid).toHaveLength(5);
  });

  it('navrh-editor-2d-2 / ED1 10: totéž v řezu, na výkrese a v razítku (souřadnice vlastníka)', () => {
    const c = setup();
    const sec = must(
      c.ai.call<string[]>('section.create', { start: { x: -1000, y: 2000 }, end: { x: 7000, y: 2000 } })[0],
    );
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
    const [blockId] = c.ai.call<string[]>('titleBlock.create', { name: 'R', width: 120, height: 30 });
    for (const o of [{ sectionId: sec }, { sheetId: must(sheetId) }, { titleBlockId: must(blockId) }]) {
      const before = c.of(o).length;
      const a = c.line({ x: 0, y: 0 }, { x: 100, y: 0 }, o);
      const b = c.line({ x: 100, y: 0 }, { x: 100, y: 50 }, o);
      c.ai.call('draft.fillet', {
        a: { id: a, point: { x: 50, y: 0 } },
        b: { id: b, point: { x: 100, y: 25 } },
        radius: 10,
      });
      c.ai.call('selection.transform', { draftIds: [a], rotate: { center: { x: 0, y: 0 }, angleDeg: 90 } });
      expect(c.get(a).shape.b).toMatchObject({ x: expect.closeTo(0, 6), y: expect.closeTo(90, 6) });
      const [off] = c.ai.call<string[]>('draft.offset', { id: b, distance: 5, side: { x: 200, y: 30 } });
      expect(c.get(must(off)).shape.a?.x).toBeCloseTo(105, 6);
      expect(c.of(o)).toHaveLength(before + 4);
    }
  });

  it('navrh-editor-2d-2 / 4.2: Protáhnout, Kopírovat vlastnosti a Měřit', () => {
    const c = setup();
    const r = c.create(rect(600, 400), c.owner, { pen: 3 });
    c.ai.call('selection.stretch', {
      draftIds: [r],
      box: { a: { x: 500, y: -50 }, b: { x: 700, y: 450 } },
      vector: { x: 200, y: 0 },
    });
    expect(c.get(r).length).toBe(2 * 800 + 2 * 400);
    const l = c.line({ x: 0, y: -500 }, { x: 300, y: -900 });
    c.ai.call('draft.matchProps', { from: r, ids: [l] });
    expect(c.get(l).pen).toBe(3);
    expect(
      c.ai.call('draft.measure', {
        points: [
          { x: 0, y: 0 },
          { x: 300, y: 400 },
        ],
      }),
    ).toMatchObject({
      distance: 500,
      angleDeg: 53.1,
    });
    expect(c.ai.call('draft.measure', { ids: [r, l] })).toMatchObject({ length: 2900, area: 320000 });
  });
});
