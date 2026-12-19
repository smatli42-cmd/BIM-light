// AI scénář – zaoblené rohy pracovní desky (fronta-nalezu-2 PM5-10): deska přes dvě skříňky, roh zadaný
// bodem a poloměrem (worktop.setCorners › corners), roh z obrysu s obloukem (› contour, jak ho dá $sheet
// z PDF), rohy jdou se skříňkami a null je zruší.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Row {
  outline: { x: number; y: number }[][];
  corners?: { x: number; y: number; radius: number }[];
}

const P = 'fronta-nalezu-2 PM5-10';
const box = (pts: readonly { x: number; y: number }[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
});

describe(`AI scénář: ${P} / zaoblené rohy pracovní desky`, () => {
  it(`${P}: roh bodem a poloměrem, roh z obrysu s obloukem, posun skříněk, zrušení`, () => {
    const c = start();
    const [left] = room(c);
    const cabs = [700, 1300].flatMap((y) =>
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y },
        ...{ width: 600, height: 870, depth: 560, plinth: 100, doors: 1 },
      }),
    );
    const [id] = c.ai.call<string[]>('worktop.create', { cabinetIds: cabs });
    const list = () => must(c.ai.call<Row[]>('worktop.list', { worktopId: id })[0]);
    const sharp = must(list().outline[0]);
    const k = box(sharp);
    const corner = must(sharp.find((p) => p.x === k.x1 && p.y === k.y0));

    c.ai.call('worktop.setCorners', { worktopId: id, corners: [{ at: corner, radius: 150 }] });
    let w = list();
    expect(w.corners).toHaveLength(1);
    expect(must(w.outline[0]).length).toBeGreaterThan(sharp.length + 5);
    expect(box(must(w.outline[0]))).toEqual(k);
    expect(must(w.outline[0])).not.toContainEqual(corner);

    // Obrys z výkresu: oblouk R 100 v protějším rohu (x0, y1) – ostatní rohy ostré.
    const t = Math.tan(Math.PI / 8);
    const contour = {
      points: [
        { x: k.x0, y: k.y0 },
        { x: k.x1, y: k.y0 },
        { x: k.x1, y: k.y1 },
        { x: k.x0 + 100, y: k.y1 },
        { x: k.x0, y: k.y1 - 100 },
      ],
      bulges: [0, 0, 0, t, 0],
    };
    c.ai.call('worktop.setCorners', { worktopId: id, contour });
    w = list();
    expect(w.corners?.map((x) => x.radius)).toEqual([100]);
    expect(must(w.outline[0])).toContainEqual(corner);

    // $sheet bez frame.origin dá obrys s počátkem v [0; 0] – příkaz ho srovná na desku (kontrola rozdílu).
    const atZero = { ...contour, points: contour.points.map((q) => ({ x: q.x - k.x0, y: q.y - k.y0 })) };
    c.ai.call('worktop.setCorners', { worktopId: id, contour: atZero });
    expect(list().corners).toEqual(w.corners);
    expect(() =>
      c.ai.call('worktop.setCorners', { worktopId: id, contour, corners: [{ at: corner, radius: 50 }] }),
    ).toThrow(/corners, nebo contour/);

    const pos = c.ai.call<{ id: string; position: { x: number; y: number } }[]>('cabinet.list', {});
    for (const k of pos.filter((x) => cabs.includes(x.id)))
      c.ai.call('cabinet.update', { cabinetId: k.id, position: { x: k.position.x, y: k.position.y + 500 } });
    w = list();
    expect(box(must(w.outline[0])).y1).toBeCloseTo(k.y1 + 500, 6);
    expect(must(w.outline[0]).length).toBeGreaterThan(sharp.length + 5);

    c.ai.call('worktop.setCorners', { worktopId: id, corners: null });
    expect(list().corners).toBeUndefined();
  });
});
