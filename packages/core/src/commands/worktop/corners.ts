// Zaoblené rohy pracovní desky (fronta-nalezu-2 PM5-10, standard Archicad / Revit: poloměr v rohu obrysu).
// Roh se zadá bodem u vrcholu obrysu a poloměrem, nebo obrysem z výkresu (odkaz $sheet z PDF) – jeho oblouky
// dají rohy samy. Uloží se v soustavě první skříňky, takže jdou se skříňkami.
import { toLocal, type CabinetFrame } from '../../cabinet/frame.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { cornersFromContour, type PlanCorner } from '../../worktop/corners.ts';
import { worktopGeometry } from '../../worktop/geometry.ts';
import { CORNER_RADIUS_MAX, type Worktop, type WorktopCorner } from '../../worktop/types.ts';
import { CONTOUR, type ContourIn } from '../profile/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, putWorktop, worktopOf } from './shared.ts';

interface Params {
  worktopId: Id;
  corners?: { at: Vec2; radius: number }[] | null;
  contour?: ContourIn;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Vrchol ostrého obrysu nejblíž rohu; dál než max(20 mm, půl poloměru) = chyba s vysvětlením. */
function snapped(vertices: readonly Vec2[], c: PlanCorner, i: number): Vec2 {
  const best = vertices.reduce<Vec2 | null>((b, v) => (!b || dist(v, c.at) < dist(b, c.at) ? v : b), null);
  const tol = Math.max(20, c.radius / 2);
  if (!best || dist(best, c.at) > tol)
    fail(
      'invalid-params',
      `corners[${i}]: bod [${Math.round(c.at.x)}, ${Math.round(c.at.y)}] neleží u rohu obrysu desky ` +
        `(nejbližší roh ${best ? Math.round(dist(best, c.at)) : '–'} mm, povoleno ${Math.round(tol)} mm); ` +
        'zadej ostrý vrchol obrysu (průsečík rovných hran; worktop.list › outline po corners: null)',
    );
  return best;
}

const minOf = (pts: readonly Vec2[]) => ({
  x: Math.min(...pts.map((p) => p.x)),
  y: Math.min(...pts.map((p) => p.y)),
});
const near = (vertices: readonly Vec2[], c: PlanCorner) =>
  vertices.some((v) => dist(v, c.at) <= Math.max(20, c.radius / 2));

/** Rohy z obrysu výkresu; neleží-li u desky (obrys z $sheet bez frame.origin), posunou se na ni. */
function contourCorners(contour: ContourIn, vertices: readonly Vec2[]): PlanCorner[] {
  const input = cornersFromContour(contour);
  if (!input.length) fail('invalid-params', 'contour: obrys nemá žádný oblouk (bulges)');
  if (input.every((c) => near(vertices, c))) return input;
  const [a, b] = [minOf(vertices), minOf(contour.points)];
  return input.map((c) => ({ ...c, at: { x: c.at.x + a.x - b.x, y: c.at.y + a.y - b.y } }));
}

function cornersOf(w: Worktop, input: PlanCorner[], vertices: readonly Vec2[], axis: CabinetFrame) {
  const out = new Map<string, WorktopCorner>();
  for (const c of w.corners ?? []) out.set(`${r1(c.x)},${r1(c.y)}`, c);
  input.forEach((c, i) => {
    if (!(c.radius >= 0 && c.radius <= CORNER_RADIUS_MAX))
      fail('invalid-params', `corners[${i}].radius: poloměr 0 až ${CORNER_RADIUS_MAX} mm, je ${c.radius}`);
    const q = toLocal(axis, snapped(vertices, c, i));
    const key = `${r1(q.x)},${r1(q.y)}`;
    if (c.radius > 0) out.set(key, { x: r1(q.x), y: r1(q.y), radius: r1(c.radius) });
    else out.delete(key);
  });
  return [...out.values()];
}

export const worktopSetCorners = defineCommand<Params>({
  name: 'worktop.setCorners',
  label: 'Zaoblit rohy desky',
  description:
    'Nábytek: zaoblené rohy pracovní desky. corners = [{at: bod u rohu obrysu (mm půdorysu), radius (mm, ' +
    '0 = ostrý)}], doplní / změní rohy; null = všechny ostré. contour = obrys desky z výkresu (např. ' +
    '{"$sheet": …} z PDF): oblouky v něm dají rohy (vrchol = průsečík tečen, poloměr oblouku) a nahradí ' +
    'dosavadní; obrys mimo desku (frame bez origin) se posune na ni podle levého dolního rohu. Buď ' +
    'corners, nebo contour. Roh musí ležet u ostrého vrcholu obrysu desky; jde se skříňkami.',
  group: GROUP,
  examples: [{ worktopId: 'WORKTOP_1', corners: [{ at: { x: 2400, y: 0 }, radius: 100 }] }],
  params: S.object(
    {
      worktopId: S.id,
      corners: {
        oneOf: [
          {
            type: 'array',
            items: S.object({ at: S.point, radius: S.number('poloměr rohu (mm), 0 = ostrý') }, [
              'at',
              'radius',
            ]),
          },
          { type: 'null' },
        ],
        description: 'rohy (bod u vrcholu obrysu + poloměr); null = všechny ostré',
      },
      contour: CONTOUR,
    },
    ['worktopId'],
  ),
  run(model, p) {
    const w = worktopOf(model, p.worktopId);
    if ((p.corners === undefined) === !p.contour)
      fail('invalid-params', 'zadej buď corners, nebo contour (ne obojí)');
    const { corners: _old, ...plain } = w;
    if (p.corners === null) return { model: putWorktop(model, plain) };
    const g =
      worktopGeometry(model, plain) ?? fail('invalid-params', 'deska nemá skříňky, obrys nelze zaoblit');
    const vertices = g.outline.flatMap((o) => o.outer);
    const input = p.contour ? contourCorners(p.contour, vertices) : (p.corners ?? []);
    const corners = cornersOf(p.contour ? plain : w, input, vertices, g.axis);
    return { model: putWorktop(model, corners.length ? { ...plain, corners } : plain) };
  },
});
