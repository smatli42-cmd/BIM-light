// Zařízení v podhledu, která pohled ukáže: hlavní model, viditelná vrstva Podhledy, neskrytý kus, funkce grafiky. Vrstva
// Elektro na ně vliv nemá, ta řídí jen značku na výkrese elektro.
import { CEILING_SUBJECT } from '../ceiling/facts.ts';
import type { ElectroElement } from '../electro/types.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { fixturePlace, fixtures, type Fixture, type FixturePlace } from './place.ts';

export function fixtureFacts(el: ElectroElement): ElementFacts {
  return {
    ...{ id: el.id, category: 'ceiling', discipline: 'architecture', status: el.status },
    ...{ variant: variantKey(el.variant), typeId: el.typeId, materialIds: [], layer: CEILING_SUBJECT },
    ...(el.graphicOverride && { graphicOverride: el.graphicOverride }),
  };
}

export interface ShownFixture {
  readonly x: Fixture;
  readonly place: FixturePlace;
  readonly g: ElementGraphics;
}

export function shownFixtures(m: Model, view: GraphicView): ShownFixture[] {
  const all = fixtures(m);
  if (!all.length || !subjectState(m.display, view, CEILING_SUBJECT).visible) return [];
  return all.flatMap((x) => {
    if (x.el.variant.kind !== 'main' || !viewShows(m, view, x.el.id)) return [];
    const g = resolveGraphics(m.display, view, fixtureFacts(x.el));
    return g.effect.visible ? [{ x, place: fixturePlace(m, x), g }] : [];
  });
}
