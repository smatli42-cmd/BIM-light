// Zkušební dům testů „Skrýt čáru“: místnost 4000 × 3000 mm uvnitř, zdi 300 mm, příčka 125 mm od x = 1875 do 2000.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

export interface LineScene {
  readonly f: Fixture;
  /** Stěny místnosti: horní, pravá, spodní, levá. */
  readonly walls: readonly [Id, Id, Id, Id];
  readonly partition: Id;
}

const p = (x: number, y: number): Vec2 => ({ x, y });

export function lineScene(): LineScene {
  const f = fixture();
  const made = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: p(0, 0),
    b: p(4000, 3000),
  });
  const walls = made.filter((id) => f.model.elements[id]) as unknown as LineScene['walls'];
  const partition = f.line(p(2000, 0), p(2000, 3000), { typeId: f.type('Příčka 125'), autoConnect: true });
  return { f, walls, partition };
}

/** Řez napříč místností: x po výkrese = x v půdorysu + 1000, pohled k horní stěně. */
export const crossSection = (f: Fixture): Id =>
  f.run('section.create', { start: p(-1000, 1500), end: p(6000, 1500) })[0] as Id;

/** Úsečky čar kresby, které leží na dané vodorovné (`y`) nebo svislé (`x`) přímce: rozsahy seřazené a sloučené. */
export function drawnOn(d: Drawing, axis: 'x' | 'y', at: number): [number, number][] {
  const along = axis === 'x' ? 'y' : 'x';
  const spans = d.primitives
    .filter((q) => q.kind === 'line')
    .flatMap((q) => {
      const pts = q.closed && q.points[0] ? [...q.points, q.points[0]] : q.points;
      return pts.slice(1).flatMap((b, i): [number, number][] => {
        const a = pts[i] as Vec2;
        if (Math.abs(a[axis] - at) > 0.2 || Math.abs(b[axis] - at) > 0.2) return [];
        const round = (n: number) => Math.round(n * 10) / 10;
        const from = round(Math.min(a[along], b[along]));
        const to = round(Math.max(a[along], b[along]));
        return to - from > 0.2 ? [[from, to]] : [];
      });
    });
  const out: [number, number][] = [];
  for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && a <= last[1] + 0.2) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export const notLines = (d: Drawing): readonly Primitive[] => d.primitives.filter((q) => q.kind !== 'line');
