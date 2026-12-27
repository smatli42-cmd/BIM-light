// Pohledy kusu, které kreslí jádro (pult s lamelami, stůl): kóty čela, malé pohledy bez kót a podlaha přímo pod kusem
// (průchod výkresem kusu 27. 12. 2026).
import type { Cabinet, Id } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { must } from '../../testing/tiny-dom.ts';
import { frontChain } from './core-chain.ts';
import { drawingOf } from './editor-drawing.ts';
import { floorAt, thumbDrawing, thumbLook } from './thumb-look.ts';
import { drawnByCore } from './view-shapes.ts';

const T = 'výkres kusu 27. 12. 2026';

function rig(name: string, params: object) {
  const s = new Session();
  const run = (n: string, p: object) => {
    const r = s.run(n, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created[0] as Id;
  };
  const storeyId = Object.keys(s.model.storeys)[0];
  const id = run(name, { storeyId, point: { x: 0, y: 0 }, ...params });
  return { s, id, run, c: () => s.model.cabinets[id] as Cabinet };
}

const counter = () => {
  const r = rig('cabinet.createFromTemplate', { template: 'counter' });
  const board = must(r.c().boards.find((b) => b.name === 'čelní deska')).id;
  r.run('cabinet.addSlats', { cabinetId: r.id, host: { kind: 'board', id: board, face: 'back' } });
  return r;
};
const table = () =>
  rig('cabinet.createTable', { shape: 'rect', base: 'legs', width: 1400, depth: 800, height: 750 });
const lengths = (r: ReturnType<typeof rig>) =>
  frontChain(r.s.model, r.c()).map(([a, b]) => Math.round(b.x - a.x));

it(`${T} / 2: pult s lamelami kreslí jádro a pod čelem zůstanou šířky přihrádek 450 a 1296`, () => {
  const r = counter();
  expect(drawnByCore(r.c(), 'front')).toBe(true);
  expect(lengths(r)).toEqual([450, 1296]);
});

it(`${T} / 3: čelo stolu má v editoru přesah desky, nohy a rozteč, dohromady celou šířku`, () => {
  const w = lengths(table());
  expect(w).toHaveLength(5);
  expect(w.reduce((a, b) => a + b, 0)).toBe(1400);
});

it.each(['front', 'section'] as const)(
  `${T} / 4 a 5: malý pohled %s je bez kót, kus stojí na podlaze`,
  (kind) => {
    for (const r of [counter(), table()]) {
      const d = must(drawingOf(r.s.model, r.id, kind));
      const small = thumbDrawing(d);
      expect(small.primitives.length).toBeGreaterThan(0);
      expect(small.primitives.some((p) => p.source.dimensionId)).toBe(false);
      const look = thumbLook(r.s, r.id, kind);
      const v = look.viewport();
      v.resize(150, 110);
      look.fit(v);
      const ys = small.primitives.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
      const floor = must(floorAt(r.s.model, r.id, kind));
      expect(Math.min(...ys)).toBeCloseTo(floor, 0);
      // Kus vyplní rámeček aspoň v jednom směru (kóty ho dřív zmenšily).
      const xs = small.primitives.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []));
      const share = (vs: number[], px: number) => ((Math.max(...vs) - Math.min(...vs)) * v.s) / px;
      expect(Math.max(share(xs, 150), share(ys, 110))).toBeGreaterThan(0.8);
    }
  },
);
