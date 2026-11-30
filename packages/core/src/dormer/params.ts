// Popis parametrů vikýře (základ 15): z jednoho seznamu polí vzniká schéma příkazů dormer.create / update
// (AI) i pole info boxu vybraného vikýře v sandboxu.
import { S, type JsonSchema } from '../commands/schema.ts';
import { DORMER_FRONTS, DORMER_KINDS, DORMER_LIMITS, type DormerSettings } from './types.ts';

export interface DormerField {
  readonly key: keyof DormerSettings;
  readonly label: string;
  readonly kind: 'number' | 'wallType' | 'roofType' | 'enum';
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
  { key: 'kind', label: 'Typ vikýře', kind: 'enum', description: 'typ vikýře: shed = pultový' },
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
    'vodorovně od referenční čáry okapu hlavní střechy k vnějšímu líci čela (mm)',
  ),
  num(
    'slope',
    'Sklon střechy vikýře',
    'sklon pultové střechy vikýře (°), menší než sklon hlavní střechy',
    '°',
  ),
  num('overhangFront', 'Přesah nad čelem', 'přesah střechy vikýře před čelem (mm, vodorovně)'),
  num('overhangSide', 'Přesah po stranách', 'přesah střechy vikýře přes bočnice (mm, vodorovně)'),
  { key: 'wallTypeId', label: 'Typ stěn', kind: 'wallType', description: 'typ stěny čela a bočnic' },
  { key: 'roofTypeId', label: 'Typ střechy', kind: 'roofType', description: 'typ (skladba) střechy vikýře' },
];

const schemaOf = (f: DormerField): JsonSchema => {
  if (f.kind === 'enum') return S.enumOf(f.key === 'front' ? DORMER_FRONTS : DORMER_KINDS, f.description);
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
