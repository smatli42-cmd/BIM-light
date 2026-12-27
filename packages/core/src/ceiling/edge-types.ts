// Druhy hran podhledu (návrh podhledů, kap. 3, P4): osm tvarů mezi výškami a šest ukončení u stěny. Druh nese míry
// a světlo, podhled na něj jen odkazuje; geometrii z něj počítá edge-profile.ts.
import type { Id } from '../ids/index.ts';
import type { LibraryRef, Model } from '../model/types.ts';

export const CEILING_EDGE_KINDS = [
  'straight',
  'led',
  'floating',
  'ledCorner',
  'sloped',
  'round',
  'step',
  'custom',
] as const;
export const CEILING_WALL_KINDS = ['fixed', 'gap', 'curtain', 'curtainLed', 'ledWall', 'moulding'] as const;
export type CeilingEdgeKind = (typeof CEILING_EDGE_KINDS)[number];
export type CeilingWallKind = (typeof CEILING_WALL_KINDS)[number];
export type AnyEdgeKind = CeilingEdgeKind | CeilingWallKind;

export const LED_STRIPS = ['lip', 'face', 'shelf'] as const;
export const LIGHT_COLORS = ['2700', '3000', '4000', 'tunable'] as const;
export const LIGHT_SUPPLIES = ['cove', 'hatch', 'cabinet'] as const;

/** LED pásek hrany; profil pásku je tentýž jako v nábytku (cabinet/led.ts). */
export interface CeilingLight {
  /** Barva světla (K), nebo měnitelná. */
  readonly color: (typeof LIGHT_COLORS)[number];
  /** Příkon (W/m). */
  readonly power: number;
  /** Kde je zdroj: v kaslíku, za revizními dvířky, ve skříni. */
  readonly supply: (typeof LIGHT_SUPPLIES)[number];
}

export interface CeilingEdgeType {
  readonly id: Id;
  readonly name: string;
  readonly kind: AnyEdgeKind;
  /** Šířka kaslíku, zapuštění, schodu, profilu, spáry nebo lišty (mm). */
  readonly width?: number;
  /** Výška lemu nebo LED profilu (mm). */
  readonly height?: number;
  /** Sklon od vodorovné (°). */
  readonly angle?: number;
  readonly radius?: number;
  /** Pásek LED kaslíku: na lemu, u svislého čela, nebo na polici, která kaslík nahoře zavře. */
  readonly strip?: (typeof LED_STRIPS)[number];
  readonly rails?: 1 | 2;
  readonly light?: CeilingLight;
  /** Průřez z knihovny profilů (druh `custom`); chybí = vzorová římsa. */
  readonly profileId?: Id;
  readonly source?: LibraryRef;
}

export type CeilingMeasure = 'width' | 'height' | 'angle' | 'radius';
export interface EdgeField {
  readonly key: CeilingMeasure;
  readonly label: string;
  readonly unit: 'mm' | '°';
  readonly min: number;
  readonly max: number;
}
const field = (
  key: CeilingMeasure,
  label: string,
  min: number,
  max: number,
  unit: 'mm' | '°' = 'mm',
): EdgeField => ({ key, label, unit, min, max });

type EdgeDefaults = Omit<CeilingEdgeType, 'id' | 'source' | 'kind'>;
interface KindInfo {
  /** Poznámka na dlaždici (maketa). */
  readonly note: string;
  readonly fields: readonly EdgeField[];
  readonly defaults: EdgeDefaults;
}

const LIGHT: CeilingLight = { color: '3000', power: 9.6, supply: 'cove' };

