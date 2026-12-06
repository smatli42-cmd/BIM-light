// Knihovna schodišť (základ 21): sady normových pravidel ČSN 73 4130 a výchozí typ „Schodiště 170/290“
// (Ardit). Do projektu se zkopírují s prvním schodištěm. Hodnoty pravidel jsou z druhotných zdrojů
// (docs/schodiste-rozbor.md část 1) – `verified: false`, dokud je uživatel neověří v textu normy
// (příkaz stairRules.update). Rozhodl Code k potvrzení (STAV-schodiste.md).
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { STAIR_STRUCTURE_NAMES, type StairRules, type StairType } from './types.ts';

export const STAIR_LIBRARY_ID = 'bim-light-stairs';

type RuleData = Omit<StairRules, 'id'>;

const SRC = 'ČSN 73 4130 (2010) podle učebnic VUT, ČVUT a estav.cz – k ověření';

/** Sady pravidel; první je výchozí (otázka 5 katalogu). */
export const STAIR_RULES_LIBRARY: readonly RuleData[] = [
  {
    key: 'csn-rd',
    name: 'ČSN – rodinný dům a byt',
    source: SRC,
    verified: false,
    stepTarget: 630,
    stepMin: 600,
    stepMax: 650,
    riserMax: 180,
    treadMin: 250,
    slopeMax: 35,
    risersMin: 3,
    risersMax: 18,
    widthMin: 900,
    headroomMin: 2100,
    winderMin: 130,
    silent: false,
  },
  {
    key: 'csn-bd',
    name: 'ČSN – bytový dům',
    source: SRC,
    verified: false,
    stepTarget: 630,
    stepMin: 600,
    stepMax: 650,
    riserMax: 175,
    treadMin: 260,
    slopeMax: 33,
    risersMin: 3,
    risersMax: 16,
    widthMin: 1100,
    headroomMin: 2100,
    winderMin: 130,
    silent: false,
  },
  {
    key: 'csn-podkrovi',
    name: 'ČSN – vedlejší a do podkroví',
    source: SRC,
    verified: false,
    stepTarget: 630,
    stepMin: 600,
    stepMax: 660,
    riserMax: 200,
    treadMin: 220,
    slopeMax: 45,
    risersMin: 3,
    risersMax: 18,
    widthMin: 750,
    headroomMin: 1900,
    winderMin: 130,
    silent: false,
  },
];

/**
 * Sada pro zaměřené stávající schodiště (rozhodnutí C2): nehlásí nic a dovolí vlastní výšku a hranu každého
 * stupně. Meze jsou otevřené; podchodná výška se pro otvor ve stropě bere 2100.
 */
export const EXISTING_STAIR_RULES: RuleData = {
  key: 'stavajici',
  name: 'Stávající schodiště (bez kontrol)',
  source: 'BIM-light – zaměřené stávající schodiště se neposuzuje',
  verified: true,
  stepTarget: 630,
  stepMin: 0,
  stepMax: 10000,
  riserMax: 10000,
  treadMin: 0,
  slopeMax: 90,
  risersMin: 1,
  risersMax: 1000,
  widthMin: 0,
  headroomMin: 2100,
  winderMin: 0,
  silent: true,
};
/** Id sady v projektech převedených migrací 74 → 75 (migrace nemá generátor id). */
export const EXISTING_STAIR_RULES_ID = 'stair-rules-stavajici';

/** Výchozí typ (Ardit „Schodiště 170/290“, ŽB monolitická deska 150). */
export const DEFAULT_STAIR_TYPE = {
  key: 'zb-170-290',
  riserMax: 170,
  treadMin: 290,
  slabThickness: 150,
} as const;

/** Výchozí nášlapy, schodnice a podesta (monolit: nášlap = povrch desky). */
export const DEFAULT_STAIR_PARTS: Pick<StairType, 'treads' | 'stringers' | 'landing'> = {
  treads: { open: false, thickness: 0, nosing: 0, materialId: null },
  stringers: { layout: 'sides', shape: 'straight', width: 60, depth: 250, inset: 0, materialId: null },
  landing: 'slab',
};

/** Název typu podle konstrukce a stupně: „Monolitické 170/290“ (mění se s typem, dokud ho uživatel nepřejmenuje). */
export const stairTypeName = (t: Pick<StairType, 'riserMax' | 'treadMin' | 'structure'>): string =>
  `${STAIR_STRUCTURE_NAMES[t.structure] ?? 'Schodiště'} ${t.riserMax}/${t.treadMin}`;

/** Další volná značka SCH1, SCH2… */
export function nextStairMark(m: Model): string {
  const used = new Set(Object.values(m.stairTypes ?? {}).map((t) => t.mark));
  let i = 1;
  while (used.has(`SCH${i}`)) i++;
  return `SCH${i}`;
}

