// Příkazy typu okna / dveří (etapa 4, katalog okna-dveře 2, 4, 10–15): nový ze šablony, úprava
// parametrů, smazání (kopie: type-copy.ts). Změna rozměru typu přepočítá všechny jeho instance (otvory).
import type { Id } from '../../ids/index.ts';
import { windowTypeInstanceIds } from '../../window/describe.ts';
import {
  EMPTY_PROPS,
  PLACEMENT_REFS,
  REVEAL_KINDS,
  SHAPE_KINDS,
  type Reveal,
  type WindowLintel,
  type WindowShape,
  type WindowType,
} from '../../window/types.ts';
import { DEFAULT_LINTEL } from '../../window/lintel.ts';
import { revealPatched } from '../../window/reveal.ts';
import { REVEAL_WRAP_SCHEMA } from './reveal.ts';
import { S, type JsonSchema } from '../schema.ts';
import { HANDLES, LOCKS, ROSETTES } from '../../window/hardware.ts';
import { defineCommand, fail } from '../types.ts';
import { assertFreeName } from '../type-names.ts';
import { ROOF_PATCH_SCHEMA, roofPatched, type RoofPatch } from './roof-patch.ts';
import { ANY_TEMPLATE_KEY, createFromTemplate, putType, syncInstances, typeOf } from './shared.ts';

export const windowTypeCreate = defineCommand<{ template: string; name?: string }>({
  name: 'windowType.create',
  label: 'Nový typ okna / dveří',
  description:
    'Vytvoří typ okna, dveří nebo střešního okna ze šablony (windowTemplate.list) s další volnou značkou ' +
    '(O1, O2… / D1…). Typ je kopie šablony s odkazem na původ (základ 21). Vrací id typu.',
  group: 'Okno',
  params: S.object({ template: ANY_TEMPLATE_KEY, name: { type: 'string' } }, ['template']),
  run(model, p, ctx) {
    const t = createFromTemplate(model, p.template, ctx.newId, p.name);
    return { model: putType(model, t), created: [t.id] };
  },
});

/** Horní míra zateplení; null = stejná jako na stranách. */
const TOP = (description: string): JsonSchema => ({
  oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }],
  description: `${description}; null = stejné jako na stranách`,
});
const num = (d: string) => S.number(d, { minimum: 0 });
/** Parapet: zapnuto, přesah přes líc, přesah do stran za ostění (připomínka uživatele 2026-12-10). */
const SILL = {
  on: { type: 'boolean' },
  overhang: num('přesah (mm)'),
  side: num('přesah do stran za ostění (mm, výchozí 20)'),
} as const;
const REVEAL: JsonSchema = S.object(
  {
    kind: S.enumOf(REVEAL_KINDS, 'rovné, zalomené (ozub do stěny – otvor u líce širší), šikmé'),
    width: num('zalomené: šířka ozubu; šikmé: rozšíření u líce (mm)'),
    depth: num('zalomené: hloubka ozubu od líce (mm), 0 = až k rámu'),
    left: { type: 'boolean' },
    right: { type: 'boolean' },
    top: { type: 'boolean' },
  },
  [],
);

