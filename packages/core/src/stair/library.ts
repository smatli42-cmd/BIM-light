// Knihovna schodišť (základ 21): sady normových pravidel ČSN 73 4130 a výchozí typ „Schodiště 170/290“
// (Ardit). Do projektu se zkopírují s prvním schodištěm. Hodnoty pravidel jsou z druhotných zdrojů
// (docs/schodiste-rozbor.md část 1) – `verified: false`, dokud je uživatel neověří v textu normy
// (příkaz stairRules.update). Rozhodl Code k potvrzení (STAV-schodiste.md).
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { StairRules, StairType } from './types.ts';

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
  },
];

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

export const stairTypeName = (t: Pick<StairType, 'riserMax' | 'treadMin'>): string =>
  `Schodiště ${t.riserMax}/${t.treadMin}`;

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
  const rules = STAIR_RULES_LIBRARY.map((r) => ({ ...r, id: newId() }));
  return {
    model: { ...model, stairRules: Object.fromEntries(rules.map((r) => [r.id, r])) },
    rulesId: rules[0]?.id ?? '',
  };
}

/** Výchozí typ schodiště v projektu (existující se použije, jinak se zkopíruje z knihovny i s pravidly). */
export function defaultStairType(model: Model, newId: IdGenerator): { model: Model; typeId: Id } {
  const types = Object.values(model.stairTypes ?? {});
  const found = types.find((t) => t.source?.itemId === DEFAULT_STAIR_TYPE.key) ?? types[0];
  if (found) return { model, typeId: found.id };
  const r = ensureStairRules(model, newId);
  const concrete = Object.values(model.materials).find((m) => m.source?.itemId === 'reinforced-concrete');
  const t: StairType = {
    id: newId(),
    name: stairTypeName(DEFAULT_STAIR_TYPE),
    mark: nextStairMark(r.model),
    riserMax: DEFAULT_STAIR_TYPE.riserMax,
    treadMin: DEFAULT_STAIR_TYPE.treadMin,
    structure: 'slab',
    slabThickness: DEFAULT_STAIR_TYPE.slabThickness,
    materialId: concrete?.id ?? null,
    ...DEFAULT_STAIR_PARTS,
    rulesId: r.rulesId,
    plan: { show: 'both', cutAbove: null, cutLine: 'default', cutAngle: 30, walkline: true },
    source: { libraryId: STAIR_LIBRARY_ID, itemId: DEFAULT_STAIR_TYPE.key, version: 1 },
  };
  return { model: putStairType(r.model, t), typeId: t.id };
}

export const putStairType = (m: Model, t: StairType): Model => ({
  ...m,
  stairTypes: { ...m.stairTypes, [t.id]: t },
});

export const stairTypeUsage = (m: Model, typeId: Id): number =>
  Object.values(m.stairs ?? {}).filter((s) => s.typeId === typeId).length;