/** Sady pravidel v projektu; chybějící se zkopírují z knihovny. Vrací i id výchozí sady. */
export function ensureStairRules(model: Model, newId: IdGenerator): { model: Model; rulesId: Id } {
  const have = Object.values(model.stairRules ?? {});
  if (have.length > 0) {
    const first = have.find((r) => r.key === STAIR_RULES_LIBRARY[0]?.key) ?? have[0];
    return { model, rulesId: first?.id ?? '' };
  }
  const rules = [...STAIR_RULES_LIBRARY, EXISTING_STAIR_RULES].map((r) => ({ ...r, id: newId() }));
  return {
    model: { ...model, stairRules: Object.fromEntries(rules.map((r) => [r.id, r])) },
    rulesId: rules[0]?.id ?? '',
  };
}

interface LibStairType {
  readonly key: string;
  readonly structure: StairType['structure'];
  readonly slabThickness: number;
  /** Materiál nosné konstrukce a nášlapů (klíč knihovny materiálů). */
  readonly material: string;
  readonly treadMaterial: string | null;
  readonly parts: Pick<StairType, 'treads' | 'stringers' | 'landing'>;
}

/**
 * Knihovna typů – čtyři konstrukce (připomínka uživatele 2026-12-02, Revit Monolithic / Assembled stair):
 * první je výchozí. S prvním schodištěm se zkopírují všechny, aby šlo mezi nimi přepínat.
 */
export const STAIR_TYPE_LIBRARY: readonly LibStairType[] = [
  {
    key: DEFAULT_STAIR_TYPE.key,
    structure: 'slab',
    slabThickness: 150,
    material: 'reinforced-concrete',
    treadMaterial: null,
    parts: DEFAULT_STAIR_PARTS,
  },
  {
    key: 'schodnicove',
    structure: 'carriage',
    slabThickness: 150,
    material: 'steel',
    treadMaterial: 'wood',
    parts: {
      treads: { open: true, thickness: 50, nosing: 30, materialId: null },
      stringers: { layout: 'center', shape: 'sawtooth', width: 15, depth: 200, inset: 0, materialId: null },
      landing: 'frame',
    },
  },
  {
    key: 'konzolove',
    structure: 'cantilever',
    slabThickness: 150,
    material: 'reinforced-concrete',
    treadMaterial: 'wood',
    parts: { ...DEFAULT_STAIR_PARTS, treads: { open: true, thickness: 60, nosing: 0, materialId: null } },
  },
  {
    key: 'bocni-schodnice',
    structure: 'stringers',
    slabThickness: 150,
    material: 'steel',
    treadMaterial: 'wood',
    parts: {
      treads: { open: true, thickness: 40, nosing: 0, materialId: null },
      stringers: { layout: 'sides', shape: 'straight', width: 12, depth: 300, inset: 0, materialId: null },
      landing: 'frame',
    },
  },
];

const matId = (m: Model, key: string | null): Id | null =>
  key ? (Object.values(m.materials).find((x) => x.source?.itemId === key)?.id ?? null) : null;

/** Typ z knihovny jako nová položka projektu (s pravidly; značka další volná). */
export function stairTypeFromLibrary(
  model: Model,
  newId: IdGenerator,
  key: string,
): { model: Model; typeId: Id } {
  const lib = STAIR_TYPE_LIBRARY.find((x) => x.key === key) ?? (STAIR_TYPE_LIBRARY[0] as LibStairType);
  const r = ensureStairRules(model, newId);
  const base = {
    riserMax: DEFAULT_STAIR_TYPE.riserMax,
    treadMin: DEFAULT_STAIR_TYPE.treadMin,
    structure: lib.structure,
  };
  const t: StairType = {
    id: newId(),
    name: stairTypeName(base),
    mark: nextStairMark(r.model),
    ...base,
    slabThickness: lib.slabThickness,
    materialId: matId(r.model, lib.material),
    treads: { ...lib.parts.treads, materialId: matId(r.model, lib.treadMaterial) },
    stringers: { ...lib.parts.stringers, materialId: matId(r.model, lib.material) },
    landing: lib.parts.landing,
    rulesId: r.rulesId,
    plan: { show: 'both', cutAbove: null, cutLine: 'default', cutAngle: 30, walkline: true },
    source: { libraryId: STAIR_LIBRARY_ID, itemId: lib.key, version: 1 },
  };
  return { model: putStairType(r.model, t), typeId: t.id };
}

/** Výchozí typ schodiště v projektu; bez typů se zkopíruje celá knihovna (čtyři konstrukce) i s pravidly. */
export function defaultStairType(model: Model, newId: IdGenerator): { model: Model; typeId: Id } {
  const types = Object.values(model.stairTypes ?? {});
  const found = types.find((t) => t.source?.itemId === DEFAULT_STAIR_TYPE.key) ?? types[0];
  if (found) return { model, typeId: found.id };
  let m = model;
  let typeId = '';
  for (const lib of STAIR_TYPE_LIBRARY) {
    const r = stairTypeFromLibrary(m, newId, lib.key);
    m = r.model;
    if (!typeId) typeId = r.typeId;
  }
  return { model: m, typeId };
}

export const putStairType = (m: Model, t: StairType): Model => ({
  ...m,
  stairTypes: { ...m.stairTypes, [t.id]: t },
});

export const stairTypeUsage = (m: Model, typeId: Id): number =>
  Object.values(m.stairs ?? {}).filter((s) => s.typeId === typeId).length;
