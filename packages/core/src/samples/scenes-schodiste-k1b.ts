// Testovací scény schodiště, etapa K1b (navrh-schodiste-ai-2-rozhodnuti U6 body 1, 3, 4; C1, C4): kreslení
// stopy čárou se šířkou, úchopy hranic hotového schodiště, půdorysná značka podle ČSN. Jen příkazy
// z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { drawnZones, nextFlight, type DrawnFlight, type DrawSettings } from '../stair/footprint-draw.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

/** Prostor 7,2 × 4,8 m (Zdivo 300), 2.NP se stropem. */
function hall(c: SampleContext): string {
  rect(c, 'Zdivo 300', 7200, 4800);
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  c.run('slab.create', {
    storeyId: upper,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(-150, -150), b: vec(7350, 4950) },
    topOffset: 0,
  });
  return upper;
}

/** U tak, jak ho nakreslí nástroj: čára na pravém okraji, kliky = konce ramen, druhé rameno vlevo. */
export function drawnU(origin = vec(150, 150)): ReturnType<typeof drawnZones> {
  const set: DrawSettings = { width: 1000, lineAt: 'right', landingDepth: 1000, gap: 100, corner: 'landing' };
  const fl: DrawnFlight[] = [];
  const first = origin;
  for (const c of [vec(origin.x, origin.y + 8 * 296), vec(origin.x - 2100, origin.y)]) {
    const f = nextFlight(fl[fl.length - 1] ?? null, first, c, set, fl.length ? 8 * 296 : null);
    if (f) fl.push(f);
  }
  return drawnZones(fl, 'landing');
}

export const STAIR_DRAW_SCENE: Sample = {
  key: 'schodiste-kresleni',
  title: 'Schodiště K1b – kreslení čárou: klik = konec ramene, podesta sama, náhled zbytku',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Místnost 7,2 × 4,8 m, výška podlaží 3 000 → 18 × 166,7 × 296. Vpravo stojí ' +
    'schodiště do U nakreslené nástrojem (čára na pravém okraji podél stěny, 9 + 9 výšek), vlevo je místo na kreslení. Zkus: 1) Nástroj ' +
    'Schodiště (Shift+S), Výstupní čárou. Mezerník přepíná čáru levý okraj / osa / pravý okraj. 2) Klikni ' +
    'nástup u stěny a táhni podél ní: u kurzoru „Stupně 9 / 18 · b · h · 2h + b · Délka“, konec se chytá na ' +
    'celé stupně a na líc protější stěny; zbylé stupně jsou šedě. 3) Klikni konec ramene, pak táhni zpět ' +
    'vedle – podesta se doplní sama a druhé rameno začne za ní; když jsou všechny stupně, schodiště je hotové. ' +
    'Backspace ubere rameno, Enter vytvoří dřív. 4) Vyber hotové schodiště – info box ukáže „Stopa je zadaná po zónách“.',
  build(c) {
    hall(c);
    c.run('stair.create', { storeyId: c.storeyId, footprint: drawnU(vec(7050, 150)), railings: 'none' });
  },
};

export const STAIR_GRIPS_SCENE: Sample = {
  key: 'schodiste-uchopy',
  title: 'Schodiště K1b – úpravy hranic hotového schodiště úchopy (konec ramene, okraje, obrys podesty)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Schodiště do U (9 + 9 výšek, b = 296) nakreslené nástrojem; uložená je stopa ze zón. Zkus: 1) Vyber ' +
    'schodiště – modré úchopy jsou na začátku a konci ramen, uprostřed jejich okrajů a v rozích podesty. ' +
    '2) Táhni konec prvního ramene dál: stupně se natáhnou (b roste), druhé rameno stojí a podesta dostane ' +
    'zub. Ctrl+Z vrátí jedním krokem. 3) Info box › Dělení stupňů nebo AI: b pevné (stair.setDivision ' +
    '{ going: 296 }) – teď tažení konce ramene stupně nemění a přibude vodorovný kus. 4) Táhni vnější okraj ' +
    'ramene ven – rameno se rozšíří a bok podesty s ním. 5) Táhni roh podesty – mění se jen podesta.',
  build(c) {
    hall(c);
    c.run('stair.create', { storeyId: c.storeyId, footprint: drawnU(vec(3150, 150)), railings: 'none' });
  },
};

export const STAIR_K1B_SCENES: readonly Sample[] = [STAIR_GRIPS_SCENE, STAIR_DRAW_SCENE];
