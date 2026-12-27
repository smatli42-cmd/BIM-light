// Nabídka levého panelu nábytku (schválená maketa docs/navrh-menu-nabytku/data.js): skupiny s obrázky, co je v nich, řádky
// záložky Nastavit, zúžená nabídka podle vybrané věci a zkratky úzké palety. Jen data – akce má targets.ts,
// obsah stránek groups/. Další etapa přidá cíl funkce a obsah své skupiny, tenhle seznam se nemění.
import { kitOf, type Cabinet } from '@bim-light/core';
import type { PickKind } from '../../session/cabinet-menu.ts';
import type { FnId } from './fn-texts.ts';

export type GroupId =
  | 'vnitrek'
  | 'cela'
  | 'vzhled'
  | 'uchytky'
  | 'desky'
  | 'calouneni'
  | 'kovani'
  | 'grafika'
  | 'vestavby'
  | 'sokl'
  | 'listy'
  | 'aidily'
  | 'sablony'
  | 'deskaSt'
  | 'podnoz'
  | 'doplnky';
/** Stránky uvnitř skupin (vlastní pole jedné funkce). */
export type SubId =
  'podProfil' | 'posuvne' | 'ohyby' | 'lamely' | 'profil' | 'vyrezy' | 'hrany' | 'novyDil' | 'predmety';
export type SetId = 'materialy' | 'poloha' | 'vykres' | 'vypisy' | 'zamky' | 'ulozit';
/** Stránka pod řádkem Nastavit. */
export type SetSubId = 'rozpeti';
export type PageId = GroupId | SubId | SetId | SetSubId;

export interface Group {
  readonly name: string;
  readonly pic: string;
  /** Části skupiny: nadpis a funkce. */
  readonly parts: readonly (readonly [string, readonly FnId[]])[];
}

const g = (name: string, pic: string, ...parts: (readonly [string, readonly FnId[]])[]): Group => ({
  name,
  pic,
  parts,
});

