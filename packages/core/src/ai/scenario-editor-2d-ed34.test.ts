// AI scénář kreslení a kót 2D (ED3, ED4; docs/STAV-editor-2d.md, akceptační list ED3 a ED4): tečné
// konstrukce, mnohoúhelník, elipsa, volná křivka, šrafa klikem do oblasti s ostrůvkem, přesun / kopie /
// zrcadlení a kóty poloměru, průměru, úhlu, délky oblouku a od bodu vložení – jen JSON voláními nástrojů,
// stejně jako myš v půdorysu, řezu, na výkrese, v razítku a v okně Editoru 2D.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

type P = { x: number; y: number };
interface Row {
  id: string;
  kind: string;
  shape: {
    kind: string;
    center?: P;
    radius?: number;
    a?: P;
    b?: P;
    path?: { points: P[]; bulges: number[]; closed: boolean };
    holes?: unknown[];
    points?: P[];
    refs?: unknown[];
  };
  value?: number;
  text?: string;
  linked?: boolean;
}

function setup() {
  const c = start();
  const owner = { storeyId: c.storeyId };
  const create = (shape: unknown, o: Record<string, string> = owner) =>
    must(c.ai.call<string[]>('draft.create', { ...o, shape })[0]);
  const all = () => c.ai.call<Row[]>('draft.list');
  const get = (id: string) => must(all().find((r) => r.id === id));
  return { ...c, owner, create, all, get };
}

const line = (a: P, b: P) => ({ kind: 'line', a, b });
const circle = (center: P, radius: number) => ({ kind: 'circle', center, radius });
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

