// Vlastní obrys stupně (atyp, etapa K3; navrh-schodiste-ai-2 část 3 stair.setStep, ukázka U4): rozšíření
// a zaoblení obrysu z kostry, tvar z 2D kresby (shapeId), zámek, půdorys, 3D a přesun se schodištěm.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { z1Params } from '../samples/stair-z1.ts';
import { stairGeometry } from './geometry.ts';
import { planLines } from './plan-lines.ts';
import { stairAllSolids } from './solids-all.ts';
import { polygonArea } from './step-outline.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-ai-2 / 3 stair.setStep (K3)';

function z1() {
  const ai = testEditor();
  const c = { ai, storeyId: ai.storeyId };
  const id = must(c.ai.call<string[]>('stair.create', z1Params(c.storeyId))[0]);
  const geo = () => {
    const g = stairGeometry(c.ai.model(), must(c.ai.model().stairs[id]));
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  const step = (n: number) => must(geo().skeleton.steps.find((x) => x.number === n));
  return { ...c, id, geo, step };
}

/** Obrys stupně (test spadne, když chybí). */
const ol = (x: { outline: readonly { x: number; y: number }[] | null }) => {
  if (!x.outline) throw new Error('stupeň bez obrysu');
  return x.outline;
};
const xs = (p: readonly { x: number }[]) => p.map((q) => q.x);
const ys = (p: readonly { y: number }[]) => p.map((q) => q.y);

describe(`${N}: obrys stupně`, () => {
  it(`${N}: extend rozšíří první stupeň do stran a dopředu, round zaoblí přední rohy`, () => {
    const s = z1();
    const before = ol(s.step(1));
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, extend: { left: 300, right: 200, front: 100 } });
    const o = ol(s.step(1));
    expect(s.step(1).custom).toBe(true);
    // Rameno 1 vede v +x, levý okraj y = 1000, pravý y = 0, nástup x = 0.
    expect(Math.max(...ys(o))).toBeCloseTo(1300, 3);
    expect(Math.min(...ys(o))).toBeCloseTo(-200, 3);
    expect(Math.min(...xs(o))).toBeCloseTo(-100, 3);
    expect(Math.max(...xs(o))).toBeCloseTo(Math.max(...xs(before)), 3);
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, extend: { left: 300, right: 300 }, round: 200 });
    const r = ol(s.step(1));
    expect(r.length).toBeGreaterThan(8);
    const rect = (1000 + 600) * 275;
    expect(polygonArea(r)).toBeLessThan(rect - 1000);
    expect(polygonArea(r)).toBeGreaterThan(rect - 2 * 200 * 200);
  });

  it(`${N}: shapeId vezme uzavřený tvar z 2D kresby; otevřený tvar čitelně odmítne`, () => {
    const s = z1();
    const ring = [
      { x: -200, y: -150 },
      { x: 275, y: -150 },
      { x: 275, y: 1150 },
      { x: -200, y: 1150 },
    ];
    const [shapeId] = s.ai.call<string[]>('draft.create', {
      storeyId: s.storeyId,
      shape: { kind: 'polyline', path: { points: ring, bulges: [0, 0, 0, 0.4], closed: true } },
    });
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, shapeId });
    const o = ol(s.step(1));
    expect(Math.min(...xs(o))).toBeLessThan(-200);
    expect(s.ai.model().stairs[s.id]?.steps['1']?.shapeId).toBe(shapeId);
    const [line] = s.ai.call<string[]>('draft.create', {
      storeyId: s.storeyId,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } },
    });
    expect(s.ai.raw('stair.setStep', { stairId: s.id, step: 1, shapeId: line }).error?.message).toMatch(
      /není uzavřený/,
    );
    expect(s.ai.raw('stair.setStep', { stairId: s.id, step: 1, shapeId: 'nic' }).error?.code).toBe(
      'not-found',
    );
  });

  it(`${N}: poslední výška ramene nemá stupnici – obrys nejde; křížící se obrys odmítne`, () => {
    const s = z1();
    const bad = s.ai.raw('stair.setStep', { stairId: s.id, step: 9, extend: { left: 100 } });
    expect(bad.error?.message).toMatch(/nemá stupnici/);
    const bow = [
      { x: 0, y: 0 },
      { x: 275, y: 1000 },
      { x: 275, y: 0 },
      { x: 0, y: 1000 },
    ];
    expect(s.ai.raw('stair.setStep', { stairId: s.id, step: 2, outline: bow }).error?.message).toMatch(
      /kříží/,
    );
  });

  it(`${N}: zámek – se zámkem obrys stojí, bez zámku jde se stupněm při změně dělení`, () => {
    const s = z1();
    s.ai.call('stair.setStep', { stairId: s.id, step: 3, extend: { left: 100 }, lock: true });
    const locked = ol(s.step(3));
    s.ai.call('stair.setStep', { stairId: s.id, step: 4, extend: { left: 100 }, lock: false });
    const free = ol(s.step(4));
    s.ai.call('stair.setDivision', { stairId: s.id, risers: 20 });
    expect(ol(s.step(3))).toEqual(locked);
    const moved = ol(s.step(4));
    expect(Math.min(...xs(moved))).not.toBeCloseTo(Math.min(...xs(free)), 1);
    expect(Math.min(...xs(moved))).toBeCloseTo(Math.min(...xs(must(s.step(4).front))), 1);
    // null vrátí obrys z kostry; výjimka bez ostatních hodnot zmizí.
    s.ai.call('stair.setStep', { stairId: s.id, step: 3, outline: null });
    expect(s.step(3).custom).toBeUndefined();
    expect(s.ai.model().stairs[s.id]?.steps['3']).toBeUndefined();
  });

  it(`${N}: půdorys kreslí obrys stupně a uvnitř něj nekreslí boky ani hrany; 3D má plný blok od podlahy`, () => {
    const s = z1();
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, extend: { left: 300, right: 300 } });
    const g = s.geo();
    const lines = planLines(g, null);
    expect(lines.filter((l) => l.role === 'obrys stupně')).toHaveLength(1);
    // Bok ramene y = 0 začíná až za prvním stupněm (x ≥ 275).
    const side = lines.filter((l) => l.role === 'bok ramene' && l.points.every((p) => Math.abs(p.y) < 0.5));
    expect(Math.min(...side.flatMap((l) => xs(l.points)))).toBeCloseTo(275, 1);
    const solids = stairAllSolids(s.ai.model(), must(s.ai.model().stairs[s.id]));
    const block = solids.filter((x) => x.key.startsWith('run:1:step:1'));
    expect(block.length).toBeGreaterThan(0);
    const zs = block.flatMap((b) => b.faces.flat().map((p) => p.z));
    expect(Math.min(...zs)).toBeCloseTo(g.bottom, 3);
    expect(Math.max(...zs)).toBeCloseTo(must(s.step(1)).z, 3);
    const ys3 = block.flatMap((b) => b.faces.flat().map((p) => p.y));
    expect(Math.min(...ys3)).toBeCloseTo(-300, 3);
  });

  it(`${N} / kontrola K3a: zúžený atyp monolitu – z klínu stupně zůstane jen pás desky pod nižším nášlapem`, () => {
    const s = z1();
    const o = ol(s.step(3));
    const [x0, x1] = [Math.min(...xs(o)), Math.max(...xs(o))];
    const [y0, y1] = [Math.min(...ys(o)) + 200, Math.max(...ys(o)) - 200];
    const rect = [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ];
    s.ai.call('stair.setStep', { stairId: s.id, step: 3, outline: rect });
    const st = s.step(3);
    const solids = stairAllSolids(s.ai.model(), must(s.ai.model().stairs[s.id]));
    const wedge = solids
      .filter((x) => x.key === 'run:1:tread:3')
      .flatMap((b) => b.faces.flat().map((p) => p.z));
    expect(wedge.length).toBeGreaterThan(0);
    expect(Math.max(...wedge)).toBeLessThanOrEqual(st.z - st.rise + 0.5);
    const block = solids.filter((x) => x.key.startsWith('run:1:step:3')).flatMap((b) => b.faces.flat());
    expect(Math.min(...block.map((p) => p.y))).toBeCloseTo(y0, 3);
  });

  it(`${N}: obrys stupně jde se schodištěm při přesunu (selection.move)`, () => {
    const s = z1();
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, extend: { right: 200 } });
    const before = ol(s.step(1));
    s.ai.call('selection.move', { stairIds: [s.id], vector: { x: 500, y: 0, z: 0 } });
    expect(ol(s.step(1)).map((p) => p.x - 500)).toEqual(before.map((p) => p.x));
  });
});
