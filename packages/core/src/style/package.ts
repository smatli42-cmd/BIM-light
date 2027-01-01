// Balíček zobrazení = přenositelný JSON (základ 31): styly, vrstvy, pravidla, kombinace, pera.
// Neplatný soubor program nerozbije: vrátí chyby a nic nezmění. Neznámá vlastnost v pravidle
// pravidlo vypne s upozorněním. Model prvků import nikdy nemění.
import { displayV8toV9 } from './migrate-v8.ts';
import { displayV9toV10 } from './migrate-v9.ts';
import { displayV10toV11 } from './migrate-v10.ts';
import { displayV11toV12 } from './migrate-v11.ts';
import { displayV12toV13 } from './items/migrate-v12.ts';
import { displayV13toV14 } from './migrate-v83.ts';
import { validate, type JsonSchema } from '../commands/schema.ts';
import { isRuleCategory } from '../rules/rule-categories.ts';
import { migrate, type Migrations } from '../persistence/migrate.ts';
import { ELEMENT_PARTS, isKnownProperty } from './conditions.ts';
import {
  DISPLAY_SETTINGS_SCHEMA,
  LAYER_COMBINATION_SCHEMA,
  LAYER_SCHEMA,
  OVERRIDE_COMBINATION_SCHEMA,
  RULE_SCHEMA,
  STYLE_SCHEMA,
} from './package-schema.ts';
import { displayV1toV2 } from '../hatch/migrate-v1.ts';
import { displayV2toV3 } from '../hatch/migrate-v2.ts';
import { displayV3toV4 } from './migrate-v3.ts';
import { displayV5toV6 } from './migrate-v5.ts';
import { displayV6toV7 } from './migrate-v6.ts';
import { displayV7toV8 } from './migrate-v7.ts';
import { displayV4toV5 } from '../view/migrate-v11.ts';
import { HATCH_SCHEMA } from '../hatch/schema.ts';
import { LABEL_TYPE_SCHEMA } from '../commands/label/record-schema.ts';
import { DISPLAY_SCHEMA_VERSION } from './presets/create.ts';
import type { DisplaySettings, Rule } from './types.ts';
import { displayV16toV17 } from './migrate-v157.ts';
import { displayV17toV18 } from './migrate-v170.ts';

export const DISPLAY_PACKAGE_FORMAT = 'bim-light-display';

/**
 * Migrace balíčku zobrazení. 1 → 2: kopie šraf a id šrafy v efektech (základ 34);
 * 2 → 3: měřítko šraf ve stylu a příznak základní / odvozená u šraf; 5 → 6: barva povrchu ve 3D;
 * 6 → 7: sytá žlutá povrchu bouraných; 7 → 8: průhlednost povrchu ve 3D; 8 → 9: velikosti razítka místnosti;
 * 9 → 10: číslo kóty 1 mm nad kótovací čarou; 10 → 11: nastavení kót ve stylech;
 * 11 → 12: písmo výkresu stylu; 12 → 13: významy čar a položky kresby místo podprvků (`parts`);
 * 13 → 14: významy čar schodiště a zábradlí (tenké); 14 → 15: stav vrstvy Šedá a vzhled šedé stylu (H1b,
 * vývojová fáze bez převodu – starý balíček zůstane s pravidly „stavba šedě“); 15 → 16: položky oken a dveří
 * zvlášť (NZ3, bez převodu – staré klíče dveří ve stylech přestanou působit); 16 → 17: značka schodiště jsou položky `stair.*`
 * místo `stairSymbol` (NZ5, bez převodu); 17 → 18: kóty, písmo, razítko a výškové kóty jsou položky (NZ6, bez převodu);
 * 18 → 19: pravidlo smí mít podmínku `part` (řezaná část prvku); starší balíček ji nemá, beze změny.
 */
export const DISPLAY_MIGRATIONS: Migrations = {
  1: displayV1toV2,
  2: displayV2toV3,
  3: displayV3toV4,
  4: displayV4toV5,
  5: displayV5toV6,
  6: displayV6toV7,
  7: displayV7toV8,
  8: displayV8toV9,
  9: displayV9toV10,
  10: displayV10toV11,
  11: displayV11toV12,
  12: displayV12toV13,
  13: displayV13toV14,
  14: (body) => body,
  15: (body) => body,
  16: displayV16toV17,
  17: displayV17toV18,
  18: (body) => body,
};

export function exportDisplayPackage(display: DisplaySettings): string {
  return JSON.stringify({ format: DISPLAY_PACKAGE_FORMAT, ...display }, null, 2);
}

