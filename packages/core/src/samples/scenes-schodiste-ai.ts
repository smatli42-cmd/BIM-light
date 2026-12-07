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
