// Rozhodnutí uživatele 2026-12-11 (STAV-okna-dvere 42): v pohledu zevnitř i zvenku vycházejí obě čáry
// značky z rohů, kde je závěs podle půdorysu; vrchol je u kliky.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { fillElevation } from './section-proj.ts';

const K = 'STAV-okna-dvere 42 (rozhodnutí uživatele 2026-12-11)';

describe(`${K}: strana závěsu v pohledu odpovídá půdorysu`, () => {
  for (const hinge of ['left', 'right'] as const)
    it(`${K}: otvíravé křídlo (${hinge}) – zevnitř i zvenku čáry z rohů u závěsu, vrchol u kliky`, () => {
      const f = fixture();
      const w = f.line(vec(0, 0), vec(6000, 0));
      const [o, t] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000, openSide: 'ref' });
      f.run('windowType.setPanel', { typeId: t as string, path: [], op: 'turn', hinge });
      const id = o as string;
      const plan = drawView(f.model, f.viewId).primitives.find(
        (p) => p.source.elementId === id && p.kind === 'line' && p.source.role === 'otevírání',
      );
      expect(plan?.kind).toBe('line');
      const hingeX = plan!.kind === 'line' ? plan!.points[0]!.x : NaN;
      let views = 0;
      for (const y of [-3000, 3000])
        for (const direction of ['left', 'right'] as const) {
          const fr = sectionFrame({ points: [vec(-1000, y), vec(7000, y)], direction, depth: null });
          const e = fillElevation(f.model, f.model.openings[id]!, fr, {
            opening: true,
            hardware: false,
            rosette: true,
            lock: false,
            sills: false,
          });
          if (!e) continue;
          views++;
          const marks = e.marks.filter((m) => m.role === 'otvírání');
          expect(marks).toHaveLength(1);
          const wx = marks[0]!.points.map((p) => fr.origin.x + fr.right.x * p.x);
          const dist = wx.map((x) => Math.abs(x - hingeX));
          // Konce (rohy) u závěsu, vrchol na protější straně.
          expect(dist[0]!).toBeLessThan(dist[1]!);
          expect(dist[2]!).toBeLessThan(dist[1]!);
        }
      expect(views).toBe(2);
    });
});
