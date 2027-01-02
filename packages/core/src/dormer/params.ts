// Popis parametrů vikýře (základ 15): z jednoho seznamu polí vzniká schéma příkazů dormer.create / update
// (AI) i pole info boxu vybraného vikýře v aplikaci.
import { S, type JsonSchema } from '../commands/schema.ts';
import { DORMER_EAVES, DORMER_FRONTS, DORMER_LIMITS, DORMER_ROOF_TO, type DormerSettings } from './types.ts';

export interface DormerField {
  readonly key: keyof DormerSettings;
  readonly label: string;
  readonly kind: 'number' | 'dormerType' | 'enum' | 'material' | 'boolean';
  readonly description: string;
  readonly unit?: 'mm' | '°';
  readonly min?: number;
  readonly max?: number;
}

const num = (
  key: keyof typeof DORMER_LIMITS,
  label: string,
  description: string,
  unit: 'mm' | '°' = 'mm',
): DormerField => ({
  key,
  label,
  kind: 'number',
  description,
  unit,
  min: DORMER_LIMITS[key][0],
  max: DORMER_LIMITS[key][1],
});

export const DORMER_FIELDS: readonly DormerField[] = [
  {
    key: 'typeId',
    label: 'Typ vikýře',
    kind: 'dormerType',
    description:
      'typ vikýře (dormerType.list): tvar a skladby čela, bočnic a střechy vikýře; výchozí „Pultový – ' +
      'dřevěná rámová stěna“',
  },
  {
    key: 'front',
    label: 'Čelo',
    kind: 'enum',
    description:
      'kde stojí čelo: roof = na hlavní střeše (vikýř v ploše střechy), facade = v líci fasády od podlahy / ' +
      'nadezdívky, přeruší okap (francouzská okna do podlahy)',
  },
  num(
    'frontBase',
    'Spodek čela nad podlažím',
    'jen čelo v líci fasády: spodek čela nad podlažím hlavní střechy (mm)',
  ),
  num('width', 'Šířka', 'šířka vikýře mezi vnějšími líci bočnic (mm)'),
  num(
    'frontHeight',
    'Výška čela',
    'výška čela od spodku čela (horní líc hlavní střechy na vnějším líci čela, u fasády spodek stěny) ke spodnímu ' +
      'líci krokví vikýře (mm)',
  ),
  num(
    'eaveDistance',
    'Odstup od okapu',
    'vodorovně od referenční čáry okapu hlavní střechy k vnějšímu líci čela (mm); záporný jen u čela v líci fasády, ' +
      'které stojí před okapem',
  ),
  {
    key: 'roofTo',
    label: 'Střecha vikýře',
    kind: 'enum',
    description:
      'kam dobíhá střecha vikýře: ridge = horní líc na hřeben hlavní střechy (sklon se spočítá, výchozí), ' +
      'slope = zadaný sklon, končí, kde se potká s hlavní střechou',
  },
  num('ridgeDrop', 'Pod hřebenem o', 'jen na hřeben: horní líc střechy vikýře pod hřebenem o (mm, svisle)'),
  num(
    'slope',
    'Sklon střechy vikýře',
    'jen roofTo slope: sklon pultové střechy vikýře (°), menší než sklon hlavní střechy',
    '°',
  ),
  num('overhangFront', 'Přesah nad čelem', 'přesah střechy vikýře před čelem (mm, vodorovně)'),
  num('overhangSide', 'Přesah po stranách', 'přesah střechy vikýře přes bočnice (mm, vodorovně)'),
  {
    key: 'eave',
    label: 'Okap',
    kind: 'enum',
    description:
      'okap vikýře: roof = podle typu střechy, hollow = dutý bedněný okap (vodorovný podhled a rovné čelo z prken, ' +
      'v dutině nejsou krokve, na bocích vikýře čelo i podhled ve sklonu)',
  },
  num(
    'eaveHeight',
    'Výška čela okapu',
    'jen dutý bedněný okap: výška čela od horní hrany pod krytinou dolů (mm); spodek podhledu se dopočítá',
  ),
  num('eaveBoard', 'Prkna okapu', 'jen dutý bedněný okap: tloušťka prken čela a podhledu (mm)'),
  {
    key: 'eaveMaterialId',
    label: 'Materiál okapu',
    kind: 'material',
    description: 'jen dutý bedněný okap: materiál prken; null = jako podbití typu střechy, bez něj Dřevo',
  },
  {
    key: 'flatCeiling',
    label: 'Rovný podhled',
    kind: 'boolean',
    description:
      'rovný podhled ve vikýři: jde od čela mezi bočnicemi dozadu, posouvá se s vikýřem, vzadu dojde k šikmině, naváže ' +
      'na stejně vysoký podhled místnosti, nebo dostane svislé čelo; skladba jako podhled místnosti',
  },
  num('clearHeight', 'Světlá výška', 'jen rovný podhled: světlá výška od podlahy místnosti (mm)'),
];

const ENUMS: Partial<Record<keyof DormerSettings, readonly string[]>> = {
  front: DORMER_FRONTS,
  roofTo: DORMER_ROOF_TO,
  eave: DORMER_EAVES,
};

const schemaOf = (f: DormerField): JsonSchema => {
  if (f.kind === 'enum') return S.enumOf(ENUMS[f.key] ?? [], f.description);
  if (f.kind === 'boolean') return { type: 'boolean', description: f.description };
  if (f.kind === 'material') return { oneOf: [S.id, { type: 'null' }], description: f.description };
  if (f.kind !== 'number') return { ...S.id, description: f.description };
  return {
    ...S.number(f.description),
    ...(f.min !== undefined && { minimum: f.min }),
    ...(f.max !== undefined && { maximum: f.max }),
  };
};

/** Pole nastavení jako vlastnosti JSON schématu příkazů. */
export const DORMER_SETTINGS_SCHEMA: Readonly<Record<string, JsonSchema>> = Object.fromEntries(
  DORMER_FIELDS.map((f) => [f.key, schemaOf(f)]),
);
