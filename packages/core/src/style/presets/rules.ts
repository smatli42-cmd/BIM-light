// Předdefinovaná pravidla grafiky (základ 30). Fáze jsou jen pravidla ve stejném mechanismu (rozhodnutí 6).
// Žádné není v kódu zvláštní; jdou kopírovat a upravovat.
import type { GraphicEffect, Predicate } from '../types.ts';

export interface RulePreset {
  readonly key: string;
  /** Stálé id (předvolba přidaná později, aby se nové id ostatních položek neposunula). */
  readonly id?: string;
  readonly name: string;
  readonly conditions: readonly Predicate[];
  readonly effect: GraphicEffect;
}

/** Světle šedá výplň řezaných konstrukcí ve Studii (hrubá podrobnost, jedna výplň bez šrafy). */
export const CUT_FILL = '#d9d9d9';
/** Konstrukce, které mají ve Studii v řezu stejnou výplň jako stěny (stěnám ji dává styl). */
export const CUT_FILL_CATEGORIES = ['slab', 'roof', 'beam', 'footing', 'stair', 'ceiling'] as const;

/** Sytá žlutá povrchu bouraných prvků ve 3D (jako Archicad); světlá výplň řezu by splynula s omítkou. */
export const DEMOLISHED_SURFACE = '#f2c200';
/** Bourané prvky ve 3D lehce průhledně (%), aby bylo vidět, co je za nimi (jako Revit). */
export const DEMOLISHED_TRANSPARENCY = 50;

const status = (value: string): Predicate => ({ property: 'status', op: 'eq', value });

export const RULE_PRESETS: readonly RulePreset[] = [
  {
    key: 'existing-black',
    name: 'Stávající černě',
    conditions: [status('existing')],
    effect: { lineColor: '#000000' },
  },
  {
    key: 'demolished-yellow',
    name: 'Bourání žlutě čárkovaně',
    conditions: [status('demolished')],
    effect: {
      lineColor: '#d4a800',
      lineType: 'dashed',
      fillColor: '#fff3b0',
      surfaceColor: DEMOLISHED_SURFACE,
      surfaceTransparency: DEMOLISHED_TRANSPARENCY,
      hatch: 'none',
    },
  },
  { key: 'new-red', name: 'Nové červeně', conditions: [status('new')], effect: { lineColor: '#c62828' } },
  { key: 'hide-new', name: 'Skrýt nové', conditions: [status('new')], effect: { visible: false } },
  {
    key: 'hide-demolished',
    name: 'Skrýt bourané',
    conditions: [status('demolished')],
    effect: { visible: false },
  },
  {
    key: 'cut-grey',
    id: 'rule-cut-grey',
    name: 'Řezané konstrukce šedě',
    conditions: [
      { property: 'category', op: 'in', value: [...CUT_FILL_CATEGORIES] },
      { property: 'part', op: 'eq', value: 'cut' },
    ],
    effect: { fillColor: CUT_FILL },
  },
];

export interface ComboPreset {
  readonly key: string;
  readonly id?: string;
  readonly name: string;
  readonly ruleKeys: readonly string[];
  /** Předvolba fáze (filtr rekonstrukce pohledu), ne grafický přepis. */
  readonly phase?: boolean;
}

/** Kombinace přepisů; první pravidlo v seznamu má přednost. */
export const COMBO_PRESETS: readonly ComboPreset[] = [
  { key: 'none', name: 'Bez přepisů', ruleKeys: [] },
  { key: 'phase-existing', name: 'Fáze – stávající stav', ruleKeys: ['hide-new'], phase: true },
  {
    key: 'phase-demolition',
    name: 'Fáze – bourací práce',
    ruleKeys: ['hide-new', 'demolished-yellow', 'existing-black'],
    phase: true,
  },
  { key: 'phase-new', name: 'Fáze – plánovaný stav', ruleKeys: ['hide-demolished'], phase: true },
  { key: 'phase-new-red', name: 'Fáze – nový stav', ruleKeys: ['hide-demolished', 'new-red'], phase: true },
  {
    key: 'phase-compare',
    name: 'Fáze – srovnávací',
    ruleKeys: ['demolished-yellow', 'new-red'],
    phase: true,
  },
  { key: 'cut-grey', id: 'combo-cut-grey', name: 'Řezané konstrukce šedě', ruleKeys: ['cut-grey'] },
];
