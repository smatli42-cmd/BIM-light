// Zařízení v pohledu na strop (skutečný obrys se značkou) a v půdorysu (obrys čárkovaně, jako hrany podhledu nad rovinou
// řezu). Svítidlo, které půdorys už ukazuje elektro značkou, se podruhé nekreslí. Z téhož obrysu bere klik myší.
import type { Primitive } from '../drawing/primitives.ts';
import type { FixtureBody } from '../electro/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { insidePolys } from '../ceiling/segments.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { planePolygon } from '../covering/polygon.ts';
import { ring, type Fixture } from './place.ts';
import { shownFixtures, type ShownFixture } from './shown.ts';
import { fixtureSign } from './sign.ts';

/** Role kresby zařízení; podle ní ho pozná legenda. */
export const FIXTURE_ROLE = 'zařízení v podhledu';

const onStorey = (m: Model, view: View): ShownFixture[] =>
  shownFixtures(m, view).filter(({ x }) => x.el.storeyId === view.storeyId);

/** Malé kulaté zařízení se kreslí aspoň v čitelné velikosti na papíře (volba položky kresby). */
function readable(b: FixtureBody, least: number): FixtureBody {
  if (!b.round || b.width >= least) return b;
  return { ...b, width: least, depth: least };
}

interface Drawn extends ShownFixture {
  readonly body: FixtureBody;
}

const cache = new WeakMap<Model, WeakMap<View, readonly Drawn[]>>();

/** Nakreslená zařízení; klik se ptá na každý prvek zvlášť, proto se počítají jednou na model a pohled. */
function drawn(m: Model, view: View): readonly Drawn[] {
  const own = cache.get(m) ?? new WeakMap<View, readonly Drawn[]>();
  const list = own.get(view) ?? drawnIn(m, view);
  cache.set(m, own.set(view, list));
  return list;
}

function drawnIn(m: Model, view: View): Drawn[] {
  if (view.kind === 'ceiling')
    return onStorey(m, view).flatMap((s): Drawn[] => {
      const item = s.g.item('ceiling.fixture');
      const least = Number(item?.options['size']) * view.scale;
      return item ? [{ ...s, body: readable(s.x.body, least) }] : [];
    });
  if (view.kind === 'foundation' || view.kind === 'site') return [];
  const electro = categoryState(m.display, view, 'electrical').visible;
  return onStorey(m, view).flatMap((s): Drawn[] =>
    s.g.item('ceiling.fixtureAbove') && !(electro && s.x.type.family !== 'ceiling')
      ? [{ ...s, body: s.x.body }]
      : [],
  );
}

export const drawFixtures = (m: Model, view: View): Primitive[] =>
  drawn(m, view).flatMap(({ x, body, g }): Primitive[] => {
    const source = { elementId: x.el.id, role: FIXTURE_ROLE };
    const above = g.item('ceiling.fixtureAbove')?.stroke;
    const stroke = g.item('ceiling.fixture')?.stroke;
    if (view.kind === 'ceiling')
      return stroke ? fixtureSign(body, { at: x.at, ex: x.ex, stroke, source, scale: view.scale }) : [];
    return above
      ? [{ kind: 'line', points: ring(body, x.at, x.ex), closed: true, stroke: above, source }]
      : [];
  });

/** Nakreslený obrys zařízení v pohledu (výběr, obrys výběru); null = pohled ho nekreslí. */
export function drawnFixture(m: Model, view: View, id: Id): Vec2[] | null {
  const hit = drawn(m, view).find((d) => d.x.el.id === id);
  return hit ? ring(hit.body, hit.x.at, hit.x.ex) : null;
}

/** Zařízení pod bodem, nejbližší první. */
export function fixturesAt(m: Model, view: View, p: Vec2, tol: number): { id: Id; d: number }[] {
  return drawn(m, view)
    .filter(({ body, x }) => {
      const wide = { ...body, width: body.width + 2 * tol, depth: body.depth + 2 * tol };
      return insidePolys(p, planePolygon(ring(wide, x.at, x.ex)));
    })
    .map(({ x }) => ({ id: x.el.id, d: Math.hypot(x.at.x - p.x, x.at.y - p.y) }))
    .sort((a, b) => a.d - b.d);
}

/** Obálka zařízení (rámeček s výškou se jí vyhne). */
export const fixtureRings = (m: Model, view: View): Vec2[][] =>
  drawn(m, view).map(({ body, x }: { body: FixtureBody; x: Fixture }) => ring(body, x.at, x.ex));
