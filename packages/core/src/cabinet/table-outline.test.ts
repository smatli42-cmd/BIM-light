// Tvar desky stolu (kontrola-menu 5, maketa-menu-nabytku 6): zaoblené rohy, ovál a vlastní obrys zůstanou při změně
// šířky, hloubky i tloušťky; nohy nečnějí ven.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { contourBox, ringPolygon } from '../profile/contour.ts';
import { cabinetTableQuery } from '../queries/cabinet-table.ts';
import { fixture } from '../testing/fixture.ts';
import { boardOutline } from './board-outline.ts';
import { ovalContour, roundedContour, topShapeOf } from './table-outline.ts';
import { tableTop } from './table.ts';
import type { Cabinet } from './types.ts';

const P = 'kontrola-menu 5 / tvar desky stolu';

function table(more: object = {}, size: object = { width: 1600, depth: 800 }) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.createTable', { ...at, height: 750, ...size, ...more });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const top = () => tableTop(c())!;
  const shape = () => topShapeOf(c().table!, top());
  const set = (p: object) => f.run('cabinet.setTable', { cabinetId: cid, ...p });
  const board = (p: object) => f.run('cabinet.setBoard', { cabinetId: cid, boardId: top().id, ...p });
  return { f, cid, c, top, shape, set, board };
}

const box = (t: ReturnType<typeof table>) => {
  const k = contourBox(boardOutline(t.top()));
  return [k.x1 - k.x0, k.y1 - k.y0].map((v) => Math.round(v * 10) / 10);
};
/** L deska: rovné hrany a jeden oblouk. */
const OWN = {
  points: [vec(0, 0), vec(1600, 0), vec(1600, 500), vec(1300, 800), vec(0, 800)],
  bulges: [0, 0, 0.4142, 0, 0],
};