const UPDATE_PROPS: Record<string, JsonSchema> = {
  name: { type: 'string' },
  mark: { type: 'string', description: 'značka typu (O1, D1…)' },
  width: S.number('šířka stavebního otvoru (mm)', { exclusiveMinimum: 0 }),
  height: S.number('výška stavebního otvoru (mm)', { exclusiveMinimum: 0 }),
  joint: num('připojovací spára (mm)'),
  sill: num('výchozí parapet nových instancí od úrovně podlaží (mm)'),
  shape: S.object(
    {
      kind: S.enumOf(SHAPE_KINDS, 'tvar horní hrany'),
      rise: num('vzepětí (mm)'),
      high: S.enumOf(['left', 'right'], 'vyšší strana'),
    },
    ['kind'],
  ),
  frame: S.object(
    {
      width: num('šířka profilu rámu (mm)'),
      depth: num('hloubka rámu (mm)'),
      color: { type: 'string', description: 'barva rámu #rrggbb' },
      materialName: { type: 'string' },
      sash: num('šířka profilu křídla (mm)'),
    },
    [],
  ),
  placement: S.object({ ref: S.enumOf(PLACEMENT_REFS, 'vztažné místo'), offset: { type: 'number' } }, []),
  reveals: S.object({ exterior: REVEAL, interior: REVEAL }, []),
  sills: S.object(
    {
      inner: S.object({ ...SILL, thickness: num('tloušťka (mm)') }, []),
      outer: S.object(SILL, []),
    },
    [],
  ),
  door: S.object({ leaf: num('tloušťka křídla (mm)'), threshold: num('výška prahu (mm)') }, []),
  railing: num('zábradlí: výška nad spodkem otvoru (mm), 0 = bez'),
  insulationOverlap: num('přetažení vnějšího zateplení přes rám na stranách (mm, výchozí 30, 0 = bez)'),
  insulationReveal: num(
    'tloušťka zateplení v ostění na stranách (mm), když je rám hlouběji než izolace; 0 = stejná jako přetažení přes rám',
  ),
  insulationOverlapTop: TOP('přetažení vnějšího zateplení přes rám nahoře (mm, 0 = bez)'),
  insulationRevealTop: TOP('tloušťka zateplení v ostění nahoře (mm, 0 = stejná jako přetažení nahoře)'),
  revealWrap: REVEAL_WRAP_SCHEMA,
  frameless: {
    type: 'boolean',
    description: 'bezrámové okno: stěna vně i uvnitř přesahuje celý rám (vidět jen křídla a sklo)',
  },
  roof: ROOF_PATCH_SCHEMA,
  lintel: S.object(
    {
      on: { type: 'boolean', description: 'překlad nad otvorem (kreslí se v řezu)' },
      height: num('výška překladu (mm)'),
      bearing: num('uložení na každou stranu otvoru (mm)'),
      materialId: { type: 'string', description: 'id materiálu (prázdné = Železobeton)' },
    },
    [],
  ),
  hardware: S.object(
    {
      handle: S.enumOf(HANDLES, 'klika / madlo'),
      rosette: S.enumOf(ROSETTES, 'rozeta / štít'),
      lock: S.enumOf(LOCKS, 'zámek a vložka'),
      hinges: S.number('počet závěsů na křídlo', { minimum: 0, maximum: 6 }),
      handleHeight: num('výška kliky nad spodkem otvoru (mm), 0 = střed křídla'),
      closer: { type: 'boolean', description: 'samozavírač' },
      ventilation: { type: 'boolean', description: 'mikroventilace' },
      childLock: { type: 'boolean', description: 'dětská pojistka' },
      product: { type: 'string', description: 'výrobek / řada kování' },
    },
    [],
  ),
  props: {
    ...S.object(
      Object.fromEntries(Object.keys(EMPTY_PROPS).map((k) => [k, { type: 'string' as const }])),
      [],
    ),
    description: 'vlastnosti typu (texty)',
  },
};

/** Horní míry zateplení; null = stejné jako na stranách. */
interface TopPatch {
  insulationOverlapTop?: number | null;
  insulationRevealTop?: number | null;
}

type Patch = Partial<
  Omit<
    WindowType,
    | 'shape'
    | 'frame'
    | 'placement'
    | 'reveals'
    | 'sills'
    | 'door'
    | 'props'
    | 'hardware'
    | 'lintel'
    | 'roof'
    | keyof TopPatch
  >
> &
  TopPatch & {
    roof?: RoofPatch;
    lintel?: Partial<Omit<WindowLintel, 'materialId'>> & { materialId?: string | null };
    shape?: { kind: WindowShape['kind']; rise?: number; high?: 'left' | 'right' };
    frame?: Partial<WindowType['frame']>;
    placement?: Partial<WindowType['placement']>;
    reveals?: { exterior?: Partial<Reveal>; interior?: Partial<Reveal> };
    sills?: { inner?: Partial<WindowType['sills']['inner']>; outer?: Partial<WindowType['sills']['outer']> };
    door?: Partial<WindowType['door']>;
    hardware?: Partial<WindowType['hardware']>;
    props?: Partial<WindowType['props']>;
  };

function shapeOf(s: NonNullable<Patch['shape']>, old: WindowShape): WindowShape {
  const rise = s.rise ?? ('rise' in old ? old.rise : 300);
  if (s.kind === 'segment') return { kind: 'segment', rise };
  if (s.kind === 'slope')
    return { kind: 'slope', rise, high: s.high ?? (old.kind === 'slope' ? old.high : 'left') };
  return { kind: s.kind };
}

const TOPS = ['insulationOverlapTop', 'insulationRevealTop'] as const;

/** Typ s horními mírami zateplení; null ji zruší. */
function topsPatched(t: WindowType, p: TopPatch): WindowType {
  return TOPS.reduce((now, key) => {
    const v = p[key];
    if (v === undefined) return now;
    const { [key]: _old, ...rest } = now;
    return v === null ? rest : { ...rest, [key]: v };
  }, t);
}

