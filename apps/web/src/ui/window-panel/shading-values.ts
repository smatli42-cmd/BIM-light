// Hodnoty sekce Stínění (docs/navrh-venkovni-zaluzie.md): co mají vybraná okna společného a nastavení, které se
// přenese na fasádu nebo na celý typ.
import {
  keptDepth,
  SHADING_CONTROL_NAMES,
  SHADING_DEFAULTS,
  SHADING_RAIL_NAMES,
  SHADING_KIND_NAMES,
  SHADING_MOUNT_NAMES,
  shadingDetail,
  shadingSetting,
  type Model,
  type Opening,
  type ShadingDetail,
  type ShadingOptions,
  type WindowShading,
} from '@bim-light/core';
import { mm } from '../field-picture/drawing.ts';
import type { Option } from '../field-picture/parts.tsx';
import { common } from './pieces.ts';

export const KINDS: readonly Option[] = [
  ['none', 'bez stínění'],
  ['Z-90', 'žaluzie Z-90'],
  ['C-80', 'žaluzie C-80'],
  ['Z-70', 'žaluzie Z-70'],
  ['roller', 'předokenní roleta'],
  ['screen', 'screen (látka)'],
];
export const RAILS: readonly Option[] = Object.entries(SHADING_RAIL_NAMES);
export const CONTROLS: readonly Option[] = Object.entries(SHADING_CONTROL_NAMES);

/** Odstíny lamel; hex je přibližný převod RAL. */
export const COLORS: readonly (readonly [hex: string, code: string, name: string])[] = [
  ['#a5a8a6', 'RAL 9006', 'hliníková'],
  ['#f1f0ea', 'RAL 9016', 'bílá'],
  ['#cbd0cc', 'RAL 7035', 'světle šedá'],
  ['#383e42', 'RAL 7016', 'antracit'],
  ['#0e0e10', 'RAL 9005', 'černá'],
  ['#4a3526', 'RAL 8014', 'hnědá'],
  ['#e6d2b5', 'RAL 1015', 'slonová kost'],
];
export const codeOf = (hex: string): string | null =>
  COLORS.find(([c]) => c.toLowerCase() === hex.toLowerCase())?.[1] ?? null;

/** Všechny hodnoty nastavení, aby cíl dostal totéž a ne směs se svým. */
const KEYS = Object.keys({
  ...{ kind: 0, mount: 0, boxHeight: 0, boxDepth: 0, offset: 0, frontBoard: 0, board: 0, materialId: 0 },
  ...{ coverDrop: 0, rails: 0, drawn: 0, tilt: 0, color: 0, colorRef: 0, control: 0 },
} satisfies Record<keyof ShadingOptions, number>) as (keyof ShadingOptions)[];

/**
 * Celé nastavení pro příkaz. Typu stačí u chybějících `null` (= výchozí); kusy by s ním dědily ze svého typu, proto
 * dostanou výchozí hodnoty výslovně (`pieces`). Míry kastlíku výchozí hodnotu nemají, počítají se;
 * jen starší žaluzie pošle svou hloubku, ať cíl nedostane dnešní výchozí.
 */
export function wholeSetting(w: WindowShading, pieces: boolean): Record<string, unknown> {
  const { colorRef, ...rest } = SHADING_DEFAULTS;
  // Vlastní barva bez kódu odstínu: kód výchozí barvy k ní nepatří.
  const base: ShadingOptions = pieces ? { ...rest, ...(w.color ? {} : { colorRef }) } : {};
  return { ...Object.fromEntries(KEYS.map((k) => [k, w[k] ?? base[k] ?? null])), boxDepth: keptDepth(w) };
}

export interface Shown {
  readonly settings: readonly (WindowShading | null)[];
  readonly details: readonly ShadingDetail[];
  /** Některý vybraný kus se liší od svého typu, který stínění má. */
  readonly own: boolean;
}

export const shownShading = (m: Model, ops: readonly Opening[]): Shown => ({
  settings: ops.map((o) => shadingSetting(m, o)),
  details: ops.flatMap((o) => shadingDetail(m, o) ?? []),
  own: ops.some((o) => o.fill?.shading !== undefined && !!typed(m, o)),
});
const typed = (m: Model, o: Opening) => o.fill && m.windowTypes[o.fill.typeId]?.shading;

/** Společná nastavená hodnota s doplněnou výchozí; null = různé. */
export function valueOf<K extends keyof typeof SHADING_DEFAULTS>(
  x: Shown,
  key: K,
): (typeof SHADING_DEFAULTS)[K] | NonNullable<ShadingOptions[K]> | null {
  return common(x.settings.map((w) => w?.[key] ?? SHADING_DEFAULTS[key]));
}

/** Co kastlík udělá s oknem, jednou větou (příklad 8: u přiznaného světlá výška klesne). */
export function effect(d: ShadingDetail): string {
  const { box: b } = d;
  const box = `Kastlík ${mm(b.height)} ${SHADING_MOUNT_NAMES[b.mount]}`;
  return b.mount === 'exposed'
    ? `${box} v ostění, světlá výška okna klesne z ${mm(b.before)} na ${mm(b.clear)}.`
    : `${box}, světlá výška okna zůstane ${mm(b.clear)}.`;
}

export function shadingSum(x: Shown): string {
  const kind = common(x.settings.map((w) => w?.kind ?? 'none'));
  if (kind === 'none') return 'bez stínění';
  if (kind === null) return 'různé';
  const height = common(x.details.map((d) => d.box.height));
  return [
    SHADING_KIND_NAMES[kind as keyof typeof SHADING_KIND_NAMES],
    `kastlík ${height === null ? 'různý' : mm(height)}`,
    x.own && 'vlastní',
  ]
    .filter(Boolean)
    .join(' · ');
}
