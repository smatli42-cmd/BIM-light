// Nabídka levého panelu sestavy podle schválené makety (docs/navrh-menu-nabytku/data.js, KATALOG.sestava): skupiny,
// funkce, stránky, zúžená nabídka vybrané věci a zkratky palety. Jen data – akce má targets.ts, obsah stránek pages-*.tsx.
import type { AsmKind } from '../../../session/assembly-menu.ts';
import { FN, type FnText } from '../fn-texts.ts';

const f = (name: string, note = '', pic = ''): FnText => ({
  name,
  ...(note && { note }),
  ...(pic && { pic }),
});

/** Funkce sestavy; vestavby, čalounění a kóta mají názvy společné se skříní (fn-texts.ts). */
export const ASM_FN = {
  pridatKus: f('Nová skříňka', 'do řady'),
  existS: f('Skříň z půdorysu', '', 'd_dvirka'),
  sloucitS: f('Připojit sestavu'),
  sKryci: f('Krycí deska'),
  sSokl: f('Společný sokl'),
  sBok: f('Krycí bok'),
  sZada: f('Krycí záda'),
  sLista: f('Světelná lišta'),
  sedak: f('Čalouněný sedák', '', 'sedakS'),
  operak: f('Čalouněný opěrák', '', 'operakS'),
  vlastniS: f('Vlastní deska', '', 'volna'),
  sedakMezi: FN.sedakMezi,
  operakMezi: FN.operakMezi,
  calPanel: FN.calPanel,
  panelZed: FN.panelZed,
  pracDeska: FN.pracDeska,
  presah: f('Přesahy'),
  deskaRoh: f('Rohy desky', 'rádius'),
  vyrez: FN.vyrez,
  spojP: f('Spoj na pokos'),
  spojT: f('Spoj na tupo'),
  spojR: f('Spoj v řadě'),
  trouba: FN.trouba,
  mikro: FN.mikro,
  kompakt: FN.kompakt,
  ohrev: FN.ohrev,
  kavovar: FN.kavovar,
  lednice: FN.lednice,
  mycka: FN.mycka,
  integr: FN.integr,
  varna: FN.varna,
  drez: FN.drez,
  umyvadlo: FN.umyvadlo,
  digestor: FN.digestor,
  soklZ: FN.soklZ,
  soklP: FN.soklP,
  soklN: FN.soklN,
  nozky: FN.nozky,
  kolecka: FN.kolecka,
  nohySoustr: FN.nohySoustr,
  podAi: FN.podAi,
  kota: FN.kota,
} as const satisfies Readonly<Record<string, FnText>>;
export type AsmFn = keyof typeof ASM_FN;

export type AsmGroup =
  'kusy' | 'spolecne' | 'pracdeska' | 'sokl' | 'vestavby' | 'vzhled' | 'uchytky' | 'calouneni' | 'aidily';
type Part = readonly [title: string, ids: readonly AsmFn[]];
interface Group {
  readonly name: string;
  readonly pic: string;
  readonly parts: readonly Part[];
}
const g = (name: string, pic: string, ...parts: Part[]): Group => ({ name, pic, parts });

/** Skupiny v pořadí makety. */
export const ASM_GROUPS: Readonly<Record<AsmGroup, Group>> = {
  kusy: g('Kusy', 'pridatKus', ['Přidat', ['pridatKus', 'existS', 'sloucitS']]),
  spolecne: g(
    'Společné díly',
    'sKryci',
    ['Klik díl vloží', ['sKryci', 'sSokl', 'sBok', 'sZada', 'sLista', 'sedak', 'operak', 'vlastniS']],
    ['Do mezery mezi kusy', ['sedakMezi', 'operakMezi']],
  ),
  pracdeska: g(
    'Pracovní deska',
    'pracDeska',
    ['Deska', ['pracDeska', 'presah', 'deskaRoh', 'vyrez']],
    ['Spoj v rohu a v řadě', ['spojP', 'spojT', 'spojR']],
  ),
  sokl: g(
    'Sokl a nohy',
    'soklN',
    ['Sokl všech kusů', ['soklZ', 'soklP', 'soklN', 'sSokl']],
    ['Nohy všech kusů místo soklu', ['nozky', 'kolecka', 'nohySoustr', 'podAi']],
  ),
  vestavby: g(
    'Vestavby',
    'trouba',
    ['Do přihrádky', ['trouba', 'mikro', 'kompakt', 'ohrev', 'kavovar', 'lednice', 'mycka', 'integr']],
    ['Pracovní deska a na ni', ['pracDeska', 'varna', 'drez', 'umyvadlo', 'digestor']],
  ),
  vzhled: g('Vzhled čel', 'vzhled'),
  uchytky: g('Úchytky', 'uch_madlo'),
  calouneni: g('Čalounění', 'calouneni'),
  aidily: g('Díly z AI', 'dilAi'),
};
export const ASM_CATALOG = Object.keys(ASM_GROUPS) as readonly AsmGroup[];
export const isAsmGroup = (id: string | null): id is AsmGroup => !!id && id in ASM_GROUPS;

