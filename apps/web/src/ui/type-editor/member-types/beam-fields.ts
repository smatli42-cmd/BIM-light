// Trám: číselná pole průřezu a zakončení, souhrny a věty (docs/maketa-editor-typu-ostatni.md 2.4).
import {
  BEAM_END_CUT_NAMES,
  beamIfc,
  beamTypeMass,
  DEFAULT_CUT_ANGLE,
  strengthClass,
  type BeamProfileKind,
  type BeamType,
  type BeamTypeCut,
  type Model,
} from '@bim-light/core';
import { comma1, areaText } from '../../beam-picture/index.ts';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { mm } from '../../field-picture/drawing.ts';
import { SHORT_NAMES } from '../../beam-panel/texts.ts';
import { shortMaterial } from '../layer-types/summary.ts';
import type { FieldDef } from '../shell/kind.ts';

export const SHAPES: readonly (readonly [BeamProfileKind, string])[] = [
  ['rect', 'obdélník'],
  ['rhs', 'jekl'],
  ['ipe', 'I'],
  ['u', 'U'],
  ['l', 'L'],
];
/** Tloušťky tvaru: klíč v datech, popisek a klíč kóty. */
const THICKNESS: Readonly<Record<BeamProfileKind, readonly (readonly [string, string, string])[]>> = {
  rect: [],
  rhs: [['t', 'Tloušťka stěny', 'tw']],
  ipe: [
    ['tw', 'Tloušťka stojiny', 'tw'],
    ['tf', 'Tloušťka příruby', 'tf'],
  ],
  u: [
    ['tw', 'Tloušťka stojiny', 'tw'],
    ['tf', 'Tloušťka příruby', 'tf'],
  ],
  l: [['t', 'Tloušťka ramen', 'tw']],
};

export const angleId = (end: 'startCut' | 'endCut') => `beam-type-${end}-deg`;

function angleDef(t: BeamType, end: 'startCut' | 'endCut', k: string): FieldDef[] {
  const cut = t[end];
  if (cut?.kind !== 'angle') return [];
  return [
    {
      id: angleId(end),
      label: 'Úhel od kolmého řezu',
      k,
      v: 'zb',
      unit: '°',
      value: cut.angle ?? DEFAULT_CUT_ANGLE,
      command: 'beamType.update',
      params: (angle) => ({ typeId: t.id, [end]: { kind: 'angle', angle } }),
    },
  ];
}

export function beamDefs(m: Model, id: string): FieldDef[] {
  const t = m.beamTypes[id];
  if (!t) return [];
  const def = (name: string, label: string, k: string, value: number, patch: (v: number) => object) => ({
    ...{ id: `beam-type-${name}`, label, k, v: 'pr', value, command: 'beamType.update' },
    params: (v: number) => ({ typeId: id, ...patch(v) }),
  });
  const p = t.profile as unknown as Readonly<Record<string, number>>;
  return [
    def('width', 'Šířka', 'b', t.width, (width) => ({ width })),
    def('height', 'Výška', 'h', t.height, (height) => ({ height })),
    ...THICKNESS[t.profile.kind].map(([key, label, k]) =>
      def(`profile-${key}`, label, k, p[key] ?? 0, (v) => ({ profile: { ...p, [key]: v } })),
    ),
    ...angleDef(t, 'startCut', 'ca'),
    ...angleDef(t, 'endCut', 'cb'),
  ];
}

const shapeName = (t: BeamType) => SHAPES.find(([k]) => k === t.profile.kind)?.[1] ?? '';
export const sizeText = (t: Pick<BeamType, 'width' | 'height'>): string => `${mm(t.width)} × ${mm(t.height)}`;

/** „dřevo C24“, „ocel S235“. */
export function materialText(m: Model, t: BeamType): string {
  const material = m.materials[t.materialId];
  return [shortMaterial(material?.name ?? '—'), strengthClass(material)].filter(Boolean).join(' ');
}
export const massText = (m: Model, t: BeamType): string | null => {
  const mass = beamTypeMass(m, t);
  return mass === null ? null : `${comma1(mass)} kg/m`;
};

export const cutName = (c: BeamTypeCut | undefined): string => BEAM_END_CUT_NAMES[c?.kind ?? 'square'];

/** Třída IFC typu; bez prvku krovu a bez vlastní třídy ji určí až trám. */
export const ifcText = (t: BeamType): string =>
  t.ifcClass || t.role ? `${beamIfc(t.role ?? 'beam', t).ifcClass}Type` : 'IFC podle prvku krovu';

export const beamSums = (m: Model, t: BeamType) => ({
  section: `${shapeName(t)} ${sizeText(t)} · ${areaText(t)}`,
  material: `${materialText(m, t)} · ${massText(m, t) ?? 'chybí objemová hmotnost'}`,
  ends: `začátek ${cutName(t.startCut)} · konec ${cutName(t.endCut)}`,
  role: t.role ? SHORT_NAMES[t.role].toLowerCase() : 'podle nástroje',
  props: `${t.mark} · ${ifcText(t)}`,
});

export const BEAM_HELP: Readonly<Record<string, FieldHint>> = {
  shape: ['Tvar průřezu', 'obdélník pro řezivo, ostatní pro ocelové profily.'],
  b: ['Šířka', 'vodorovný rozměr průřezu.'],
  h: ['Výška', 'svislý rozměr průřezu; u krokve kolmo ke střeše.'],
  tw: ['Tloušťka stojiny', 'svislá část profilu.'],
  tf: ['Tloušťka příruby', 'vodorovné části profilu.'],
  ca: ['Začátek trámu', 'jak se seřízne první nakreslený konec.'],
  cb: ['Konec trámu', 'jak se seřízne druhý nakreslený konec.'],
  role: ['Prvek krovu', 'podle něj se trám kreslí a pojmenuje; ve stavbě je vidět modře.'],
};
/** Jekl a úhelník mají jedinou tloušťku. */
const SINGLE: Partial<Record<BeamProfileKind, FieldHint>> = {
  rhs: ['Tloušťka stěny', 'stejná po celém obvodu profilu.'],
  l: ['Tloušťka ramen', 'stejná pro svislé i vodorovné rameno.'],
};
export const beamHelp = (m: Model, id: string) => {
  const own = SINGLE[m.beamTypes[id]?.profile.kind ?? 'rect'];
  return own ? { ...BEAM_HELP, tw: own } : BEAM_HELP;
};
