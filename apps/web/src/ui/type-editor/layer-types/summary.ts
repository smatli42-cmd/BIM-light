// Souhrny zavřených sekcí a texty počtů pro stěny, desky a střechy (docs/maketa-editor-typu-ostatni.md, část 1).
import {
  bandName,
  SLAB_FUNCTIONS,
  thermalOf,
  isStructural,
  typeProperties,
  WALL_FUNCTION_LABELS,
  type LayerWrap,
  type Model,
  type ReferenceLine,
  type RoofType,
  type SlabFunction,
  type SlabType,
  type ThermalResult,
  thermalPlaceOf,
  type WallLayer,
  type WallType,
} from '@bim-light/core';
import { mm } from '../../field-picture/drawing.ts';
import { comma, totalOf } from '../../layer-picture/index.ts';
import { coreIndex } from './ctx.ts';

export const countText = (n: number): string =>
  `${n} ${n === 1 ? 'vrstva' : n > 1 && n < 5 ? 'vrstvy' : 'vrstev'}`;

const thick = (v: number): string => (Number.isInteger(v) ? mm(v) : comma(v));

/** „480 mm“, se spádovou vrstvou „od 386 mm“ (stěny spád ve skladbě nemají). */
export const totalText = (layers: readonly WallLayer[], sloped: boolean): string =>
  `${sloped && layers.some((l) => l.variable) ? 'od ' : ''}${thick(totalOf(layers))} mm`;

/** První slovo názvu materiálu malými písmeny („Zdivo keramické“ → „zdivo“, „ŽB“ zůstane). */
export function shortMaterial(name: string): string {
  const word = name.split(/[\s,–-]/)[0] ?? name;
  return word.slice(1) === word.slice(1).toLowerCase() ? word.toLowerCase() : word;
}

export function layersSum(m: Model, layers: readonly WallLayer[], sloped: boolean): string {
  const core = layers[coreIndex(layers)];
  const start = `${countText(layers.length)} · ${totalText(layers, sloped)}`;
  if (!core) return start;
  const name = shortMaterial(m.materials[core.materialId]?.name ?? '');
  return `${start} · ${name === 'krokve' ? '' : 'jádro '}${name} ${thick(core.thickness)}`;
}

/** Pořadí a názvy voleb referenční čáry jako v maketě. */
export const REF_LINES: readonly (readonly [ReferenceLine, string])[] = [
  ['face', 'vnitřní líc'],
  ['axis', 'osa'],
  ['opp-face', 'vnější líc'],
  ['core-face', 'líc jádra'],
];

/** „2 pásy: sokl 300 · hlavní“ zdola nahoru. */
export function bandsSum(t: WallType): string {
  const n = t.bands.length;
  if (n < 2) return 'jedna skladba po celé výšce';
  const parts = t.bands.map((b, i) =>
    b.height === null ? 'hlavní' : `${bandName(t, i).toLowerCase()} ${thick(b.height)}`,
  );
  return `${n} ${n < 5 ? 'pásy' : 'pásů'}: ${parts.join(' · ')}`;
}

export const WRAP_NAMES: Readonly<Record<LayerWrap, string>> = {
  none: 'žádná',
  exterior: 'vnější',
  interior: 'vnitřní',
  both: 'obě',
};

export const endsSum = (t: WallType): string =>
  `u otvorů ${WRAP_NAMES[t.wrapOpenings ?? 'both']} · na konci ${WRAP_NAMES[t.wrapEnds ?? 'both']}`;

export const u2 = (v: number): string => v.toFixed(2).replace('.', ',');

export const thermal = (m: Model, typeId: string, layers: readonly WallLayer[]): ThermalResult =>
  thermalOf(layers, m.materials, thermalPlaceOf(m, typeId) ?? 'wall-external');

export function heatSum(r: ThermalResult): string {
  if (r.u === null) return 'chybí λ materiálů';
  const mass = r.mass === null ? '' : ` · ${mm(Math.round(r.mass))} kg/m²`;
  return `U ${r.missing.length ? '≤' : '='} ${u2(r.u)} W/m²K${mass}`;
}

const bearing = (on: boolean): string => (on ? 'nosná' : 'nenosná');

export function wallPropsSum(t: WallType): string {
  const p = typeProperties(t);
  const parts = [WALL_FUNCTION_LABELS[p.function].toLowerCase(), bearing(p.loadBearing), p.fireRating];
  return parts.filter(Boolean).join(' · ');
}

export const SLAB_KINDS: Readonly<Record<SlabFunction, readonly [name: string, group: string]>> = {
  structure: ['nosná deska', 'Nosné desky'],
  base: ['základová deska', 'Základové desky'],
  floor: ['podlaha', 'Podlahy'],
  ceiling: ['strop podkroví', 'Stropy podkroví'],
  roof: ['plochá střecha', 'Ploché střechy'],
};
export const SLAB_ORDER: readonly SlabFunction[] = SLAB_FUNCTIONS;

export const slabKindSum = (t: SlabType): string =>
  isStructural(t)
    ? `${SLAB_KINDS[t.slabFunction][0]}${t.loadBearing ? '' : ' · nenosná'}`
    : `${SLAB_KINDS[t.slabFunction][0]} · ${bearing(t.loadBearing)}`;

export const overhangSum = (t: RoofType, rafter: number): string => {
  const v = t.overhang?.offset ?? 0;
  const at = v === 0 ? 'u líce zdi' : `${comma(Math.abs(v))} ${v > 0 ? 'ven' : 'dovnitř'}`;
  return `hranice ${at} · krajní krokev ${comma(rafter)}`;
};

export function soffitSum(t: RoofType): string {
  const { eave = null, gable = null } = t.overhang ?? {};
  if (!eave && !gable) return 'bez podbití';
  const how = { parallel: 's krokvemi', horizontal: 'vodorovně', hollow: 'dutý bedněný' }[
    eave?.placement ?? 'parallel'
  ];
  return `okap ${eave ? `${how} ${comma(eave.thickness)}` : 'bez'} · štít ${gable ? comma(gable.thickness) : 'bez'}`;
}

export function edgeSum(t: RoofType): string {
  const { fascia = null, gutter = null } = t.edgeProfiles ?? {};
  const board = fascia
    ? `prkno ${fascia.edges === 'eave' ? 'okap' : 'okap i štít'} ${comma(fascia.thickness)} × ${comma(fascia.height)}`
    : 'bez prkna';
  const pipe = gutter
    ? `žlab ${gutter.shape === 'half' ? 'půlkruhový' : 'hranatý'} ${gutter.size}`
    : 'bez žlabu';
  return `${board} · ${pipe}`;
}