/** Typ po úpravě (vnořené části se slučují). */
export function patched(t: WindowType, p: Patch): WindowType {
  const r = t.reveals;
  return {
    ...topsPatched(t, p),
    ...(p.name !== undefined ? { name: p.name } : {}),
    ...(p.mark !== undefined ? { mark: p.mark } : {}),
    ...(p.width !== undefined ? { width: p.width } : {}),
    ...(p.height !== undefined ? { height: p.height } : {}),
    ...(p.joint !== undefined ? { joint: p.joint } : {}),
    ...(p.sill !== undefined ? { sill: p.sill } : {}),
    ...(p.railing !== undefined ? { railing: p.railing } : {}),
    ...(p.insulationOverlap !== undefined ? { insulationOverlap: p.insulationOverlap } : {}),
    ...(p.insulationReveal !== undefined ? { insulationReveal: p.insulationReveal } : {}),
    ...(p.revealWrap ? { revealWrap: { ...t.revealWrap, ...p.revealWrap } } : {}),
    ...(p.frameless !== undefined ? { frameless: p.frameless } : {}),
    ...(p.shape ? { shape: shapeOf(p.shape, t.shape) } : {}),
    frame: { ...t.frame, ...p.frame },
    placement: { ...t.placement, ...p.placement },
    reveals: {
      exterior: revealPatched(r.exterior, p.reveals?.exterior),
      interior: revealPatched(r.interior, p.reveals?.interior),
    },
    sills: { inner: { ...t.sills.inner, ...p.sills?.inner }, outer: { ...t.sills.outer, ...p.sills?.outer } },
    door: { ...t.door, ...p.door },
    hardware: { ...t.hardware, ...p.hardware },
    props: { ...t.props, ...(p.props as Partial<WindowType['props']>) },
    ...(p.lintel ? { lintel: lintelPatched(t.lintel, p.lintel) } : {}),
  };
}

/** Překlad po úpravě; typ bez překladu začne z výchozího (vypnutého, dokud ho patch nezapne). */
function lintelPatched(old: WindowLintel | undefined, p: NonNullable<Patch['lintel']>): WindowLintel {
  const base = old ?? { ...DEFAULT_LINTEL, on: false };
  const materialId = p.materialId === undefined ? base.materialId : p.materialId || null;
  return { ...base, ...p, materialId };
}

export function checkType(t: WindowType): void {
  const f = t.frame;
  if (2 * (t.joint + f.width) >= t.width) fail('invalid', 'Rám se spárou je širší než otvor');
  if (2 * (t.joint + f.width) >= t.height) fail('invalid', 'Rám se spárou je vyšší než otvor');
  if (!(f.depth > 0)) fail('invalid', 'Hloubka rámu musí být kladná');
}

export const windowTypeUpdate = defineCommand<Patch & { typeId: Id }>({
  name: 'windowType.update',
  label: 'Upravit typ okna / dveří',
  description:
    'Změní parametry typu (název, značka, rozměr stavebního otvoru, spára, výchozí parapet, tvar, rám, ' +
    'osazení v tloušťce stěny, ostění vně / uvnitř, přetažení zateplení přes rám, napojení vrstev stěny do ostění, bezrámové okno, parapety, překlad (výška, ' +
    'uložení, materiál – kreslí se v řezu), dveře – křídlo a práh, zábradlí, kování, střešní okno (roof: montáž, ' +
    'osazení rámu, ostění, lemování, vnitřní obložení – materiál a tloušťka), vlastnosti). Vnořené části stačí ' +
    'zadat jen změněné. Změna rozměru přepočítá všechny instance (střed zůstane); okno, které by nevešlo do stěny, odmítne.',
  group: 'Okno',
  params: S.object({ typeId: S.id, ...UPDATE_PROPS }, ['typeId']),
  run(model, p) {
    const { typeId, roof, ...patch } = p;
    const t = roofPatched(model, patched(typeOf(model, typeId), patch), roof);
    checkType(t);
    const lm = t.lintel?.materialId;
    if (lm && !model.materials[lm]) fail('not-found', `Materiál ${lm} neexistuje`);
    const dup = Object.values(model.windowTypes).find((x) => x.id !== t.id && x.mark === t.mark);
    if (dup) fail('invalid', `Značku ${t.mark} už má typ ${dup.name}`);
    assertFreeName(model.windowTypes, typeOf(model, typeId), t);
    return { model: syncInstances(putType(model, t), t.id) };
  },
});

export const windowTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'windowType.delete',
  label: 'Smazat typ okna / dveří',
  description: 'Smaže nepoužitý typ; typ s instancemi odmítne (nejdřív změň nebo smaž okna).',
  group: 'Okno',
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    const t = typeOf(model, p.typeId);
    const n = windowTypeInstanceIds(model, t.id).length;
    if (n) fail('invalid', `Typ ${t.mark} má ${n} instancí – nejdřív jim dej jiný typ`);
    const { [t.id]: _gone, ...rest } = model.windowTypes;
    return { model: { ...model, windowTypes: rest } };
  },
});
