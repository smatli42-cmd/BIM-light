// Značka řezu v půdorysu a v čele editoru skříně (připomínka uživatele 2026-12-27: „není vidět, kam směřuje pohled“).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { editorCutMark } from './editor-cut-mark.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

const P = 'připomínka uživatele 2026-12-27 / řez editoru 2';

describe(P, () => {
  it.each([
    ['front', 0],
    ['plan', 0],
    ['plan', 90],
    ['plan', 30],
  ] as const)(
    `${P}: značka v pohledu %s (skříň natočená o %i°) má na obou koncích šipku doleva`,
    (view, angle) => {
      const f = fixture();
      const [id] = f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: vec(300, 200), angle, width: 1000, height: 2000, depth: 600 },
      });
      const c = f.model.cabinets[id as string] as Cabinet;
      const map = viewMap(f.model, c, view);
      const mark = editorCutMark(f.model, c, view, { before: 100, after: 100, scale: 20, at: 400 });
      const tips = mark.flatMap((p) => (p.kind === 'fill' ? [map.from(p.polygon[0]!)] : []));
      expect(tips).toHaveLength(2);
      for (const t of tips) expect(t.x).toBeLessThan(400 - 40);
      const high = view === 'plan' ? 600 : 2000;
      expect(tips.map((t) => Math.round(t.y))).toEqual([-100, high + 100]);
      // Čára přes skříň jen v půdorysu; v čele by rušila kresbu (stejně jako ve výkresu kusu).
      const across = mark.some((p) => {
        const ys = p.kind === 'line' ? p.points.map((q) => map.from(q).y) : [0];
        return Math.max(...ys) - Math.min(...ys) > high;
      });
      expect(across).toBe(view === 'plan');
    },
  );
});
