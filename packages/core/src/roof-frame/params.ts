// Popis parametrů generátoru krovu (základ 15, koncepce rozhraní část 1 bod 3): z jednoho seznamu polí se
// skládá schéma příkazů roofFrame.create / update (AI), info box vybrané střechy i okno průvodce se záložkami
// Krokve · Kleštiny, vazné trámy · Vaznice · Výměny · Nárožní krokve. `where` říká, kde se pole ukazuje.
import { S, type JsonSchema } from '../commands/schema.ts';
import { STATUSES } from '../model/types.ts';
import { TRUSS_FIELDS } from './params-trusses.ts';
import { COLLAR_KINDS, MAX_SPACING, MIN_SPACING, type RoofFrameSettings } from './types.ts';

/** Část krovu = záložka okna průvodce (a zvýrazněná část na schematickém obrázku). */
export type FramePart = 'rafters' | 'collars' | 'purlins' | 'trimmers' | 'hips';

export const FRAME_TABS: readonly { readonly part: FramePart; readonly label: string }[] = [
  { part: 'rafters', label: 'Krokve' },
  { part: 'collars', label: 'Kleštiny, vazné trámy' },
  { part: 'purlins', label: 'Vaznice' },
  { part: 'trimmers', label: 'Výměny' },
  { part: 'hips', label: 'Nárožní krokve' },
];

export type FrameFieldKind = 'bool' | 'number' | 'beamType' | 'enum';

export interface FrameField {
  readonly key: keyof RoofFrameSettings;
  readonly label: string;
  readonly tab: FramePart;
  readonly kind: FrameFieldKind;
  /** Kde se pole ukazuje: info box střechy, okno průvodce, nebo obojí. */
  readonly where: 'infobox' | 'dialog' | 'both';
  readonly description: string;
  readonly unit?: 'mm';
  readonly min?: number;
  readonly max?: number;
  readonly options?: readonly (readonly [string, string])[];
  /** Hlavní zaškrtnutí záložky „Vytvořit …“ (ostatní pole záložky bez něj zešednou). */
  readonly create?: boolean;
  /** Výška k podlaží – okno ukáže i výšku k projektové nule (±0,000). */
  readonly storeyLevel?: boolean;
  /** Pole je připravené, ale zatím nefunguje (výměny bez otvorů ve střeše). */
  readonly disabled?: string;
}

const COLLAR_NAMES: Record<string, string> = { pair: 'Kleštiny (párové)', tie: 'Vazný trám' };

