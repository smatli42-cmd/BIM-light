// Skryté čáry kusu ležící na sobě se kreslí jen jednou a pod plnou hranou vůbec (připomínka 2026-12-27).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pieceSections } from '../piece-drawing/names.ts';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';
import { hiddenOnce } from './hidden-once.ts';

const P = 'připomínka 2026-12-27, skryté čáry na sobě';
type Seg = [Vec2, Vec2];

const segs = (ps: readonly Primitive[], role: RegExp): Seg[] =>
  ps.flatMap((p) =>
    p.kind === 'line' && role.test(p.source.role)
      ? p.points.flatMap((a, i): Seg[] => {
          const b = p.points[i + 1] ?? (p.closed ? p.points[0] : undefined);
          return b ? [[a, b]] : [];
        })
      : [],
  );
/** Délka, na které úsečky leží na sobě (0 = nikde). */
function overlap([a, b]: Seg, o: Seg): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [dx, dy] = [(b.x - a.x) / len, (b.y - a.y) / len];
  const [p, q] = o.map((v) => [
    (v.x - a.x) * dx + (v.y - a.y) * dy,
    Math.abs((v.y - a.y) * dx - (v.x - a.x) * dy),
  ]) as [[number, number], [number, number]];
  if (p[1] > 0.1 || q[1] > 0.1) return 0;
  return Math.max(0, Math.min(len, Math.max(p[0], q[0])) - Math.max(0, Math.min(p[0], q[0])));
}
const HIDDEN = /^skrytý /;
const EDGE = /^pohledová hrana$/;
const doubled = (list: readonly Seg[], under: readonly Seg[] = []) =>
  list.reduce(
    (n, s, i) => n + [...list.slice(i + 1), ...under].reduce((k, o) => k + (overlap(s, o) > 1 ? 1 : 0), 0),
    0,
  );

const line = (
  points: Vec2[],
  role: string,
  lineType = 'dashed',
  closed = false,
  elementId = 'K1',
): Primitive => ({
  ...{ kind: 'line', points, closed },
  stroke: { pen: 2, color: '#000000', lineType: lineType as never },
  source: { elementId: elementId as Id, role },
});
const none = { items: {} } as unknown as Model;
const once = (...ps: Primitive[]) => hiddenOnce(none, ps, 20);

describe(P, () => {
  it(`${P}: recepce zezadu – žádný úsek dvakrát ani pod plnou hranou; čelo skříňky beze ztráty dílců`, () => {
    const f = fixture();
    const [counter] = f.run('cabinet.createFromTemplate', {
      ...{ template: 'counter', storeyId: f.storeyId, point: vec(2200, 1500) },
    });
    const [bins] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(300, 300), width: 1200, height: 720, depth: 560, plinth: 100 },
      doors: 2,
    });
    for (const targetId of [counter, bins]) {
      const [d] = f.run('pieceDrawing.create', { targetId, sides: ['front', 'back', 'left', 'top'] });
      for (const s of pieceSections(f.model, d!)) {
        const ps = drawSection(f.model, s.id).primitives;
        expect([s.name, doubled(segs(ps, HIDDEN), segs(ps, EDGE))]).toEqual([s.name, 0]);
        if (s.piece.side === 'back' && targetId === counter) {
          const at = segs(ps, HIDDEN).filter(
            ([a, b]) => Math.abs(a.y - 725) < 0.5 && Math.abs(b.y - 725) < 0.5,
          );
          expect(at.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it(`${P}: částečný překryv vodorovně, svisle i šikmo doplní jen chybějící kus`, () => {
    for (const d of [vec(1, 0), vec(0, 1), vec(0.6, 0.8)]) {
      const at = (t: number) => vec(d.x * t, d.y * t);
      const out = once(
        line([at(0), at(100)], 'skrytý dílec a'),
        line([at(150), at(60)], 'skrytý dílec b'),
        line([at(20), at(40)], 'skrytý dílec c'),
      );
      expect(out).toHaveLength(2);
      expect(segs(out, HIDDEN).map(([a, b]) => Math.round(Math.hypot(b.x - a.x, b.y - a.y)))).toEqual([
        100, 50,
      ]);
    }
  });

  it(`${P}: společná strana dvou obrysů zmizí jednou, zbytek druhého zůstane v jedné čáře`, () => {
    const big = line([vec(0, 0), vec(200, 0), vec(200, 90), vec(0, 90)], 'skrytý dílec a', 'dashed', true);
    const small = line(
      [vec(200, 0), vec(260, 0), vec(260, 90), vec(200, 90)],
      'skrytý dílec b',
      'dashed',
      true,
    );
    const out = once(small, big);
    expect(out[1]).toBe(big);
    expect(out[0]).toMatchObject({
      closed: false,
      points: [vec(200, 0), vec(260, 0), vec(260, 90), vec(200, 90)],
    });
  });

  it(`${P}: pod plnou hranou se čárkovaná nekreslí, pod čárkovanou hranou, značkou a u jiného kusu ano`, () => {
    const h = line([vec(0, 0), vec(100, 0)], 'skrytý dílec a');
    const e = (type: string, id?: string) =>
      line([vec(0, 0), vec(60, 0)], 'pohledová hrana', type, false, id);
    expect(segs(once(e('solid'), h), HIDDEN)).toEqual([[vec(60, 0), vec(100, 0)]]);
    for (const other of [
      e('dashed'),
      e('solid', 'K2'),
      line([vec(0, 0), vec(60, 0)], 'otevírání d1', 'solid'),
    ])
      expect(once(other, h)).toEqual([other, h]);
    const next = line([vec(0, 0), vec(100, 0)], 'skrytý dílec a', 'dashed', false, 'K2');
    expect(once(h, next)).toEqual([h, next]);
  });

  it(`${P}: spára čel 3 mm zůstane dvěma čarami a na společném úseku čárkují stejně`, () => {
    const out = once(
      line([vec(0, 0), vec(400, 0)], 'skrytý dílec a'),
      line([vec(450, 3), vec(100, 3)], 'skrytý dílec b'),
    );
    const at = (y: number) =>
      out.flatMap((p) => (p.kind === 'line' && p.points[0]?.y === y ? [p.points] : []));
    expect(at(0)).toEqual(
      expect.arrayContaining([
        [vec(0, 0), vec(100, 0)],
        [vec(100, 0), vec(400, 0)],
      ]),
    );
    expect(at(3)).toEqual(
      expect.arrayContaining([
        [vec(100, 3), vec(400, 3)],
        [vec(450, 3), vec(400, 3)],
      ]),
    );
    expect(out).toHaveLength(4);
    // Deska 18 mm je v tomhle měřítku dost daleko, její obrys zůstane v jedné čáře.
    const board = line([vec(0, 0), vec(400, 0), vec(400, 18), vec(0, 18)], 'skrytý dílec a', 'dashed', true);
    expect(once(board)).toEqual([board]);
  });
});