/** Názvy, míry a výchozí hodnoty druhů podle návrhu (kap. 3, tabulka druhů hran). */
export const EDGE_KINDS: Readonly<Record<AnyEdgeKind, KindInfo>> = {
  straight: { note: '', fields: [], defaults: { name: 'Rovné čelo' } },
  led: {
    note: 'svítí na strop',
    fields: [field('width', 'Šířka kaslíku', 40, 600), field('height', 'Výška lemu', 15, 400)],
    defaults: { name: 'LED kaslík', width: 100, height: 30, strip: 'lip', light: LIGHT },
  },
  floating: {
    note: 'bez světla',
    fields: [field('width', 'Zapuštění', 20, 600)],
    defaults: { name: 'Plovoucí hrana', width: 80 },
  },
  ledCorner: {
    note: 'profil v rohu',
    fields: [field('height', 'Výška profilu', 15, 100)],
    defaults: { name: 'LED v hraně', height: 30, light: LIGHT },
  },
  sloped: {
    note: '',
    fields: [field('angle', 'Sklon', 15, 85, '°')],
    defaults: { name: 'Šikmé čelo', angle: 45 },
  },
  round: {
    note: '',
    fields: [field('radius', 'Poloměr', 20, 1000)],
    defaults: { name: 'Oblé čelo', radius: 120 },
  },
  step: {
    note: '',
    fields: [field('width', 'Šířka schodu', 20, 600)],
    defaults: { name: 'Dva schody', width: 60 },
  },
  custom: {
    note: 'Editor 2D, AI',
    fields: [field('width', 'Šířka profilu', 20, 600)],
    defaults: { name: 'Vlastní profil', width: 90 },
  },
  fixed: { note: 'zatmelené', fields: [], defaults: { name: 'Ke stěně' } },
  gap: {
    note: '',
    fields: [field('width', 'Šířka spáry', 5, 50)],
    defaults: { name: 'Stínová spára', width: 15 },
  },
  curtain: {
    note: '',
    fields: [field('width', 'Šířka', 80, 600)],
    defaults: { name: 'Záclonový kaslík', width: 200, rails: 2 },
  },
  curtainLed: {
    note: '',
    fields: [field('width', 'Šířka', 100, 600), field('height', 'Výška LED', 20, 300)],
    defaults: { name: 'Záclony a LED', width: 220, height: 40, rails: 2, light: LIGHT },
  },
  ledWall: {
    note: 'svítí na stěnu',
    fields: [field('width', 'Mezera u stěny', 30, 600), field('height', 'Výška lemu', 15, 200)],
    defaults: { name: 'LED u stěny', width: 100, height: 40, light: LIGHT },
  },
  moulding: {
    note: '',
    fields: [field('width', 'Velikost', 15, 300)],
    defaults: { name: 'Štuková lišta', width: 60 },
  },
};

/** Šířka záclonového kaslíku s jednou kolejnicí (mm). */
export const SINGLE_RAIL_WIDTH = 150;

export const CEILING_EDGE_LIBRARY_ID = 'bim-light-ceiling-edges';
export const isWallKind = (k: AnyEdgeKind): k is CeilingWallKind =>
  (CEILING_WALL_KINDS as readonly string[]).includes(k);
export const isEdgeKind = (k: string): k is AnyEdgeKind => k in EDGE_KINDS;
/** Druhy, které nechávají u stěny otevřený pruh: podhled o něj ustoupí. */
export const opensWall = (k: AnyEdgeKind): boolean =>
  k === 'curtain' || k === 'curtainLed' || k === 'ledWall';
export const isCurtain = (k: AnyEdgeKind): boolean => k === 'curtain' || k === 'curtainLed';

/** Druh hrany z výchozích měr (kopie knihovny, základ 21). */
export const edgeTypeFromLibrary = (kind: AnyEdgeKind, id: Id): CeilingEdgeType => ({
  id,
  kind,
  ...EDGE_KINDS[kind].defaults,
  source: { libraryId: CEILING_EDGE_LIBRARY_ID, itemId: kind, version: 1 },
});

/** Hrana bez uložené volby: mezi výškami rovné čelo, u stěny zatmelené. */
export const STRAIGHT_EDGE: CeilingEdgeType = { id: 'straight', kind: 'straight', name: 'Rovné čelo' };
export const FIXED_EDGE: CeilingEdgeType = { id: 'fixed', kind: 'fixed', name: 'Ke stěně' };

/** Výchozí druh projektu pro tvar: první z knihovny, jinak první toho tvaru. */
export function projectEdgeType(m: Model, kind: AnyEdgeKind): CeilingEdgeType | undefined {
  // Těleso ostrůvku s policí není obyčejný LED kaslík, i když je stejného druhu.
  const own = Object.values(m.ceilingEdgeTypes).filter((t) => t.kind === kind && t.strip !== 'shelf');
  return own.find((t) => t.source?.itemId === kind) ?? own[0];
}
