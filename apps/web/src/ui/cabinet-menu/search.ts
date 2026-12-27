// Hledání funkce v panelu nábytku (maketa 1.4): podle názvu, poznámky, skupiny i běžného slova („polštář“ →
// čalounění), bez háčků a čárek, na začátek slova.
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { CATALOG, GROUPS, menuKind, SETTINGS, type GroupId, type SetId } from './catalog.ts';
import { FN, type FnId, type FnText } from './fn-texts.ts';
import { usable } from './targets.ts';

/** Běžná slova podle začátku klíče funkce. */
export const WORDS: Readonly<Record<string, string>> = {
  pricka: 'rozdělit svisle přepážka přihrádka',
  policeP: 'rozdělit vodorovně konstrukční přihrádka',
  policeN: 'kolíky přestavitelná',
  sloucit: 'spojit zrušit smazat odebrat příčku příčka polici police přepážku dělení',
  srovnat: 'rovnoměrně',
  dvL: 'závěs vlevo křídlo levá dveře',
  dvP: 'závěs vpravo křídlo pravá dveře',
  dvPar: 'pant závěs křídlo dvoukřídlá dveře',
  pant: 'pant závěs druh typ usazení naložená polonaložená vložená dvířka dveře',
  posuvne: 'šoupací',
  zas: 'šuplík',
  zasPod: 'kontejner',
  otevrena: 'přihrádka',
  deskaPl: 'přidat deska k příčce police k dělicí desce',
  rozdelit: 'dílec',
  vypln: 'čelo bez otevírání',
  jenDv: 'čelo rozdělit spára',
  uch_lista: 'úchytková',
  uch_tlacny: 'tlačný otvírač push bez úchytky',
  zdvojit: 'zdvojená dvojitá deska',
  vyrez: 'na ploše díra',
  obrys: 'zaoblit zaoblený oblý roh oblouk',
  hrana: 'zaoblit zaoblená sražená oblá',
  list: 'dolištování ke stěně výplň',
  calPanel: 'čalounění čalouněný polštář čtverec modul',
  sedakMezi: 'sezení lavice polštář',
  operakMezi: 'opěradlo polštář',
  panelZed: 'čalouněný polštář stěna zeď',
  ca_: 'čalounění polstrování polštář potah',
  uch: 'úchytka madlo',
  tyc: 'věšák šaty',
  pod: 'stůl podnož noha',
  soklN: 'noha',
  noz: 'noha',
  nohySoustr: 'noha kuželová soustružená',
  vyklop: 'dvířka závěs pant nahoře',
  sklop: 'dvířka závěs pant dole sekretář',
  gr_: 'piktogram třídění odpad koš grafika potisk gravura',
  gr_text: 'nápis písmo popis',
  gr_logo: 'obrázek znak soubor',
  led: 'světlo osvětlení',
  pracDeska: 'přesah přesahy kuchyňská',
  lamely: 'obklad laťový lamelový',
};
const MAX = 18;

export const plain = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u00ad]/g, '')
    .toLowerCase();

export interface Found {
  readonly id: FnId;
  readonly group: GroupId;
}

/** Slovo textu začíná hledaným; u delších nevadí jiná koncovka („nastavitelné“ × „nastavitelná“). */
const fits = (word: string, w: string) => word.startsWith(w.length > 4 ? w.slice(0, -1) : w);

/** Běžná slova pro řádky záložky Nastavit. */
const SET_WORDS: Readonly<Partial<Record<SetId, string>>> = {
  materialy: 'dekor barva',
  poloha: 'název umístění',
  vykres: 'kóta obnovit automatické',
  zamky: 'zámek zamknout odemknout úprava ruční obnovit smazané dílce',
  ulozit: 'atyp',
};

/** Řádky Nastavit, které hledání najde: dřív byly nástrojem v paletě (zámek, obnovit kóty a smazané dílce). */
export function searchSettings(query: string): readonly SetId[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return (Object.keys(SETTINGS) as SetId[]).filter((id) => {
    const text = plain(`${SETTINGS[id][0]} ${SET_WORDS[id] ?? ''}`).split(/\s+/);
    return words.every((w) => text.some((t) => fits(t, w)));
  });
}

export function searchFns(s: Session, c: Cabinet, query: string): readonly Found[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = new Map<FnId, Found>();
  for (const group of CATALOG[menuKind(c)])
    for (const id of GROUPS[group].parts.flatMap(([, ids]) => ids)) {
      const t: FnText = FN[id];
      const more = Object.entries(WORDS).flatMap(([k, w]) => (id.startsWith(k) ? [w] : []));
      const text = plain([t.name, t.note ?? '', ...more, GROUPS[group].name].join(' ')).split(/\s+/);
      const hit = words.every((w) => text.some((x) => fits(x, w)));
      if (hit && !out.has(id) && usable({ s, c }, id)) out.set(id, { id, group });
    }
  return [...out.values()].slice(0, MAX);
}
