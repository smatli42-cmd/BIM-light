// Scény základů (návrh základů, etapa Z1): dům bez základů na zkoušku Založit pod stěnami a týž dům založený,
// s řezem obvodem a půdorysem základů. Data vymyšlená, jen příkazy.
import { vec } from '../geometry/index.ts';
import { foundationHouse } from './foundation-house.ts';
import type { Sample, SampleContext } from './types.ts';

export const FOUNDATION_BARE: Sample = {
  key: 'zaklady-dum',
  title: 'Základy: dům před založením',
  description:
    'Přízemí bez desky a základů. V paletě zvol Základy › Založit pod stěnami…: pět nosných ' +
    'stěn dostane pas, příčky zůstanou na desce, vznikne i deska a půdorys základů. Jedno Zpět vše vrátí.',
  kind: 'scena',
  date: '2026-12-23',
  build: (c) => void foundationHouse(c),
};

/** Dům na pasech Z1 se spárou −1,300 (vrací je v pořadí sever, východ, jih, západ, střed). */
function founded(c: SampleContext): readonly string[] {
  const { outer, middle } = foundationHouse(c);
  c.run('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
  const under = new Map(
    Object.values(c.model.relations).flatMap((r) =>
      r.kind === 'foundation' ? [[r.hostId, r.footingId]] : [],
    ),
  );
  return [...outer, middle].map((id) => under.get(id) ?? '');
}

export const FOUNDATION: Sample = {
  key: 'zaklady',
  title: 'Základy: pasy pod stěnami',
  description:
    'Založený dům. Obsah › Pohledy › Základy otevře půdorys základů, klik na pas ukáže vazbu na ' +
    'stěnu a výšky. Posuň v 1.NP střední zeď – pas jde s ní. Řez A ukazuje skladbu desky, bednění a pas, ve 3D ' +
    'volba Jen základy.',
  kind: 'scena',
  date: '2026-12-23',
  build(c) {
    founded(c);
    // Detail podle makety R1: materiálové šrafy stylu Projekt v měřítku 1:20.
    const style = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt');
    c.run('section.create', {
      ...{ start: vec(-1500, 2000), end: vec(12300, 2000), scale: 20 },
      ...(style && { styleId: style.id }),
    });
  },
};

export const FOUNDATION_TYPES: Sample = {
  key: 'zaklady-typy',
  title: 'Základy: typy pasů a výkaz',
  description:
    'Založený dům se třemi typy pasů. V paletě zvol Správa typů › Základy: části pasu, osa, výšky a betonáž, ' +
    'kótu v náhledu jde přepsat. Změna typu Z1 se projeví na všech pěti pasech. Obsah › Projekt › Výkaz základů ' +
    'ukazuje beton v m³ a bednění v m².',
  kind: 'scena',
  date: '2026-12-23',
  build(c) {
    founded(c);
    for (const from of ['strip-400', 'strip-800-step']) c.run('footingType.create', { from });
    c.run('schedule.create', { source: 'footings', name: 'Výkaz základů' });
  },
};

export const FOUNDATION_CHECK: Sample = {
  key: 'zaklady-kontrola',
  title: 'Základy: kontrola',
  description:
    'Dům se třemi chybami v základech: střední stěna je bez pasu, severní pas je mělký a východní leží vedle ' +
    'stěny. Otevři Obsah › Pohledy › Základy a v info boxu Kontrola › Zkontrolovat podlaží. Dvě chyby opraví ' +
    'tlačítko pod varováním.',
  kind: 'scena',
  date: '2026-12-23',
  build(c) {
    const [north = '', east = '', , , middle = ''] = founded(c);
    c.run('footing.delete', { footingIds: [middle] });
    c.run('footing.update', { footingIds: [north], bottom: -1000 });
    c.run('footing.update', { footingIds: [east], offset: -180 });
  },
};