describe('AI scénář: kreslení 2D (ED3)', () => {
  it('navrh-editor-2d-2 / ED3 1: tečna – tečna ke kružnicím R 100 a R 60 → vnější tečna', () => {
    const c = setup();
    const a = c.create(circle({ x: 0, y: 0 }, 100));
    const b = c.create(circle({ x: 500, y: 0 }, 60));
    const [id] = c.ai.call<string[]>('draft.lineTangent', {
      a,
      b,
      nearA: { x: 0, y: 100 },
      nearB: { x: 500, y: 60 },
    });
    const s = c.get(must(id)).shape;
    expect(dist(s.a as P, { x: 0, y: 0 })).toBeCloseTo(100, 3);
    expect(dist(s.b as P, { x: 500, y: 0 })).toBeCloseTo(60, 3);
  });

  it('navrh-editor-2d-2 / ED3 2: kružnice TTR R 30 mezi čarami svírajícími 60°', () => {
    const c = setup();
    const a = c.create(line({ x: 0, y: 0 }, { x: 1000, y: 0 }));
    const b = c.create(line({ x: 0, y: 0 }, { x: 500, y: 866.03 }));
    const [id] = c.ai.call<string[]>('draft.circleTangent', {
      to: [a, b],
      near: [
        { x: 100, y: 0 },
        { x: 50, y: 86 },
      ],
      radius: 30,
    });
    const s = c.get(must(id)).shape;
    expect(s.radius).toBe(30);
    expect(s.center?.y).toBeCloseTo(30, 2);
  });

  it('navrh-editor-2d-2 / ED3 3: tečný oblouk z konce úsečky – klikem i poloměrem + úhlem', () => {
    const c = setup();
    const l = c.create(line({ x: 0, y: 0 }, { x: 100, y: 0 }));
    const [a1] = c.ai.call<string[]>('draft.arcTangent', { from: l, end: { x: 200, y: 100 } });
    expect(c.get(must(a1)).shape.radius).toBeCloseTo(100, 6);
    const [a2] = c.ai.call<string[]>('draft.arcTangent', {
      from: l,
      near: { x: 0, y: 0 },
      radius: 50,
      angleDeg: 90,
    });
    expect(c.get(must(a2)).shape.radius).toBeCloseTo(50, 6);
  });

  it('navrh-editor-2d-2 / ED3 4, 5: mnohoúhelník opsaný R 50 (hrana 57,7), elipsa 400 × 250 / 30°, volná křivka', () => {
    const c = setup();
    const [pg] = c.ai.call<string[]>('draft.polygon', {
      ...c.owner,
      center: { x: 0, y: 0 },
      radius: 50,
      sides: 6,
    });
    const pts = must(c.get(must(pg)).shape.path).points;
    expect(dist(pts[0] as P, pts[1] as P)).toBeCloseTo(57.7, 1);
    const end = { x: 200 * Math.cos(Math.PI / 6), y: 200 * Math.sin(Math.PI / 6) };
    const [el] = c.ai.call<string[]>('draft.ellipse', {
      ...c.owner,
      center: { x: 0, y: 0 },
      axisEnd: end,
      ratio: 0.625,
    });
    expect(c.get(must(el)).shape.path?.closed).toBe(true);
    const [half] = c.ai.call<string[]>('draft.ellipse', {
      ...c.owner,
      center: { x: 0, y: 0 },
      axisEnd: end,
      ratio: 0.625,
      fromDeg: 0,
      toDeg: 180,
    });
    expect(c.get(must(half)).shape.path?.closed).toBe(false);
    const [sp] = c.ai.call<string[]>('draft.spline', {
      ...c.owner,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 80 },
        { x: 250, y: 0 },
      ],
    });
    expect(c.get(must(sp)).kind).toBe('polyline');
  });

  it('navrh-editor-2d-2 / ED3 6: šrafa klikem do oblasti ze čtyř čar s kružnicí uvnitř → ostrůvek', () => {
    const c = setup();
    const corners: P[] = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 600 },
      { x: 0, y: 600 },
    ];
    corners.forEach((p, i) => c.create(line(p, corners[(i + 1) % 4] as P)));
    c.create(circle({ x: 500, y: 300 }, 100));
    const [h] = c.ai.call<string[]>('draft.hatchAt', { ...c.owner, point: { x: 100, y: 100 } });
    const s = c.get(must(h)).shape;
    expect(s.kind).toBe('hatch');
    expect(s.holes).toHaveLength(1);
    expect(() => c.ai.call('draft.hatchAt', { ...c.owner, point: { x: 2000, y: 2000 } })).toThrow(/uzavřené/);
  });

  it('navrh-editor-2d-2 / ED3: přesunout, kopírovat a zrcadlit kresbu (M, CO, MI)', () => {
    const c = setup();
    const l = c.create(line({ x: 0, y: 0 }, { x: 100, y: 0 }));
    c.ai.call('selection.move', { draftIds: [l], vector: { x: 10, y: 20 } });
    expect(c.get(l).shape.a).toEqual({ x: 10, y: 20 });
    const copies = c.ai.call<string[]>('selection.copy', { draftIds: [l], vectors: [{ x: 0, y: 100 }] });
    expect(copies).toHaveLength(1);
    const [m] = c.ai.call<string[]>('selection.transform', {
      draftIds: [l],
      mirror: { a: { x: 0, y: -100 }, b: { x: 100, y: -100 } },
      copy: true,
    });
    expect(c.get(must(m)).shape.a?.y).toBeCloseTo(-220, 6);
  });
});

