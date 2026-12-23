// Scény základů (návrh základů, etapa Z1): dům bez základů na zkoušku Založit pod stěnami a týž dům založený,
// s řezem obvodem a půdorysem základů. Jen za přepínačem zaklady; data vymyšlená, jen příkazy.
import { vec } from '../geometry/index.ts';
import { foundationHouse } from './foundation-house.ts';
import type { Sample } from './types.ts';

export const FOUNDATION_BARE: Sample = {
  key: 'zaklady-dum',
  title: 'Základy: dům před založením',
  description:
    'Přízemí bez desky a základů. Zapni ?flags=zaklady a v paletě zvol Základy › Založit pod stěnami…: pět nosných ' +
    'stěn dostane pas, příčky zůstanou na desce, vznikne i deska a půdorys základů. Jedno Zpět vše vrátí.',
  kind: 'scena',
  date: '2026-12-23',
  build: (c) => void foundationHouse(c),
};

export const FOUNDATION: Sample = {
  key: 'zaklady',
  title: 'Základy: pasy pod stěnami',
  description:
    'Založený dům (?flags=zaklady). Obsah › Pohledy › Základy otevře půdorys základů, klik na pas ukáže vazbu na ' +
    'stěnu a výšky. Posuň v 1.NP střední zeď – pas jde s ní. Řez A ukazuje skladbu desky, bednění a pas, ve 3D ' +
    'volba Jen základy.',
  kind: 'scena',
  date: '2026-12-23',
  build(c) {
    foundationHouse(c);
    c.run('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    // Detail podle makety R1: materiálové šrafy stylu Projekt v měřítku 1:20.
    const style = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt');
    c.run('section.create', {
      ...{ start: vec(-1500, 2000), end: vec(12300, 2000), scale: 20 },
      ...(style && { styleId: style.id }),
    });
  },
};
