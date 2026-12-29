// Vývody zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 3 a 6, Z3): teplá, studená a odpad ve zdi za
// předmětem. Výšky a rozteč jsou míry kusu (supply, portGap, drain / waste), kreslí je jen výkres koupelny. Trasy potrubí
// program neřeší.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape, itemTemplateOf, itemToPlan } from '../item/frame.ts';
import { builtinOf } from '../item/template-for.ts';
import { sinkAxis } from '../item/templates/kitchen-sink.ts';
import { fullParams } from '../item/templates/spec.ts';
import { LID_TOP } from '../item/templates/toilets.ts';
import type { Item, ItemParams } from '../item/types.ts';
import type { Model } from '../model/types.ts';

export type OutletKind = 'hot' | 'cold' | 'drain';

export interface Outlet {
  readonly kind: OutletKind;
  /** Odsazení od osy doprava při pohledu na stěnu (mm). */
  readonly shift: number;
  /** Výška nad podlahou (mm). */
  readonly z: number;
}

/** Vývody a výšky jednoho předmětu na jedné stěně. */
export interface OutletGroup {
  readonly itemId: Id;
  /** Osa u stěny v půdorysu a směr od stěny do místnosti. */
  readonly at: Vec2;
  readonly out: Vec2;
  /** Jak daleko od osy smí být líc stěny (mísa na desce stojí dál než předmět na stěně). */
  readonly reach: number;
  readonly outlets: readonly Outlet[];
  /** Druh pod řetězem výšek (WC, umyvadlo) a jeho výšky nad podlahou, vzestupně. */
  readonly label: string;
  readonly heights: readonly number[];
}

/** Míry připojení, které mění jen vývody ve výkresu (v panelu mají vlastní řádek Vývody). */
export const OUTLET_PARAMS: readonly string[] = ['supply', 'portGap', 'waste'];

/** Předmět na stěně a předmět v desce před ní (mm od líce). */
const [AT_WALL, OVER_TOP] = [60, 800];

const n = (p: ItemParams, k: string): number | null => (typeof p[k] === 'number' ? (p[k] as number) : null);

/** Teplá vlevo, studená vpravo (při pohledu na stěnu). */
function pair(z: number | null, gap: number): Outlet[] {
  if (z === null) return [];
  return [
    { kind: 'hot', shift: -gap / 2, z },
    { kind: 'cold', shift: gap / 2, z },
  ];
}
const drain = (z: number | null): Outlet[] => (z === null || z <= 0 ? [] : [{ kind: 'drain', shift: 0, z }]);

interface Spec {
  readonly label: string;
  readonly outlets: (p: ItemParams) => Outlet[];
  /** Výšky předmětu mimo vývody; `top` = horní hrana kusu nad podlahou. */
  readonly heights: (p: ItemParams, top: number) => (number | null)[];
  readonly top?: true;
  /** Osa vývodů od středu kusu, když není uprostřed (vana dřezu s odkapem). */
  readonly offset?: (p: ItemParams) => number;
}

const gapOf = (p: ItemParams) => n(p, 'portGap') ?? 0;
const tapHeights = (p: ItemParams) => [n(p, 'axis'), p['shower'] === 0 ? null : n(p, 'head')];
const taps = (p: ItemParams) => (p['tap'] === 'Bez' ? [] : pair(n(p, 'axis'), gapOf(p)));
const WASTE = (p: ItemParams) => [...drain(n(p, 'waste')), ...pair(n(p, 'supply'), gapOf(p))];

const BASIN = (p: ItemParams) => [...drain(n(p, 'drain')), ...pair(n(p, 'supply'), gapOf(p))];
/** Vývody obou mís: každá ve čtvrtině šířky. */
const BOWLS = (p: ItemParams) =>
  [-1, 1].flatMap((k) => BASIN(p).map((o) => ({ ...o, shift: o.shift + (k * (n(p, 'width') ?? 0)) / 4 })));
/** Vývody pračky vedle sebe: kohout vlevo, sifon vpravo, ať se nekryjí. */
const ASIDE = 100;
const WASHER: Spec['outlets'] = (p) => [
  ...(n(p, 'supply') === null ? [] : [{ kind: 'cold' as const, shift: -ASIDE, z: n(p, 'supply') ?? 0 }]),
  ...drain(n(p, 'waste')).map((o) => ({ ...o, shift: ASIDE })),
];
const RIM = (p: ItemParams) => [n(p, 'rim')];
const BATH: Spec = { label: 'vana', outlets: () => [], heights: (p) => [n(p, 'height')] };