const BASE_FIELDS: readonly FrameField[] = [
  {
    key: 'rafters',
    label: 'Vytvořit krokve',
    tab: 'rafters',
    kind: 'bool',
    where: 'both',
    create: true,
    description: 'krokve v rozteči po všech rovinách, mezi nárožím / úžlabím zkrácené (námětky)',
  },
  {
    key: 'rafterTypeId',
    label: 'Průřez krokví',
    tab: 'rafters',
    kind: 'beamType',
    where: 'dialog',
    description: 'typ trámu krokví (průřez šířka × výška; spodní líc = ref. rovina střechy)',
  },
  {
    key: 'spacing',
    label: 'Rozteč krokví (nejvýš)',
    tab: 'rafters',
    kind: 'number',
    unit: 'mm',
    where: 'both',
    min: MIN_SPACING,
    max: MAX_SPACING,
    description: 'největší osová vzdálenost krokví (mm); délka mezi krajními krokvemi se dělí rovnoměrně',
  },
  {
    key: 'gableRafters',
    label: 'Krokev v přesahu štítu',
    tab: 'rafters',
    kind: 'bool',
    where: 'dialog',
    description: 'krajní krokev na konci přesahu přes štít',
  },
  {
    key: 'collars',
    label: 'Vytvořit kleštiny / vazné trámy',
    tab: 'collars',
    kind: 'bool',
    where: 'both',
    create: true,
    description: 'vodorovné trámy spojující protilehlé krokve ve zvolené výšce',
  },
  {
    key: 'collarKind',
    label: 'Druh',
    tab: 'collars',
    kind: 'enum',
    where: 'dialog',
    options: COLLAR_KINDS.map((k) => [k, COLLAR_NAMES[k] ?? k] as const),
    description: 'pair = párové kleštiny po obou bocích krokví, tie = vazný trám v ose krokví',
  },
  {
    key: 'collarTypeId',
    label: 'Průřez',
    tab: 'collars',
    kind: 'beamType',
    where: 'dialog',
    description: 'typ trámu kleštin / vazného trámu',
  },
  {
    key: 'collarHeight',
    label: 'Výška osy k podlaží',
    tab: 'collars',
    kind: 'number',
    unit: 'mm',
    where: 'both',
    storeyLevel: true,
    min: 0,
    max: 20000,
    description: 'výška osy kleštin nad úrovní podlaží střechy (mm)',
  },
  {
    key: 'ridgePurlin',
    label: 'Vytvořit vrcholovou vaznici',
    tab: 'purlins',
    kind: 'bool',
    where: 'both',
    create: true,
    description: 'vaznice pod hřebenem (horní líc = ref. rovina na hřebeni)',
  },
  {
    key: 'purlinTypeId',
    label: 'Průřez vaznice',
    tab: 'purlins',
    kind: 'beamType',
    where: 'dialog',
    description: 'typ trámu vrcholové vaznice',
  },
  {
    key: 'wallplates',
    label: 'Vytvořit pozednice',
    tab: 'purlins',
    kind: 'bool',
    where: 'dialog',
    description: 'pozednice na zdivu pod okapovými hranami (horní líc = ref. čára)',
  },
  {
    key: 'wallplateTypeId',
    label: 'Průřez pozednice',
    tab: 'purlins',
    kind: 'beamType',
    where: 'dialog',
    description: 'typ trámu pozednic',
  },
  {
    key: 'wallplateInset',
    label: 'Odsazení pozednice od ref. čáry',
    tab: 'purlins',
    kind: 'number',
    unit: 'mm',
    where: 'dialog',
    min: 0,
    max: 1000,
    description: 'vnější líc pozednice dovnitř od referenční čáry (mm)',
  },
  {
    key: 'wallplateOverhang',
    label: 'Přesah pozednice do štítu',
    tab: 'purlins',
    kind: 'number',
    unit: 'mm',
    where: 'dialog',
    min: 0,
    max: 1000,
    description: 'pozednice končí o vnitřní líc štítu (vyšší zdi); přesah ji prodlouží do zdi (mm)',
  },
  {
    key: 'trimmers',
    label: 'Vytvořit výměny',
    tab: 'trimmers',
    kind: 'bool',
    where: 'dialog',
    create: true,
    description:
      'výměny u otvorů ve střeše (vikýř): krajní krokve u otvoru, krokve přerušené dolní a horní výměnou ' +
      '(průřez krokví); pozednici přetnutou otvorem rozdělí',
  },
  {
    key: 'hips',
    label: 'Vytvořit nárožní a úžlabní krokve',
    tab: 'hips',
    kind: 'bool',
    where: 'both',
    create: true,
    description: 'krokve po nárožích a úžlabích; námětky se k nim zkrátí',
  },
  {
    key: 'hipTypeId',
    label: 'Průřez',
    tab: 'hips',
    kind: 'beamType',
    where: 'dialog',
    description: 'typ trámu nárožních a úžlabních krokví',
  },
  {
    key: 'status',
    label: 'Stav nových trámů',
    tab: 'rafters',
    kind: 'enum',
    where: 'dialog',
    options: STATUSES.map((s) => [s, s] as const),
    description: 'stav vygenerovaných trámů: existing = stávající (zaměřený krov), demolished, new',
  },
];

/** Všechna pole: základní a plné vazby (params-trusses.ts) za polem vrcholové vaznice. */
export const FRAME_FIELDS: readonly FrameField[] = BASE_FIELDS.flatMap((f) =>
  f.key === 'purlinTypeId' ? [f, ...TRUSS_FIELDS] : [f],
);

/** Schéma jednoho pole pro příkaz (AI). */
function fieldSchema(f: FrameField): JsonSchema {
  if (f.kind === 'bool') return { type: 'boolean', description: f.description };
  if (f.kind === 'beamType') return { ...S.id, description: `${f.description} (beamType.list)` };
  if (f.kind === 'enum')
    return S.enumOf(
      (f.options ?? []).map(([v]) => v),
      f.description,
    );
  return S.number(f.description, {
    ...(f.min !== undefined && { minimum: f.min }),
    ...(f.max !== undefined && { maximum: f.max }),
  });
}

/** Vlastnosti schématu nastavení generátoru (všechna pole nepovinná). */
export const FRAME_SETTINGS_SCHEMA: Readonly<Record<string, JsonSchema>> = Object.fromEntries(
  FRAME_FIELDS.map((f) => [f.key, fieldSchema(f)]),
);