export const GROUPS: Readonly<Record<GroupId, Group>> = {
  vnitrek: g(
    'Vnitřek',
    'vnitrek',
    ['Rozdělit', ['pricka', 'policeP', 'kratka', 'vice', 'srovnat', 'sloucit']],
    ['Police', ['policeN', 'policeCast', 'policeV']],
    ['Šatní tyče', ['tyc', 'tyc2', 'tycV']],
  ),
  cela: g(
    'Čela',
    'cela',
    ['Dvířka a výklopy', ['dvL', 'dvP', 'dvPar', 'vyklop', 'sklop', 'posuvne']],
    ['Zásuvky a výplně', ['zasuvky', 'zasNest', 'vypln', 'otevrena', 'jenDv', 'nezavis']],
  ),
  vzhled: g(
    'Vzhled čel',
    'vzhled',
    ['Styl', ['st_hladke', 'st_ramova', 'st_cep', 'st_sklo', 'st_lamely', 'st_celosklo']],
    ['Pant (usazení na korpusu)', ['pantN', 'pantP', 'pantV']],
  ),
  uchytky: g(
    'Úchytky',
    'uch_madlo',
    ['Druh', ['uch_madlo', 'uch_knoflik', 'uch_lista', 'uch_tlacny', 'uch_bez', 'uch_tremen', 'uch_knopek']],
    ['Kde na čele', ['uchSvis', 'uchNah', 'uchStr', 'uchDol']],
  ),
  desky: g(
    'Desky a tvary',
    'desky',
    ['Přidat desku', ['deskaPl', 'volna', 'zdvojit', 'ohyb', 'lamely', 'trojuh']],
    ['Upravit desku', ['vyrez', 'vyrezT', 'rozdelit', 'obrys', 'hrana', 'listaD']],
  ),
  calouneni: g(
    'Čalounění',
    'calouneni',
    ['Vzor', ['ca_hladke', 'ca_lem', 'ca_svisle', 'ca_vodorovne', 'ca_ctverce', 'ca_kosoctverce', 'ca_usak']],
    ['Co čalounit', ['calDeska', 'calPanel']],
    ['Mezi skříně a na stěnu', ['sedakMezi', 'operakMezi', 'panelZed']],
  ),
  kovani: g(
    'Doplňky',
    'kovani',
    ['Na desku zespodu', ['konzole', 'konzoleV', 'trny', 'led', 'zlab', 'zasPod']],
    ['Na čelo a bok', ['hacky', 'vesLista', 'zrcadlo', 'policka', 'zasBok']],
    ['Na desku shora', ['pruchodka', 'blokZas', 'predmet']],
  ),
  grafika: g(
    'Grafika',
    'grafika',
    [
      'Piktogramy tříděného odpadu',
      ['gr_plast', 'gr_papir', 'gr_sklo', 'gr_bio', 'gr_kovy', 'gr_smes', 'gr_karton'],
    ],
    ['Text a logo', ['gr_text', 'gr_logo']],
  ),
  vestavby: g(
    'Vestavby',
    'trouba',
    ['Do přihrádky', ['trouba', 'mikro', 'kompakt', 'ohrev', 'kavovar', 'lednice', 'mycka', 'integr']],
    ['Pracovní deska a na ni', ['pracDeska', 'varna', 'drez', 'umyvadlo', 'digestor']],
  ),
  sokl: g('Sokl a nohy', 'soklN', [
    'Spodek skříně',
    ['sokl0', 'soklZ', 'soklP', 'soklN', 'soklProf', 'nozky', 'kolecka', 'nohySoustr', 'podAi'],
  ]),
  listy: g(
    'Lišty a šikmina',
    'listyV',
    ['Dolištování a profil kolem', ['listaL', 'listaP', 'listaN', 'listyV', 'listaK']],
    ['Šikmina', ['sikmina', 'sikRuc', 'zaklop']],
  ),
  aidily: g('Díly z AI', 'dilAi'),
  sablony: g('Šablony a atypy', 'd_atyp'),
  deskaSt: g(
    'Deska stolu',
    'top_rect',
    ['Tvar desky', ['top_rect', 'top_round', 'top_zaob', 'top_oval', 'top_vlastni']],
    ['Úpravy', ['hrana', 'vyrez', 'vyrezT']],
  ),
  podnoz: g(
    'Podnož',
    'pod_frame',
    ['Druh', ['pod_frame', 'pod_legs', 'pod_pedestal', 'pod_x', 'pod_lich', 'pod_tubka']],
    ['Profil', ['pr_4040', 'pr_6030', 'pr_80', 'pr_dalsi']],
    ['Přidat', ['nohaPl', 'lubPl', 'lubPod']],
  ),
  doplnky: g('Doplňky desky', 'zasPod', [
    'Klikněte do desky stolu',
    ['pruchodka', 'blokZas', 'zasPod', 'zlab', 'led', 'predmet'],
  ]),
};
export const isGroup = (id: string | null): id is GroupId => !!id && id in GROUPS;

/** Druh kusu pro nabídku a paletu: lavice a pult mají i vše od skříně, volná deska a police jsou bez korpusu. */
export type Kind = 'skrin' | 'stul' | 'lavice' | 'pult' | 'deska' | 'police';
export const CATALOG: Readonly<Record<Kind, readonly GroupId[]>> = {
  skrin: [
    ...(['vnitrek', 'cela', 'vzhled', 'uchytky', 'desky', 'calouneni'] as const),
    'kovani',
    'grafika',
    ...(['vestavby', 'sokl', 'listy', 'aidily', 'sablony'] as const),
  ],
  stul: ['deskaSt', 'podnoz', 'doplnky', 'grafika', 'calouneni', 'desky', 'aidily'],
  lavice: [
    ...(['calouneni', 'vnitrek', 'cela', 'vzhled', 'uchytky', 'desky'] as const),
    'kovani',
    'grafika',
    ...(['vestavby', 'sokl', 'listy', 'aidily', 'sablony'] as const),
  ],
  pult: [
    ...(['doplnky', 'vnitrek', 'cela', 'vzhled', 'uchytky', 'desky', 'calouneni'] as const),
    'kovani',
    'grafika',
    ...(['vestavby', 'sokl', 'listy', 'aidily', 'sablony'] as const),
  ],
  deska: ['kovani', 'doplnky', 'grafika', 'desky', 'calouneni', 'aidily', 'sablony'],
  police: ['kovani', 'grafika', 'desky', 'calouneni', 'aidily', 'sablony'],
};