const SPECS: Readonly<Record<string, Spec>> = {
  washbasin: { label: 'umyvadlo', outlets: BASIN, heights: RIM },
  washbasinDouble: { label: 'umyvadlo', outlets: BOWLS, heights: RIM },
  bidetWall: { label: 'bidet', outlets: BASIN, heights: RIM },
  bidet: { label: 'bidet', outlets: BASIN, heights: RIM },
  washbasinInset: { label: 'umyvadlo', outlets: WASTE, heights: (_p, top) => [top], top: true },
  washbasinTop: { label: 'umyvadlo', outlets: WASTE, heights: (_p, top) => [top], top: true },
  sink: { label: 'dřez', outlets: WASTE, heights: (_p, top) => [top], top: true },
  kitchenSink: {
    ...{ label: 'dřez', outlets: WASTE, heights: (_p, top) => [top], top: true },
    offset: (p) => sinkAxis(p) - (n(p, 'width') ?? 0) / 2,
  },
  slopSink: { label: 'výlevka', outlets: (p) => drain(n(p, 'drain')), heights: RIM },
  washer: { label: 'pračka', outlets: WASHER, heights: (_p, top) => [top] },
  dryer: { label: 'sušička', outlets: WASHER, heights: (_p, top) => [top] },
  // Spodek a vršek otopného žebříku.
  towelRadiator: { label: 'žebřík', outlets: () => [], heights: (p) => [0, n(p, 'height')] },
  wc: {
    label: 'WC',
    // Rohový ventil nádržky vedle mísy.
    outlets: (p) => [...drain(n(p, 'drain')), { kind: 'cold', shift: -150, z: n(p, 'supply') ?? 200 }],
    heights: (p) => [n(p, 'seat'), n(p, 'height')],
  },
  wcWall: {
    label: 'WC',
    outlets: (p) => drain(n(p, 'drain')),
    // Hrana mísy, ne sedátko nad ní.
    heights: (p) => [(n(p, 'seat') ?? LID_TOP) - LID_TOP, p['flush'] === 0 ? null : n(p, 'plate')],
  },
  ...{ bathtub: BATH, bathtubFree: BATH, bathtubCorner: BATH },
  shower: { label: 'sprcha', outlets: taps, heights: tapHeights },
  showerTray: { label: 'sprcha', outlets: taps, heights: tapHeights },
  tapWall: { label: 'baterie', outlets: taps, heights: tapHeights },
  tapConcealed: { label: 'baterie', outlets: taps, heights: tapHeights },
};

const rising = (zs: readonly (number | null)[]): number[] =>
  [...new Set(zs.filter((z): z is number => z !== null && z > 0).map((z) => Math.round(z * 10) / 10))].sort(
    (a, b) => a - b,
  );

/** Vývody a výšky předmětu; null = předmět připojení nemá (zástěna, vlastní tvar). */
export function outletsOf(m: Model, it: Item): OutletGroup | null {
  const t = itemTemplateOf(m, it);
  const key = builtinOf(m.itemTypes?.[it.typeId]?.source) ?? '';
  const spec = SPECS[key];
  const s = itemShape(m, it);
  if (!t || !spec || !s) return null;
  const p = fullParams(t, it.params);
  const f = itemFrame(m, it, s.width);
  const floor = m.storeys[it.storeyId]?.elevation ?? 0;
  // Baterie koutu na boční stěně míří do sprchy, ostatní předměty jsou ke stěně zády.
  const side = p['pane'] !== undefined && p['tap'] !== 'Zadní';
  const outlets = spec.outlets(p);
  const aside = (spec.offset?.(p) ?? 0) * (it.mirrored ? -1 : 1);
  const lift = spec.top ? 0 : f.z0 - floor;
  const top = f.z0 - floor + s.height;
  return {
    ...{ itemId: it.id, label: spec.label, reach: spec.top ? OVER_TOP : AT_WALL },
    at: side ? itemToPlan(f, 0, s.depth / 2) : itemToPlan(f, s.width / 2, 0),
    out: side ? f.ex : f.ey,
    outlets: outlets.map((o) => ({ ...o, shift: o.shift + aside, z: o.z + lift })),
    heights:
      p['tap'] === 'Bez'
        ? []
        : rising([
            ...outlets.map((o) => o.z + lift),
            ...spec.heights(p, top).map((z) => (z === null ? null : z + (spec.top ? 0 : lift))),
          ]),
  };
}
