// Fronta nálezů 2, PK-11 (připomínka uživatele 2026-12-26, bod 9): kus za lamelami se nekreslí plnou čarou přes ně a
// deska za lamelami téhož kusu nepřekryje lamely ani nohy.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { slattedCounter } from '../samples/scenes-vykres-kusu.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawnSolids } from './drawn-solids.ts';
import { solidsProjection } from './custom-part-section.ts';
import { onSheet } from './section-place.ts';

const T = 'fronta-nalezu-2 PK-11';

type Line = Extract<Primitive, { kind: 'line' }>;
interface Rect {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Leží kus plné čáry uvnitř obdélníku (ne na jeho okraji)? */
function crosses(l: Line, r: Rect): boolean {
  const pts = l.closed ? [...l.points, l.points[0]] : l.points;
  return pts.slice(1).some((b, i) => {
    const a = pts[i];
    if (!a || !b) return false;
    return Array.from({ length: 41 }, (_, k) => k / 40).some((t) => {
      const [u, z] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
      return u > r.u0 + 1 && u < r.u1 - 1 && z > r.z0 + 1 && z < r.z1 - 1;
    });
  });
}

/** Pult s lamelami, za ním skříň stejně vysoká; pohled zepředu jako u výkresu domu. */
function room(angle = 0, curved = false) {
  const f = fixture();
  const id = slattedCounter(f as never, vec(1000, 1000), angle);
  // Obklad vedený obloukem před čelem, s filcem pod lamelami.
  if (curved) {
    f.run('cabinet.deleteSlats', { cabinetId: id, id: 'l1' });
    const path = [
      { x: 60, y: 60, z: 0 },
      { x: 1700, y: 60, z: 0 },
    ];
    f.run('cabinet.addSlats', {
      ...{ cabinetId: id, host: { kind: 'path', path, arcs: [0.4] }, z: -620, height: 600 },
      ...{ template: 'lamela-27x13', layout: { kind: 'pitch', value: 60, justify: 'center' } },
      backing: { kind: 'felt', thickness: 9 },
    });
  }
  const [behind = ''] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(1333, 1900), width: 700, height: 640, depth: 400 },
  });
  const [sid = ''] = f.run('section.create', {
    ...{ kind: 'elevation', points: [vec(-1500, -1500), vec(4500, -1500)], direction: 'left', depth: 8000 },
  });
  const s = f.model.sections[sid] as Section;
  const frame = effectiveFrame(f.model.sectionPresets, s);
  const c = f.model.cabinets[id];
  if (!c) throw new Error('pult chybí');
  const slats = drawnSolids(f.model, c, frame)
    .filter((x) => /^slat:l1:\d+$/.test(x.boardId))
    .map((x) => onSheet(frame, x));
  const lines = (owner: string) =>
    drawSection(f.model, sid).primitives.filter(
      (p): p is Line => p.kind === 'line' && p.source.elementId === owner && p.stroke.lineType === 'solid',
    );
  const solids = drawnSolids(f.model, c, frame).filter((x) => x.boardId.startsWith('slat:'));
  return { id, behind, slats, lines, solids, frame };
}

describe(T, () => {
  it.each([0, 20, -20, 30])(`${T}: skříň za pultem natočeným o %i° nemá plnou čáru přes lamely`, (angle) => {
    const x = room(angle);
    expect(x.slats.length).toBeGreaterThan(10);
    const over = x.lines(x.behind).filter((l) => x.slats.some((r) => crosses(l, r)));
    expect(over).toEqual([]);
  });

  it(`${T}: deska za lamelami téhož pultu lamely nepřekreslí a každá lamela má oba boky`, () => {
    const x = room();
    const own = x.lines(x.id);
    expect(own.filter((l) => x.slats.some((r) => crosses(l, r)))).toEqual([]);
    const mid = (r: Rect) => (r.z0 + r.z1) / 2;
    const at = (u: number, z: number) =>
      own.some((l) => {
        const pts = l.closed ? [...l.points, l.points[0]] : l.points;
        return pts.slice(1).some((b, i) => {
          const a = pts[i];
          return (
            !!a && !!b && Math.abs(a.x - u) < 0.6 && Math.abs(b.x - u) < 0.6 && (a.y - z) * (b.y - z) < 0
          );
        });
      });
    expect(x.slats.filter((r) => !at(r.u0, mid(r)) || !at(r.u1, mid(r)))).toEqual([]);
  });

  it.each([0, 30, -30, 60, -60, 90, -90])(
    `${T}: přes lamely na oblouku nevede vodorovná hrana dílce za nimi (pult natočený o %i°)`,
    (angle) => {
      const x = room(angle, true);
      const flat = (l: Line) => {
        const pts = l.closed ? [...l.points, l.points[0]] : l.points;
        return pts.slice(1).flatMap((b, i): Line[] => {
          const a = pts[i];
          return a && b && Math.abs(a.y - b.y) < 0.5 ? [{ ...l, closed: false, points: [a, b] }] : [];
        });
      };
      const all = x.lines(x.id).flatMap(flat);
      expect(all.filter((l) => x.slats.some((r) => crosses(l, r))).map((l) => l.points)).toEqual([]);
    },
  );

  it(`${T}: hloubka obkladu na oblouku je v každém místě hloubka té lamely, která tam je`, () => {
    const x = room(0, true);
    const near = (r: { near: number }) => r.near;
    const [all] = solidsProjection(x.id, x.solids, x.frame, null);
    const depths = x.slats.map((r) => ({
      own: near(r),
      drawn: all?.at?.({ x: (r.u0 + r.u1) / 2, y: (r.z0 + r.z1) / 2 }) ?? 0,
    }));
    // Lamely na oblouku stojí v různé hloubce; dřív platila pro celý obklad rovina první z nich.
    expect(Math.max(...depths.map((d) => d.own)) - Math.min(...depths.map((d) => d.own))).toBeGreaterThan(
      100,
    );
    expect(depths.filter((d) => Math.abs(d.own - d.drawn) > 30)).toEqual([]);
  });
});