export const SUB_NAMES: Readonly<Record<SubId, string>> = {
  podProfil: 'Profil podnože',
  posuvne: 'Posuvné dveře',
  ohyby: 'Ohýbaná deska',
  lamely: 'Latě a lamely',
  profil: 'Profil po dráze',
  vyrezy: 'Výřezy desky',
  hrany: 'Tvar a hrany desky',
  novyDil: 'Nechat AI vymodelovat',
  predmety: 'Předmět na desku',
};

/** Řádky záložky Nastavit: název a obrázek (souhrn pod názvem počítá set-rows.ts). */
export const SETTINGS: Readonly<Record<SetId, readonly [name: string, pic: string]>> = {
  materialy: ['Materiály', 'materialy'],
  poloha: ['Označení a poloha', 'oznaceni'],
  vykres: ['Kóty a výkres', 'kota'],
  vypisy: ['Výpisy', 'vypis'],
  zamky: ['Zámky a smazané díly', 'zamek'],
  ulozit: ['Uložit do knihovny', 'ulozit'],
};
/** Stránky pod řádky Nastavit: název a řádek, ke kterému patří. */
export const SET_SUBS: Readonly<Record<SetSubId, readonly [name: string, parent: SetId]>> = {
  rozpeti: ['Rozpětí polic', 'materialy'],
};
export const isSetSub = (id: string | null): id is SetSubId => !!id && id in SET_SUBS;
export const isSetting = (id: string | null): id is SetId => !!id && id in SETTINGS;

/** Zúžená nabídka vybrané věci: nadpis, funkce k ní a skupiny „Další na stejné místo“. */
export interface Offer {
  readonly title: string;
  readonly fns: readonly FnId[];
  readonly groups: readonly GroupId[];
  /** Druhá mřížka funkcí hned pod první: nadpis a funkce. */
  readonly more?: readonly [title: string, fns: readonly FnId[]];
}
const o = (title: string, fns: readonly FnId[], groups: readonly GroupId[] = []): Offer => ({
  title,
  fns,
  groups,
});
/** Úpravy celé řady; u víc vybraných přihrádek jsou v nabídce první. */
export const ROW_FNS = ['sloucit', 'srovnat'] as const;
const ON_BOARD = ['calouneni', 'kovani', 'grafika', 'aidily'] as const;

