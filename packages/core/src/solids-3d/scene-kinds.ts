// Prvky, které mají ve 3D samostatná tělesa počítaná z vlastního záznamu (střecha, trám, schodiště, zábradlí,
// nábytek) – jeden popis druhu pro přírůstkovou scénu (nález 55-1): které kusy pohled ukáže, z čeho se tělesa
// skládají a které prvky výpočet hledá výčtem. Druhy jsou z registru jádra (rules/cross-rules.ts).
import { allBeams } from '../beam/queries.ts';
import type { Beam } from '../beam/types.ts';
import { cabinetFacts } from '../cabinet/draw-view.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/global-id.ts';
import { itemFacts } from '../item/draw-view.ts';
import type { Item } from '../item/types.ts';
import type { Category } from '../model/categories.ts';
import type { Model } from '../model/types.ts';
import { railingFacts } from '../railing/draw-view.ts';
import type { Railing } from '../railing/types.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import type { ElementKind } from '../rules/kind-types.ts';
import { stairFacts } from '../stair/draw-view.ts';
import type { Stair } from '../stair/types.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import type { Worktop } from '../worktop/types.ts';
import { beamSolids3d } from './beam-solids.ts';
import { beamBoxSolids3d, shownBoxBodies, type ShownBoxBody } from './beam-box-solids.ts';
import { ceilingSolids3d, shownCeilingBodies, type ShownCeilingBody } from './ceiling-solids.ts';
import { cabinetSolids3d, shownCabinets } from './cabinet-solids.ts';
import { fixtureSolids3d, shownFixtureBodies, type ShownFixtureBody } from './fixture-solids.ts';
import { footingSolids3d, shownFootings, type ShownFooting } from './footing-solids.ts';
import { itemSolids3d, shownItems } from './item-solids.ts';
import { railingSolids3d, shownRailings } from './railing-solids.ts';
import { roofSolids3d } from './roof-solids.ts';
import { isShown, surfaceOf } from './scene-shown.ts';
import type { Solid } from './solids.ts';
import { shownStairs, stairSolids3d } from './stair-solids.ts';
import { lookOf, withLook } from './surface.ts';
import { shownWorktops, worktopSolids3d } from './worktop-solids.ts';

interface Placed {
  readonly id: Id;
  readonly storeyId: Id;
}

export interface SolidKind {
  readonly kind: ElementKind;
  /** Kusy, které pohled ukáže. */
  readonly shown: (m: Model, view: GraphicView) => readonly Placed[];
  /** Kategorie prvků, které výpočet hledá výčtem; null = všechny. Hlídá view3d/scene-inputs.test.ts. */
  readonly seen: readonly Category[] | null;
  /** Vstupy mimo model a záznam prvku: vzhled pohledu, otevřené skříně. */
  readonly key: (look: unknown, open: boolean) => readonly unknown[];
  readonly build: (m: Model, view: GraphicView, el: Placed, open: boolean) => Solid[];
}

/** Popis druhu s typem záznamu (v seznamu je záznam obecný). */
const kind = <T extends Placed>(k: {
  kind: ElementKind;
  shown: (m: Model, view: GraphicView) => readonly T[];
  seen: readonly Category[] | null;
  key?: (look: unknown, open: boolean) => readonly unknown[];
  build: (m: Model, view: GraphicView, el: T, open: boolean) => Solid[];
}): SolidKind => ({ key: () => [], ...k }) as unknown as SolidKind;

/** Tělesa s barvou a průhledností povrchu z funkce grafiky (bourané žlutě a průhledně), stejně u všech druhů. */
const looked = (m: Model, v: GraphicView, facts: ElementFacts, solids: Solid[]): Solid[] =>
  withLook(solids, lookOf(resolveGraphics(m.display, v, facts).effect));

const shownIn = <T extends Roof | Beam>(all: readonly T[], m: Model, view: GraphicView): T[] =>
  all.filter((e) => viewShows(m, view, e.id) && isShown(m, view, e));

/** Pevné prvky – jejich tělesa jdou před výplně otvorů. */
export const FIXED_KINDS: readonly SolidKind[] = [
  kind<Roof>({
    kind: 'roof',
    seen: ['roof'],
    shown: (m, v) => shownIn(allRoofs(m), m, v),
    key: (look) => [look],
    build: (m, v, r) => withLook(roofSolids3d(m, r), surfaceOf(m, v, r)),
  }),
  kind<Beam>({
    kind: 'beam',
    seen: ['slab'],
    shown: (m, v) => shownIn(allBeams(m), m, v),
    key: (look) => [look],
    build: (m, v, b) => withLook(beamSolids3d(m, b), surfaceOf(m, v, b)),
  }),
  kind<Stair>({
    kind: 'stair',
    seen: ['slab'],
    shown: shownStairs,
    key: (look) => [look],
    build: (m, v, s) => looked(m, v, stairFacts(m, s), stairSolids3d(m, s)),
  }),
  // Základ (Z1): tělesa počítá společný výpočet z celého modelu, sem jdou hotová.
  kind<ShownFooting>({
    kind: 'footing',
    seen: [],
    shown: shownFootings,
    build: (m, _, f) => footingSolids3d(m, f),
  }),
  // Podhled (P1): plochy počítá ceiling/solve.ts z místností a stěn, sem jdou hotové.
  kind<ShownCeilingBody>({
    kind: 'ceiling',
    seen: [],
    shown: shownCeilingBodies,
    build: (m, _, c) => ceilingSolids3d(m, c),
  }),
  // Kaslík na trám: tělesa z okolních podhledů počítá beam-box/, sem jdou hotová.
  kind<ShownBoxBody>({
    kind: 'beamBox',
    seen: [],
    shown: shownBoxBodies,
    build: (m, _, b) => beamBoxSolids3d(m, b),
  }),
];

/** Prvky volně v prostoru – překryvy se u nich neřeší. */
export const FREE_KINDS: readonly SolidKind[] = [
  // Zábradlí (S3) stojí na stupních.
  kind<Railing>({
    kind: 'railing',
    seen: ['slab'],
    shown: shownRailings,
    key: (look) => [look],
    build: (m, v, r) => looked(m, v, railingFacts(m, r), railingSolids3d(m, r)),
  }),
  kind<Cabinet>({
    kind: 'cabinet',
    seen: ['roof', 'slab'],
    shown: shownCabinets,
    key: (look, open) => [look, open],
    build: (m, v, c, open) => looked(m, v, cabinetFacts(c, m), cabinetSolids3d(m, c, open)),
  }),
  kind<Item>({
    kind: 'item',
    seen: [],
    shown: shownItems,
    key: (look, open) => [look, open],
    build: (m, v, it, open) => looked(m, v, itemFacts(m, it), itemSolids3d(m, it, open)),
  }),
  kind<Worktop>({
    kind: 'worktop',
    seen: [],
    shown: shownWorktops,
    key: (look) => [look],
    build: (m, v, w) => looked(m, v, worktopFacts(w), worktopSolids3d(m, w)),
  }),
  // Zařízení v podhledu (podhledy P7); výšku bere z podhledu, sem jde hotová.
  kind<ShownFixtureBody>({
    kind: 'electro',
    seen: [],
    shown: shownFixtureBodies,
    build: (_m, _v, x) => fixtureSolids3d(x),
  }),
];

/** Druhy s vlastním tělesem ve 3D (výplně otvorů patří k hostiteli). */
export const BODY_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'wall',
  'slab',
  ...[...FIXED_KINDS, ...FREE_KINDS].map((k) => k.kind),
]);