describe('AI scénář: kóty 2D (ED4)', () => {
  it('navrh-editor-2d-2 / ED4 1: kružnice → Ø 250, oblouk → R 40; přepis Ø 300 změní kružnici', () => {
    const c = setup();
    const k = c.create(circle({ x: 0, y: 0 }, 125));
    const a = c.create({ kind: 'arc', center: { x: 500, y: 0 }, radius: 40, start: 0, end: Math.PI / 2 });
    const [d1] = c.ai.call<string[]>('draft.dimension', { dim: 'diameter', of: [k], at: { x: 200, y: 200 } });
    const [d2] = c.ai.call<string[]>('draft.dimension', { dim: 'radius', of: [a], at: { x: 560, y: 60 } });
    expect(c.get(must(d1))).toMatchObject({ value: 250, text: 'Ø 250', linked: true });
    expect(c.get(must(d2))).toMatchObject({ value: 40, text: 'R 40' });
    c.ai.call('draft.setDimValue', { id: must(d1), value: 300 });
    expect(c.get(k).shape.radius).toBe(150);
    expect(c.get(must(d1)).value).toBe(300);
  });

  it('navrh-editor-2d-2 / ED4 2: úhel mezi dvěma čarami 37,5°; přepis 45° otočí druhou čáru', () => {
    const c = setup();
    const r = (37.5 * Math.PI) / 180;
    const a = c.create(line({ x: 0, y: 0 }, { x: 1000, y: 0 }));
    const b = c.create(line({ x: 0, y: 0 }, { x: 1000 * Math.cos(r), y: 1000 * Math.sin(r) }));
    const [d] = c.ai.call<string[]>('draft.dimension', {
      dim: 'angle',
      of: [a, b],
      near: [
        { x: 500, y: 0 },
        { x: 400, y: 300 },
      ],
      at: { x: 300, y: 80 },
    });
    expect(c.get(must(d)).value).toBeCloseTo(37.5, 2);
    c.ai.call('draft.setDimValue', { id: must(d), value: 45 });
    const s = c.get(b).shape;
    expect(Math.atan2((s.b as P).y, (s.b as P).x) * (180 / Math.PI)).toBeCloseTo(45, 4);
    expect(c.get(a).shape.b).toEqual({ x: 1000, y: 0 });
  });

  it('navrh-editor-2d-2 / ED4 3: zarovnaná kóta šikmé hrany 707, délka oblouku ⌒ 314', () => {
    const c = setup();
    c.create(line({ x: 0, y: 0 }, { x: 500, y: 500 }));
    const [al] = c.ai.call<string[]>('draft.dimension', {
      ...c.owner,
      dim: 'aligned',
      points: [
        { x: 0, y: 0 },
        { x: 500, y: 500 },
      ],
      at: { x: 0, y: 200 },
    });
    expect(c.get(must(al))).toMatchObject({ text: '707,1', linked: true });
    const a = c.create({ kind: 'arc', center: { x: 0, y: 0 }, radius: 200, start: 0, end: Math.PI / 2 });
    const [ar] = c.ai.call<string[]>('draft.dimension', {
      dim: 'arcLength',
      of: [a],
      at: { x: 180, y: 180 },
    });
    expect(c.get(must(ar)).text).toBe('⌒ 314,2');
  });

  it('navrh-editor-2d-2 / ED4 4: v bloku kóta od bodu vložení k rohu; přepis posune roh; kopie kóty s čarou měří kopii, po smazání čáry se kóta odpojí', () => {
    const c = setup();
    const [blockId] = c.ai.call<string[]>('block.create', { name: 'Značka', purpose: 'symbol' });
    const o = { blockId: must(blockId) };
    const l = c.create(line({ x: 0, y: 0 }, { x: 120, y: 0 }), o);
    const [d] = c.ai.call<string[]>('draft.dimension', {
      ...o,
      dim: 'aligned',
      points: [
        { x: 0, y: 0 },
        { x: 120, y: 0 },
      ],
      at: { x: 60, y: -10 },
    });
    expect(c.get(must(d))).toMatchObject({ value: 120, linked: true });
    c.ai.call('draft.setDimValue', { id: must(d), value: 150 });
    expect(c.get(l).shape.b).toEqual({ x: 150, y: 0 });
    const [cl, cd] = c.ai.call<string[]>('selection.copy', {
      draftIds: [l, must(d)],
      vectors: [{ x: 0, y: 50 }],
    });
    c.ai.call('draft.setVertex', { draftId: must(cl), index: 1, point: { x: 200, y: 50 } });
    // Kopie kóty měří od bodu vložení (vazba base) ke konci kopie čáry.
    expect(c.get(must(cd)).value).toBeCloseTo(Math.hypot(200, 50), 1);
    expect(c.get(must(d)).value).toBe(150);
    c.ai.call('draft.delete', { draftIds: [l] });
    expect(c.get(must(d))).toMatchObject({ value: 150, linked: false });
  });

  it('navrh-editor-2d-2 / ED4: kóta i na výkrese (stejný příkaz, jiný vlastník)', () => {
    const c = setup();
    const sheets = c.ai.call<string[]>('sheet.create', { name: 'Výkres' });
    const sheetId = must(sheets[0]);
    const k = c.create(circle({ x: 100, y: 100 }, 20), { sheetId });
    const [d] = c.ai.call<string[]>('draft.dimension', { dim: 'radius', of: [k], at: { x: 130, y: 130 } });
    expect(c.get(must(d))).toMatchObject({ text: 'R 20' });
  });
});
