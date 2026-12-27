// Ukázka atyp-grafika (navrh-atyp-nabytek-2 kap. 5, akceptační list A6): odpad, logo a nápis na recepci.
import { expect, it } from 'vitest';
import { graphicProblem, graphicsOf } from '../cabinet/graphic.ts';
import { cabinetFittings } from '../cabinet/handles.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { pieceSections } from '../piece-drawing/names.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample, findSample } from './index.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';

it(`${A6}: ukázka má řádky výpisu z akceptačního listu a žádnou chybu`, () => {
  const m = buildSample(findSample('atyp-grafika')!, sequentialIds());
  const names = Object.values(m.cabinets).flatMap((c) =>
    cabinetFittings(c, m)
      .map((r) => r.name)
      .filter((n) => n.startsWith('Grafika')),
  );
  expect(names).toContain('Grafika: čelo pultu, potisk, 600 × 200, logo.svg');
  expect(names.filter((n) => n.includes('gravura 0,5 mm'))).toHaveLength(3);
  expect(names.find((n) => n.includes('RECEPCE'))).toContain('frézování 3 mm');
  for (const c of Object.values(m.cabinets))
    for (const { b, f } of graphicsOf(c)) expect(graphicProblem(m, b, f.side, f.graphic)).toBeNull();
  expect(checkIntegrity(m)).toEqual([]);
});

type Seg = readonly [Vec2, Vec2];
/** Délka, na které dvě vodorovné nebo svislé úsečky leží na sobě. */
function overlap([a, b]: Seg, [c, d]: Seg): number {
  const along = (k: 'x' | 'y', n: 'x' | 'y') =>
    [b, c, d].every((p) => Math.abs(p[n] - a[n]) < 0.1)
      ? Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])) -
        Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k]))
      : 0;
  return Math.max(0, along('x', 'y'), along('y', 'x'));
}

it(`${A6} + připomínka 2026-12-27: recepce zezadu – zásuvky, sokl a pracovní deska čárkovaně, logo a nápis plně`, () => {
  const m = buildSample(findSample('atyp-grafika')!, sequentialIds());
  const boards = Object.values(m.cabinets).find((c) => c.mark === 'P1')!.boards;
  const view = Object.values(m.pieceDrawings)
    .flatMap((d) => pieceSections(m, d.id))
    .find((s) => s.name === 'P1 Recepce – zezadu')!;
  const lines = drawSection(m, view.id).primitives.flatMap((p) => (p.kind === 'line' ? [p] : []));
  for (const name of ['čelo zásuvky 1', 'čelo zásuvky 2', 'čelo zásuvky 3', 'sokl', 'pracovní deska']) {
    const id = boards.find((b) => b.name === name)!.id;
    const own = lines.filter((p) => p.source.role === `skrytý dílec ${id}`);
    expect([name, own.length > 0, own.some((p) => p.stroke.lineType === 'solid')]).toEqual([
      name,
      true,
      false,
    ]);
  }
  // Čárkované čáry ležící na sobě by vypadaly jako plné.
  const hidden = lines
    .filter((p) => p.source.role.startsWith('skrytý dílec'))
    .flatMap((p) =>
      p.points.flatMap((a, i): Seg[] => {
        const b = p.points[i + 1] ?? (p.closed ? p.points[0] : undefined);
        return b ? [[a, b]] : [];
      }),
    );
  expect(hidden.filter((s, i) => hidden.slice(i + 1).some((o) => overlap(s, o) > 1))).toEqual([]);
  const graphic = lines.filter((p) => p.source.role === 'hrana tvaru');
  expect(new Set(graphic.map((p) => p.stroke.lineType))).toEqual(new Set(['solid']));
  const top = Math.max(...graphic.flatMap((p) => p.points.map((q) => q.y)));
  const size = (test: (y: number) => boolean) => {
    const at = graphic.flatMap((p) => p.points).filter((q) => test(q.y));
    const [xs, ys] = [at.map((q) => q.x), at.map((q) => q.y)];
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map(Math.round);
  };
  // Logo 600 × 200, pod ním nápis s písmeny vysokými 80.
  expect(size((y) => y > top - 201)).toEqual([600, 200]);
  expect(size((y) => y < top - 201)[1]).toBeGreaterThanOrEqual(80);
  expect(size((y) => y < top - 201)[1]).toBeLessThan(85);
});
