// Testovací scény etapy K0 – most k AI (navrh-schodiste-2 část 3, 6): prázdná schodišťová hala pro zkoušku
// „v tomto projektu udělej schodiště…“ z Claude Code (MCP server packages/mcp) a hala se schodištěm, které
// postavily jen nástroje sady pro AI. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

export interface HallSize {
  /** Vnitřní rozměry haly (mm) a výška 1.NP → 2.NP. */
  readonly length: number;
  readonly width: number;
  readonly height: number;
  /** Dveře v horní stěně u levého rohu (výchozí v dolní u pravého) – hala pro L podél dolní a pravé stěny. */
  readonly doorTop?: boolean;
}

/** Hala: obvodové zdivo 300 (vnitřní líce 0 – length, 0 – width), dveře, 2.NP o `height` výš a ŽB strop 250 nad celou halou; vrátí id 2.NP. */
export function stairHall(c: SampleContext, size: HallSize): string {
  const t = 300;
  const [top, , bottom] = c.run('wall.rectangle', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(size.length, size.width),
  });
  const door = size.doorTop
    ? { wallId: top, center: vec(700, size.width) }
    : { wallId: bottom, center: vec(size.length - 700, 0) };
  if (door.wallId)
    c.run('window.place', { wallId: door.wallId, template: 'dvere-1k', center: door.center, sill: 0 });
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: size.height, height: 3000 });
  c.run('slab.create', {
    storeyId: upper,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(-t, -t), b: vec(size.length + t, size.width + t) },
    topOffset: 0,
  });
  return upper;
}

export const STAIR_AI_HALL: Sample = {
  key: 'schodiste-ai-hala',
  title: 'Schodiště K0 – prázdná hala pro zkoušku s AI (Claude Code přes MCP)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala 2 600 × 5 200 mezi líci zdiva, 1.NP → 2.NP 3 100, ŽB strop 250, dveře. Zkus v Claude Code s mostem ' +
    'k AI (nápověda Most k AI): „otevři ukázku schodiste-ai-hala a udělej přímé schodiště podél levé stěny“ – ' +
    'AI přečte okolí (stair.context), zadá stopu, zkontroluje ČSN, pošle obrázek a uloží soubor, který tu ' +
    'otevřeš přes Soubor › Otevřít.',
  build(c) {
    stairHall(c, { length: 2600, width: 5200, height: 3100 });
  },
};

export const STAIR_AI_HALL_L: Sample = {
  key: 'schodiste-ai-hala-l',
  title: 'Schodiště K0 – čtvercová hala pro schodiště do L (zkouška s AI)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala 3 600 × 3 600 mezi líci zdiva, 1.NP → 2.NP 2 900, ŽB strop 250, dveře. Zkus v Claude Code: ' +
    '„otevři ukázku schodiste-ai-hala-l a udělej schodiště do L podél dolní a pravé stěny se zabíhavými ' +
    'stupni a zábradlím na volné straně“.',
  build(c) {
    // Dveře v horní stěně: schodiště do L podél dolní a pravé stěny by jinak vedlo nad nimi (kontrola K3).
    stairHall(c, { length: 3600, width: 3600, height: 2900, doorTop: true });
  },
};

/** Etapa K6 – okno AI v aplikaci: hala do L s otvorem ve stropě nad pravou částí (pro „v tomto otvoru…“). */
export const STAIR_AI_WINDOW: Sample = {
  key: 'schodiste-ai-okno',
  title: 'Schodiště K6 – okno AI v aplikaci: hala s otvorem ve stropě',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Hala 3 600 × 3 600, 1.NP → 2.NP 2 900, ve ŽB stropě otvor 1 200 × 3 600 u pravé stěny. Otevři v pravé ' +
    'liště AI, v Nastavení AI zadej svůj klíč k API Claude a napiš: „v otvoru ve stropě udělej schodiště do L ' +
    's podestou, ŽB s dřevěným obkladem“. AI pracuje na kopii projektu, ukáže náhled (kresba, n × h × b, ' +
    'nálezy, příkazy) a teprve Potvrdit ho zapíše jako jeden krok Zpět; Zahodit nic nezmění.',
  build(c) {
    const upper = stairHall(c, { length: 3600, width: 3600, height: 2900, doorTop: true });
    c.run('slabOpening.create', { storeyId: upper, rect: { a: vec(2400, 0), b: vec(3600, 3600) } });
  },
};

/** Most naživo M1 (navrh-most-nazivo): hala otevřená v programu, AI z Claude Code pracuje přímo v ní. */
export const STAIR_AI_LIVE: Sample = {
  key: 'most-nazivo',
  title: 'Most k AI naživo – Claude Code pracuje v otevřeném projektu',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Hala 2 600 × 5 200, 1.NP → 2.NP 3 100, ŽB strop, dveře. Zkus: 1) V Claude Code musí běžet most bim-light ' +
    '(nápověda Most k AI). 2) Tady Soubor › Připojit AI – nahoře pruh „AI připojena (Claude Code) · Odpojit“. ' +
    '3) V Claude Code napiš bez cesty k souboru: „v otevřeném projektu udělej přímé schodiště podél levé stěny ' +
    's zábradlím“. Schodiště se objeví hned na plátně; během úpravy je pruh „AI upravuje projekt · Přerušit“ ' +
    'a ruční úpravy počkají. 4) Ctrl+Z vrátí celou úpravu AI jedním krokem. 5) Přerušit během úpravy ji vrátí ' +
    'celou; Odpojit uprostřed úpravy taky. Ukládáš ty: Soubor › Uložit.',
  build(c) {
    stairHall(c, { length: 2600, width: 5200, height: 3100 });
  },
};

/** Most naživo M2 (navrh-most-nazivo): hala se schodištěm a zábradlím – AI si výsledek prohlédne snímkem. */
export const STAIR_AI_SNAPSHOT: Sample = {
  key: 'most-nazivo-snimek',
  title: 'Most k AI naživo – AI si výsledek prohlédne snímkem (půdorys i 3D)',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Hala z ukázky most-nazivo s přímým schodištěm a zábradlím podél levé stěny. Zkus: 1) Soubor › Připojit AI. ' +
    '2) V Claude Code: „v otevřeném projektu vyber schodiště, ukaž ho ve 3D a pošli mi snímek“ – AI zavolá ' +
    'app_selection (schodiště má úchopy), app_view (3D, přiblížit) a app_capture; snímek uvidíš v Claude Code. ' +
    '3) „Prodluž schodiště o jeden stupeň a zkontroluj to snímkem“ – po zápisu si AI udělá snímek a přečte ' +
    'app_state (chyby programu). Pohled a výběr AI mění jen to, co vidíš, model ani Zpět ne.',
  build(c) {
    stairHall(c, { length: 2600, width: 5200, height: 3100 });
    const [stairId = ''] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(600, 300),
      width: 1000,
    });
    c.run('railing.createOnStair', { stairId, side: 'right' });
  },
};
