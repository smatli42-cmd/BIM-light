// Texty s poli v razítku (návrh výkresových listů 3.6, V3): uživatel píše česky `{Číslo výkresu}`, uloží se
// klíčem `{sheetNumber}` (Rozhodl Code návrhu 6 – přejmenování vlastního pole razítko nerozbije). Jeden text
// smí mít víc polí i pevný text („Měřítko: {Měřítko}“); neznámé pole zůstane v textu vidět (jako titulek).
import { INFO_GROUPS, OFFICE_LOGO_KEY } from '../project-info/fields.ts';
import { infoGroups } from '../project-info/info.ts';
import type { Model } from '../model/types.ts';
import { sheetFieldValue, SHEET_FIELDS } from './fields.ts';
import { czDate } from './title-block-cells.ts';
import type { Sheet } from './types.ts';

export interface FieldDef {
  readonly key: string;
  readonly label: string;
}

export interface FieldGroup {
  readonly key: string;
  readonly label: string;
  readonly fields: readonly FieldDef[];
}

/** Pole do nabídky *Vložit pole* po skupinách: informace o projektu (i vlastní pole), pak Výkres. Bez loga. */
export function fieldCatalog(m: Model): FieldGroup[] {
  const info = infoGroups(m).map((g) => ({
    key: g.key,
    label: INFO_GROUPS.find((x) => x.key === g.key)?.label ?? g.label,
    fields: g.fields.filter((f) => f.key !== OFFICE_LOGO_KEY).map((f) => ({ key: f.key, label: f.label })),
  }));
  // Pole výkresu mají přednost (Vypracoval výkresu = s výchozí hodnotou z projektu).
  const sheetKeys = new Set(SHEET_FIELDS.map((f) => f.key));
  const withoutDup = info.map((g) => ({ ...g, fields: g.fields.filter((f) => !sheetKeys.has(f.key)) }));
  return [...withoutDup, { key: 'sheet', label: 'Výkres', fields: SHEET_FIELDS }];
}

const allFields = (m: Model): FieldDef[] => fieldCatalog(m).flatMap((g) => g.fields);
const FIELD = /\{([^{}]+)\}/g;
const norm = (s: string) => s.trim().toLocaleLowerCase('cs');

/** Pole podle klíče nebo českého názvu (velikost písmen nerozhoduje). */
export function findField(m: Model, nameOrKey: string): FieldDef | undefined {
  const all = allFields(m);
  const n = norm(nameOrKey);
  return all.find((f) => f.key === nameOrKey.trim()) ?? all.find((f) => norm(f.label) === n);
}

/** `{Číslo výkresu}` → `{sheetNumber}` (uložení); neznámé pole zůstane, jak je. */
export function labelsToKeys(m: Model, text: string): string {
  return text.replace(FIELD, (all, name: string) => {
    const f = findField(m, name);
    return f ? `{${f.key}}` : all;
  });
}

/** `{sheetNumber}` → `{Číslo výkresu}` (úprava textu, *ukázat názvy polí*). */
export function keysToLabels(m: Model, text: string): string {
  const all = allFields(m);
  return text.replace(FIELD, (whole, key: string) => {
    const f = all.find((x) => x.key === key);
    return f ? `{${f.label}}` : whole;
  });
}

/** Má text aspoň jedno pole? */
export const hasField = (text: string): boolean => /\{[^{}]+\}/.test(text);

/** Hodnota pole do razítka: datum česky, víc řádků spojených čárkou. */
export function fieldValue(m: Model, sheet: Sheet | null, key: string): string {
  const raw = sheet ? sheetFieldValue(m, sheet, key) : previewValue(m, key);
  return czDate(raw.split('\n').filter(Boolean).join(', '));
}

/** Hodnota bez výkresu (editor razítka bez výkresu): pole projektu, pole výkresu = jeho název. */
function previewValue(m: Model, key: string): string {
  const sheetField = SHEET_FIELDS.find((f) => f.key === key);
  if (sheetField) return `‹${sheetField.label}›`;
  return sheetFieldValue(m, { folderId: null, data: {}, drawings: [] } as unknown as Sheet, key);
}

export interface FilledText {
  readonly text: string;
  /** Některé pole je prázdné (editor ho zvýrazní, jen na obrazovce). */
  readonly empty: boolean;
}

const knownMemo = new WeakMap<Model, ReadonlySet<string>>();
/** Klíče všech polí (jednou na model – razítko vyplňuje pole u každého textu a snímku). */
function knownKeys(m: Model): ReadonlySet<string> {
  let k = knownMemo.get(m);
  if (!k) knownMemo.set(m, (k = new Set(allFields(m).map((f) => f.key))));
  return k;
}

/** Text s vyplněnými poli z výkresu (null = editor razítka bez výkresu). */
export function fillFields(m: Model, sheet: Sheet | null, text: string): FilledText {
  const known = knownKeys(m);
  let empty = false;
  const out = text.replace(FIELD, (all, key: string) => {
    if (!known.has(key)) return all;
    const v = fieldValue(m, sheet, key);
    if (!v) empty = true;
    return v;
  });
  return { text: out.trim(), empty };
}