describe(P, () => {
  it(`${P}: zaoblené rohy drží poloměr při změně šířky, hloubky i tloušťky`, () => {
    const t = table({ shape: 'rounded', radius: 120 });
    expect(t.shape()).toEqual({ shape: 'rounded', radius: 120 });
    t.set({ width: 1900, depth: 900 });
    expect(t.shape()).toEqual({ shape: 'rounded', radius: 120 });
    expect(box(t)).toEqual([1900, 900]);
    t.set({ topThickness: 40 });
    t.board({ thickness: 30 });
    expect(t.shape()).toEqual({ shape: 'rounded', radius: 120 });
    expect(t.top()).toMatchObject({ thickness: 30, z: 720 });
    expect(t.top().locked).toBeUndefined();
    // Tah hrany desky v editoru.
    t.board({ length: 1700 });
    expect(t.shape()).toEqual({ shape: 'rounded', radius: 120 });
    expect(t.c().table!.width).toBe(1700);
    t.set({ radius: 60 });
    expect(t.shape()).toEqual({ shape: 'rounded', radius: 60 });
  });

  it(`${P}: ovál se spočítá na nový rozměr, obdélník tvar zruší, kruh i zpět`, () => {
    const t = table({ shape: 'oval' });
    expect(t.shape()).toEqual({ shape: 'oval' });
    t.set({ width: 2000 });
    expect([t.shape(), box(t)]).toEqual([{ shape: 'oval' }, [2000, 800]]);
    t.set({ depth: 1000, height: 740 });
    expect([t.shape(), box(t)]).toEqual([{ shape: 'oval' }, [2000, 1000]]);
    t.set({ shape: 'round' });
    expect(t.shape()).toEqual({ shape: 'round' });
    t.set({ shape: 'rect', depth: 800 });
    expect(t.top().outline).toBeUndefined();
  });

  it(`${P}: ovál ze čtyř oblouků je hladký a leží v obdélníku`, () => {
    for (const [l, w] of [
      [1600, 800],
      [800, 1600],
      [1000, 1000],
    ] as const) {
      const k = contourBox(ovalContour(l, w));
      expect([k.x0, k.y0, k.x1, k.y1].map((v) => Math.round(v) + 0)).toEqual([0, 0, l, w]);
      const ring = ringPolygon(ovalContour(l, w));
      const pts = ring.filter((q, i) => {
        const n = ring[(i + 1) % ring.length]!;
        return Math.hypot(n.x - q.x, n.y - q.y) > 0.01;
      });
      const turns = pts.map((a, i) => {
        const [b, c] = [pts[(i + 1) % pts.length]!, pts[(i + 2) % pts.length]!];
        const [u, v] = [Math.atan2(b.y - a.y, b.x - a.x), Math.atan2(c.y - b.y, c.x - b.x)];
        return ((v - u + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      });
      expect(Math.max(...turns)).toBeLessThan(0.4);
      expect(Math.min(...turns)).toBeGreaterThan(-1e-6);
    }
    expect(roundedContour(800, 800, 400).points).toHaveLength(4);
  });

  it(`${P}: vlastní obrys se protáhne, poloměr oblouku zůstane; obdélník z Editoru 2D nezamkne desku`, () => {
    const t = table({ shape: 'contour', contour: OWN });
    expect([t.shape(), box(t)]).toEqual([{ shape: 'contour' }, [1600, 800]]);
    const bulges = t.top().outline!.bulges;
    t.set({ width: 1900, topThickness: 30 });
    expect([t.shape(), box(t)]).toEqual([{ shape: 'contour' }, [1900, 800]]);
    expect(t.top().outline!.bulges).toEqual(bulges);
    const u = table();
    u.f.run('cabinet.setBoardOutline', { cabinetId: u.cid, boardId: u.top().id, contour: OWN });
    expect(u.top().locked).toBeUndefined();
    u.set({ width: 2000 });
    expect([u.shape(), box(u)]).toEqual([{ shape: 'contour' }, [2000, 800]]);
    expect(() => u.set({ shape: 'contour' })).toThrow(/potřebuje contour/);
  });

  it(`${P}: obrys posunutý od rohu posune počátek stolu a stůl převezme obal`, () => {
    const t = table();
    const contour = { points: OWN.points.map((p) => vec(p.x + 100, p.y + 50)), bulges: OWN.bulges };
    t.f.run('cabinet.setBoardOutline', { cabinetId: t.cid, boardId: t.top().id, contour });
    expect(t.c().position).toEqual({ x: 100, y: 50 });
    expect(t.c().table).toMatchObject({ width: 1600, depth: 800 });
    expect(t.top()).toMatchObject({ x: 0, y: 0 });
  });

  it(`${P}: křivka bez rovné hrany se zvětší úměrně`, () => {
    // Vejce ze tří oblouků.
    const egg = { points: [vec(0, 0), vec(900, 0), vec(450, 700)], bulges: [0.5, 0.3, 0.3] };
    const t = table({ shape: 'contour', contour: egg, base: 'pedestal' }, {});
    const was = t.top();
    t.set({ width: was.length * 1.5, depth: was.width * 1.5 });
    const now = t.top().outline!;
    now.points.forEach((p, i) => {
      expect(p.x).toBeCloseTo(was.outline!.points[i]!.x * 1.5, -1);
      expect(now.bulges[i]).toBeCloseTo(was.outline!.bulges[i]!, 1);
    });
  });

  it(`${P}: nohy oválné desky jsou uvnitř desky, u obdélníku stojí jako dřív`, () => {
    const legX = (t: ReturnType<typeof table>) =>
      Math.min(
        ...t
          .c()
          .profileParts!.filter((p) => p.gen?.startsWith('table:leg'))
          .map((p) => p.path[0]!.x),
      );
    expect(legX(table())).toBe(70);
    expect(legX(table({ shape: 'oval' }))).toBeGreaterThan(200);
    expect(legX(table({ shape: 'rounded', radius: 50 }))).toBe(70);
  });

  it(`${P}: dotaz cabinet.table vrací skutečný tvar`, () => {
    const t = table({ radius: 90 });
    expect(cabinetTableQuery.run(t.f.model, {})).toMatchObject({
      tables: [{ top: { shape: 'rounded', radius: 90 } }],
    });
  });
});
