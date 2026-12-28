// 3D tělesa zařízení v podhledu (podhledy P7): bodovka, svítidla, výústka, dvířka a hlásič ze společných těles
// (ceiling-fixture/bodies.ts). Materiál projektu nemají, barvu dává jejich část.
import { fixtureParts, type FixturePart } from '../ceiling-fixture/bodies.ts';
import { shownFixtures } from '../ceiling-fixture/shown.ts';
import type { Id } from '../ids/global-id.ts';
import type { Model } from '../model/types.ts';
import type { GraphicView } from '../view/types.ts';
import type { Solid } from './solids.ts';
import { lookOf, withLook, type SurfaceLook } from './surface.ts';

/** Barvy částí; svítící sklo má stejný tón jako LED pásek podhledu. */
const COLOR: Readonly<Record<FixturePart['role'], string>> = {
  body: '#f1f1ee',
  light: '#ffe9bd',
  housing: '#b9bdc1',
  cord: '#4a4d52',
};

export interface ShownFixtureBody {
  readonly id: Id;
  readonly storeyId: Id;
  readonly parts: readonly FixturePart[];
  readonly look: SurfaceLook;
}

export const shownFixtureBodies = (m: Model, view: GraphicView): ShownFixtureBody[] =>
  shownFixtures(m, view).map(({ x, place, g }) => ({
    ...{ id: x.el.id, storeyId: x.el.storeyId },
    ...{ parts: fixtureParts(x, place), look: lookOf(g.effect) },
  }));

export const fixtureSolids3d = (x: ShownFixtureBody): Solid[] =>
  withLook(
    x.parts.map(({ role, outline, z0, z1 }): Solid => ({
      ...{ elementId: x.id, materialId: null, color: COLOR[role], opacity: 1 },
      slabs: [{ z0, z1, shape: [[outline.map((p): [number, number] => [p.x, p.y])]] }],
    })),
    x.look,
  );
