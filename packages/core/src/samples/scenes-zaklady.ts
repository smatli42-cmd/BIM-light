// Scény základů (návrh základů, etapy Z1 a Z2): dům bez základů na zkoušku Založit pod stěnami, týž dům založený
// s řezem obvodem a půdorysem základů, a s patkami pergoly. Data vymyšlená, jen příkazy.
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

/** Pergola před domem: dva sloupky s patním plechem 60 mm nad patkou, vaznice a krokve se neřeší. */
export function pergola(c: SampleContext): readonly string[] {
  const [typeId = ''] = c.run('beamType.create', {
    name: 'Pergola 140 × 140',
    width: 140,
    height: 140,
    role: 'post',
  });
  return [2850, 6350].map((x) => {
    const at = { x, y: -3215 };
    const [postId = ''] = c.run('beam.create', {
      ...{ storeyId: c.storeyId, role: 'post', typeId },
      ...{ start: { ...at, z: -240 }, end: { ...at, z: 2300 }, vAlign: 'center', hAlign: 'center' },
    });
    c.run('footing.create', { postId, typeId: 'pad-500', top: { at: 'level', offset: -300 } });
    return postId;
  });
}

/** Venkovní schodiště s patkou pod nástupem a pod sloupkem podesty: jeho patky jsou i v základech. */
function gardenStair(c: SampleContext): void {
  c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [typeId] = c.run('stairType.create', { from: 'bocni-schodnice' });
  const [stairId] = c.run('stair.createPreset', {
    ...{ storeyId: c.storeyId, shape: 'L-landing', origin: vec(13200, 500), direction: 90, turn: 'right' },
    ...{ typeId, width: 900, baseOffset: -300, railings: 'none' },
    startFooting: { length: 1100, width: 500, height: 800 },
  });
  c.run('stair.addSupport', { stairId, bottomOffset: -300, footing: true });
}

export const FOUNDATION_PADS: Sample = {
  key: 'zaklady-patky',
  title: 'Základy: patky, zídka a schodiště',
  description:
    'Založený dům s pergolou na dvou patkách P1, pasem pod zahradní zídku kresleným čarou a venkovním schodištěm ' +
    'na patkách. Otevři Obsah › Pohledy › Základy: vyber patku a táhni roh, změní se obě. V 1.NP posuň sloupek ' +
    'pergoly, patka jde s ním. Výkaz základů má patky pergoly i schodiště po jednom řádku.',
  kind: 'scena',
  date: '2026-12-24',
  build(c) {
    founded(c);
    pergola(c);
    const wall = [vec(-4200, 5200), vec(-4200, -4200), vec(-600, -4200)];
    wall.slice(1).forEach((end, i) =>
      c.run('footing.create', {
        ...{ storeyId: c.storeyId, typeId: 'strip-400', width: 300, bottom: -1100 },
        path: { kind: 'line', start: wall[i], end },
      }),
    );
    gardenStair(c);
    c.run('schedule.create', { source: 'footings', name: 'Výkaz základů' });
  },
};

export const FOUNDATION_STEPS: Sample = {
  key: 'zaklady-odskoky',
  title: 'Základy: odskoky a prostupy',
  description:
    'Založený dům ve svahu. Obsah › Pohledy › Základy: východní pas má dva odskoky po 500, středním a západním ' +
    'vedou prostupy PR1 a PR2. Vyber východní pas a v info boxu klikni na Rozvinutý pas – svislou hranu odskoku ' +
    'táhni, výška jde po 250. Nový prostup: paleta Základy › Prostup základem.',
  kind: 'scena',
  date: '2026-12-25',
  build(c) {
    const [, east = '', , west = '', middle = ''] = founded(c);
    for (const at of [1600, 5200]) c.run('footing.addStep', { footingId: east, at, drop: 500 });
    c.run('footing.addOpening', {
      ...{ footingId: middle, at: 9165, width: 250, height: 250, bottom: -1150 },
      ...{ name: 'kanalizace DN 125', discipline: 'ZTI' },
    });
    c.run('footing.addOpening', {
      ...{ footingId: west, at: 7065, width: 300, height: 150, bottom: -700 },
      name: 'voda, elektro',
    });
  },
};
