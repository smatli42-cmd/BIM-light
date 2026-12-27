// Hledání funkce v panelu nábytku (maketa 1.4): podle názvu, poznámky, skupiny i běžného slova („polštář“ →
// čalounění), bez háčků a čárek, na začátek slova.
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { CATALOG, GROUPS, menuKind, type GroupId } from './catalog.ts';
import { FN, type FnId, type FnText } from './fn-texts.ts';
import { usable } from './targets.ts';

/** Běžná slova podle začátku klíče funkce. */
const WORDS: Readonly<Record<string, string>> = {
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
  vyklop: 'dvířka závěs nahoře',
  sklop: 'dvířka závěs dole sekretář',
  gr_: 'piktogram třídění odpad koš grafika potisk gravura',
  gr_text: 'nápis písmo popis',
  gr_logo: 'obrázek znak soubor',
  led: 'světlo osvětlení',
  deskaPl: 'deska k příčce police k dělicí desce',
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

export function searchFns(s: Session, c: Cabinet, query: string): readonly Found[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = new Map<FnId, Found>();
  for (const group of CATALOG[menuKind(c)])
    for (const id of GROUPS[group].parts.flatMap(([, ids]) => ids)) {
      const t: FnText = FN[id];
      const more = Object.entries(WORDS).flatMap(([k, w]) => (id.startsWith(k) ? [w] : []));
      const text = plain([t.name, t.note ?? '', ...more, GROUPS[group].name].join(' ')).split(/\s+/);
      const hit = words.every((w) => text.some((x) => x.startsWith(w)));
      if (hit && !out.has(id) && usable({ s, c }, id)) out.set(id, { id, group });
    }
  return [...out.values()].slice(0, MAX);
}