export const OFFERS: Readonly<Record<PickKind, Offer>> = {
  prihradka: {
    ...o(
      'Do přihrádky',
      [
        ...(['pricka', 'policeP', 'policeN', 'policeCast', 'policeV', 'vice'] as const),
        ...(['tyc', 'tyc2', 'tycV', 'led', ...ROW_FNS] as const),
      ],
      ['cela', 'vzhled', 'uchytky', 'vestavby', 'kovani'],
    ),
    // Druhy čel bez otevírání skupiny (pokyn uživatele 2026-12-27).
    more: ['Čelo přihrádky', ['dvL', 'dvP', 'dvPar', 'zasuvky', 'vypln', 'otevrena']],
  },
  pricka: o(
    'K příčce',
    [
      ...([
        'policeL',
        'policePr',
        'policeObe',
        'sloucit',
        'policeCast',
        'zdvojit',
        'rozdelit',
        'vyrez',
        'hrana',
        'lamely',
      ] as const),
      ...(['obrys', 'hacky', 'vesLista', 'zrcadlo', 'policka'] as const),
    ],
    ON_BOARD,
  ),
  police: o(
    'K polici',
    [
      ...(['kratka', 'tyc', 'led', 'konzole', 'konzoleV', 'trny', 'trojuh', 'vyrez', 'vyrezT'] as const),
      ...(['sloucit', 'hrana', 'rozdelit', 'obrys'] as const),
    ],
    ON_BOARD,
  ),
  bok: o(
    'K boku',
    [
      ...(['deskaPl', 'vyrez', 'zasBok', 'hacky', 'vesLista', 'zrcadlo', 'policka'] as const),
      ...(['listaK', 'hrana', 'obrys', 'lamely'] as const),
    ],
    ON_BOARD,
  ),
  deska: o(
    'K desce',
    ['deskaPl', 'vyrez', 'rozdelit', 'hacky', 'vesLista', 'zrcadlo', 'policka', 'hrana', 'obrys', 'lamely'],
    ON_BOARD,
  ),
  celo: o(
    'Na čelo',
    ['jenDv', 'st_ramova', 'st_sklo', 'hacky', 'zrcadlo', 'vesLista'],
    ['uchytky', 'calouneni', 'grafika', 'aidily'],
  ),
  tyc: o('K tyči', ['tyc2', 'policeP']),
  calouneni: o('K čalounění', []),
  kovani: o('Ke kování', []),
  grafika: o('Ke grafice', []),
  nozka: o('K nožkám', []),
  panel: o('K panelu', ['calPanel', 'panelZed', 'sedakMezi', 'operakMezi']),
  mezi: o('Do mezery', ['sedakMezi', 'operakMezi', 'calPanel', 'panelZed']),
  dil: o('K dílu', []),
  podnozS: o('K podnoži', ['zlab'], ['aidily']),
  noha: o('K noze', ['nohaPl', 'lubPl', 'lubPod', 'zlab'], ['podnoz']),
  lub: o('K lubu', ['nohaPl', 'lubPl', 'lubPod', 'zlab'], ['podnoz']),
  lista: o('K liště', []),
  deskaS: o(
    'Na desku',
    ['pruchodka', 'blokZas', 'zasPod', 'zlab', 'led', 'predmet', 'vyrez', 'hrana'],
    ['calouneni', 'grafika'],
  ),
};

/** Zkratky úzké palety: deset nejčastějších funkcí (maketa 1.7). */
export const SHORTCUTS: Readonly<Record<Kind, readonly FnId[]>> = {
  skrin: [
    ...(['pricka', 'policeP', 'policeN', 'tyc', 'deskaPl'] as const),
    ...(['dvPar', 'zasuvky', 'ca_svisle', 'hacky', 'kota'] as const),
  ],
  stul: ['pruchodka', 'blokZas', 'zasPod', 'zlab', 'led', 'kota'],
  lavice: ['ca_svisle', 'ca_ctverce', 'ca_hladke', 'pricka', 'policeN', 'dvPar', 'zasuvky', 'hrana', 'kota'],
  pult: ['pruchodka', 'blokZas', 'zasPod', 'zlab', 'pricka', 'policeN', 'dvPar', 'zasuvky', 'kota'],
  deska: ['konzole', 'trny', 'hacky', 'zrcadlo', 'policka', 'pruchodka', 'blokZas', 'hrana', 'kota'],
  police: ['konzole', 'trny', 'hacky', 'vesLista', 'zrcadlo', 'deskaPl', 'hrana', 'kota'],
};

export function menuKind(c: Pick<Cabinet, 'kind' | 'boards' | 'corpus'>): Kind {
  if (c.kind === 'table') return 'stul';
  if (!c.corpus) return c.boards.some((b) => b.role === 'tableTop') ? 'deska' : 'police';
  const kit = kitOf(c)?.kind;
  return kit === 'bench' ? 'lavice' : kit === 'counter' ? 'pult' : 'skrin';
}