/** Stránky uvnitř skupiny; skupinu, do které patří, má ASM_PARENT. */
export const ASM_SUBS = {
  novaSkrinka: 'Nová skříňka do řady',
  zPudorysu: 'Skříň z půdorysu',
  sestavy: 'Připojit sestavu',
  novyDil: 'Nechat AI vymodelovat',
} as const;
export type AsmSub = keyof typeof ASM_SUBS;
export const ASM_PARENT: Readonly<Record<AsmSub, AsmGroup>> = {
  novaSkrinka: 'kusy',
  zPudorysu: 'kusy',
  sestavy: 'kusy',
  novyDil: 'aidily',
};
export const isAsmSub = (id: string | null): id is AsmSub => !!id && id in ASM_SUBS;

/** Řádky Nastavit celé sestavy: název a obrázek. */
export const ASM_SETTINGS = {
  materialy: ['Materiály', 'materialy'],
  poloha: ['Označení a poloha', 'oznaceni'],
  vykres: ['Kóty a výkres', 'kota'],
  vypisy: ['Výpisy', 'vypis'],
  ulozit: ['Uložit do knihovny', 'ulozit'],
} as const satisfies Readonly<Record<string, readonly [string, string]>>;
export type AsmSetting = keyof typeof ASM_SETTINGS;
export const ASM_SET_IDS = Object.keys(ASM_SETTINGS) as readonly AsmSetting[];
export const isAsmSetting = (id: string | null): id is AsmSetting => !!id && id in ASM_SETTINGS;

/** Řádky Nastavit vybrané pracovní desky. */
export const TOP_SETTINGS = {
  rohy: ['Rohy desky', 'deskaRoh'],
  spoje: ['Spoje desky', 'spojP'],
  vyrezy: ['Výřezy desky', 'vyrez'],
} as const satisfies Readonly<Record<string, readonly [string, string]>>;
export type TopSetting = keyof typeof TOP_SETTINGS;
export const TOP_SET_IDS = Object.keys(TOP_SETTINGS) as readonly TopSetting[];
export const isTopSetting = (id: string | null): id is TopSetting => !!id && id in TOP_SETTINGS;

/** Co jde přidat k vybrané věci (maketa NABIDKA). */
export const ASM_OFFERS: Readonly<
  Record<AsmKind, { title: string; fns: readonly AsmFn[]; groups: readonly AsmGroup[] }>
> = {
  kus: {
    title: 'Ke skříňce',
    fns: ['pridatKus', 'pracDeska', 'sBok'],
    groups: ['vestavby', 'vzhled', 'uchytky', 'aidily'],
  },
  vice: {
    title: 'Přes vybrané kusy',
    fns: ['pracDeska', 'sKryci', 'sSokl', 'sZada', 'sLista', 'sedak', 'operak', 'vlastniS'],
    groups: ['vzhled', 'uchytky'],
  },
  spolecny: {
    title: 'Vedle dílu',
    fns: ['sKryci', 'sSokl', 'sBok', 'sZada', 'sLista'],
    groups: [],
  },
  deska: {
    title: 'Na desku',
    fns: ['varna', 'drez', 'umyvadlo', 'digestor', 'vyrez', 'deskaRoh', 'spojP', 'spojT', 'spojR'],
    groups: [],
  },
  naDesce: { title: 'Na desku', fns: ['varna', 'drez', 'umyvadlo', 'digestor', 'vyrez'], groups: [] },
  calouneni: {
    title: 'Další čalounění',
    fns: ['calPanel', 'panelZed', 'sedakMezi', 'operakMezi'],
    groups: [],
  },
  dil: { title: 'K dílu', fns: [], groups: [] },
};

/** Zkratky úzké palety (maketa PAL.sestava) a z dřívější palety Přidat kus a Společný díl (pokyn 2026-12-27). */
export const ASM_SHORTCUTS: readonly (AsmFn | 'spolecne')[] = [
  ...(['pridatKus', 'existS', 'sKryci', 'spolecne', 'pracDeska', 'varna', 'drez', 'kota'] as const),
];

/** Běžná slova pro hledání. */
export const ASM_WORDS: Readonly<Partial<Record<AsmFn, string>>> = {
  pridatKus: 'kus přidat skříň',
  existS: 'přidat kus existující volná',
  sloucitS: 'sloučit spojit',
  sLista: 'led světlo',
  sKryci: 'půda horní',
  sZada: 'obklad zástěna za linkou',
  sedak: 'polštář lavice',
  operak: 'polštář opěradlo',
  pracDeska: 'kuchyňská plotna',
  deskaRoh: 'zaoblit poloměr',
  spojR: 'rovný spára dělení',
  varna: 'plotýnka indukce',
  vyrez: 'díra otvor',
};