/**
 * Obsah balíčku po migraci. Významy čar chybí u balíčku ze starší verze programu (před 13): doplněné
 * tovární hodnoty by při importu „nahradit“ přepsaly nastavení projektu, které balíček nikdy nenesl.
 */
export type DisplayPackage = Omit<DisplaySettings, 'lineMeanings'> &
  Partial<Pick<DisplaySettings, 'lineMeanings'>>;

export type ParseResult =
  | { readonly ok: true; readonly settings: DisplayPackage; readonly warnings: readonly string[] }
  | { readonly ok: false; readonly errors: readonly string[] };

const COLLECTIONS: [keyof DisplaySettings, JsonSchema][] = [
  ['layers', LAYER_SCHEMA],
  ['layerCombinations', LAYER_COMBINATION_SCHEMA],
  ['rules', RULE_SCHEMA],
  ['overrideCombinations', OVERRIDE_COMBINATION_SCHEMA],
  ['styles', STYLE_SCHEMA],
  ['hatches', HATCH_SCHEMA],
  ['labelTypes', LABEL_TYPE_SCHEMA],
];

function checkCollections(s: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const [key, schema] of COLLECTIONS) {
    for (const [id, item] of Object.entries((s[key] ?? {}) as Record<string, unknown>)) {
      validate(schema, item, `${key}.${id}`, errors);
    }
  }
  return errors;
}

function checkReferences(s: DisplaySettings): string[] {
  const errors: string[] = [];
  for (const st of Object.values(s.styles)) {
    if (!s.layerCombinations[st.layerCombinationId]) errors.push(`sada ${st.name}: chybí kombinace vrstev`);
    if (!s.overrideCombinations[st.overrideCombinationId])
      errors.push(`sada ${st.name}: chybí kombinace přepisů`);
    if (s.layers[st.defaultAnnotationLayerId]?.kind !== 'annotation')
      errors.push(`sada ${st.name}: chybí skupina anotací`);
    if (st.phaseFilterId && s.overrideCombinations[st.phaseFilterId]?.phase !== true)
      errors.push(`sada ${st.name}: chybí předvolba fáze`);
  }
  return errors;
}

/** Pravidlo s neznámou vlastností nebo kategorií se vypne (nic se nerozbije). */
function disableUnknown(rule: Rule, warnings: string[]): Rule {
  for (const c of rule.conditions) {
    const values = Array.isArray(c.value) ? c.value : [c.value];
    const badCategory = c.property === 'category' && values.some((v) => !isRuleCategory(v));
    const badPart =
      c.property === 'part' && values.some((v) => !(ELEMENT_PARTS as readonly unknown[]).includes(v));
    if (!isKnownProperty(c.property) || badCategory || badPart) {
      warnings.push(
        `Pravidlo „${rule.name}“ bylo vypnuto: neznámá vlastnost nebo kategorie (${c.property}).`,
      );
      return { ...rule, disabled: true };
    }
  }
  return rule;
}

/** Přečte a zkontroluje balíček zobrazení. */
export function parseDisplayPackage(text: string, migrations: Migrations = DISPLAY_MIGRATIONS): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Soubor není platný JSON'] };
  }
  if (
    typeof raw !== 'object' ||
    raw === null ||
    (raw as Record<string, unknown>)['format'] !== DISPLAY_PACKAGE_FORMAT
  ) {
    return { ok: false, errors: ['Soubor není balíček zobrazení BIM-light'] };
  }
  const { format: _format, ...body } = raw as Record<string, unknown>;
  const carriesMeanings = 'lineMeanings' in body;
  const migrated = migrate(body, DISPLAY_SCHEMA_VERSION, migrations);
  if (!migrated.ok) return { ok: false, errors: [migrated.error] };
  const errors = [
    ...validate(DISPLAY_SETTINGS_SCHEMA, migrated.data, 'balíček'),
    ...checkCollections(migrated.data),
  ];
  if (errors.length) return { ok: false, errors };
  const settings = migrated.data as unknown as DisplaySettings;
  const refErrors = checkReferences(settings);
  if (refErrors.length) return { ok: false, errors: refErrors };
  const warnings: string[] = [];
  const rules = Object.fromEntries(
    Object.entries(settings.rules).map(([id, r]) => [id, disableUnknown(r, warnings)]),
  );
  const { lineMeanings, ...rest } = settings;
  return { ok: true, settings: { ...rest, rules, ...(carriesMeanings ? { lineMeanings } : {}) }, warnings };
}
