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

/** U tak, jak ho nakreslí nástroj: čára na pravém okraji, kliky = konce ramen, druhé rameno vlevo (`back`
 * stupňů po 296). */
export function drawnU(origin = vec(150, 150), back = 8): ReturnType<typeof drawnZones> {
  const set: DrawSettings = { width: 1000, lineAt: 'right', landingDepth: 1000, gap: 100, corner: 'landing' };
  const fl: DrawnFlight[] = [];
  const first = origin;
  for (const c of [vec(origin.x, origin.y + 8 * 296), vec(origin.x - 2100, origin.y)]) {
    const f = nextFlight(fl[fl.length - 1] ?? null, first, c, set, fl.length ? back * 296 : null);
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

export const STAIR_SYMBOL_SCENE: Sample = {
  key: 'schodiste-u-znacka',
  title: 'Schodiště K1b – půdorysná značka podle ČSN 01 3420 (U v 1.NP a 2.NP nad sebou)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Schodišťový prostor se dvěma schodišti do U nad sebou (1.NP → 2.NP → 3.NP, 9 + 9 výšek). V 1.NP: zlom ' +
    'jednou čarou se zalomením, nad ním čerchovaně se dvěma tečkami; výstupní čára u každého ramene zvlášť ' +
    '(kroužek na nástupní hraně, šipka na výstupní), popis „9 × 166,7 × 296“ nad výstupní čarou ramene, čísla ' +
    'jen prvního a posledního stupně. Zkus: 1) Vyber schodiště – info box › Značka v půdorysu (styl pohledu): ' +
    'zlom dvojitá šikmá, popis jeden za schodiště, čísla všechna, výstupní čára i přes podestu. Mění se všechna ' +
    'schodiště v pohledech se stejným stylem. 2) Přepni na 2.NP: dolní schodiště je celé plně a bez popisu, ' +
    'horní má svůj zlom. 3) Horní schodiště má výstupní stupeň v úrovni podlahy (Dělení › Nahoře: výstupní ' +
    'stupeň): poslední hrana se nekreslí, šipka končí tam, kde se vystoupí na podlahu.',
  build(c) {
    const upper = hall(c);
    const [top = ''] = c.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    c.run('slab.create', {
      storeyId: top,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(-150, -150), b: vec(7350, 4950) },
      topOffset: 0,
    });
    c.run('stair.create', { storeyId: c.storeyId, footprint: drawnU(vec(3150, 150)), railings: 'none' });
    // Horní: druhé rameno o stupeň delší – výstupní stupeň v úrovni podlahy (8 + 9 stupnic, b = 296).
    c.run('stair.create', {
      storeyId: upper,
      footprint: drawnU(vec(3150, 446), 9),
      division: { risers: 18, top: 'flush' },
      railings: 'none',
    });
    // Střední podrobnost (popis a čísla stupňů) v pohledech všech podlaží.
    for (const v of Object.values(c.model.views)) c.run('view.setDetail', { viewId: v.id, detail: 'medium' });
  },
};

export const STAIR_RAILING_EDGES_SCENE: Sample = {
  key: 'schodiste-zabradli-okraje',
  title: 'Schodiště K1b – zábradlí a schodnice po okrajích ramen z kostry (různě široká ramena)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Ocelové schodiště s bočními schodnicemi do U: první rameno 1 000 mm, druhé 1 300 mm, podesta přes obě; ' +
    'zábradlí na obou stranách. Zábradlí i čáry schodnic vedou po skutečných okrajích každého ramene (dřív od ' +
    'osy o polovinu šířky schodiště) a mezi rameny po obrysu podesty. Třetí stupeň má vlastní výšku (výjimka ' +
    'stupně) – nášlap, schodnice i sloupek zábradlí ji znají. Zkus: 1) 3D (vpravo) – zábradlí po okrajích. ' +
    '2) Vyber schodiště a táhni vnější okraj druhého ramene – zábradlí a schodnice jdou s ním.',
  build(c) {
    hall(c);
    const pt = (x: number, y: number) => vec(x, y);
    const [x, y] = [2150, 150];
    const footprint = [
      { kind: 'flight', left: [pt(x, y), pt(x, y + 2368)], right: [pt(x + 1000, y), pt(x + 1000, y + 2368)] },
      {
        kind: 'landing',
        outline: [
          pt(x - 1400, y + 2368),
          pt(x + 1000, y + 2368),
          pt(x + 1000, y + 3368),
          pt(x - 1400, y + 3368),
        ],
      },
      {
        kind: 'flight',
        left: [pt(x - 100, y + 2368), pt(x - 100, y)],
        right: [pt(x - 1400, y + 2368), pt(x - 1400, y)],
      },
    ];
    const [typeId] = c.run('stairType.create', { from: 'bocni-schodnice' });
    const [id = ''] = c.run('stair.create', { storeyId: c.storeyId, footprint, typeId, railings: 'none' });
    c.run('stair.setStep', { stairId: id, step: 3, level: 520 });
    c.run('railing.createOnStair', { stairId: id, side: 'both' });
  },
};

export const STAIR_K1B_SCENES: readonly Sample[] = [
  STAIR_RAILING_EDGES_SCENE,
  STAIR_SYMBOL_SCENE,
  STAIR_GRIPS_SCENE,
  STAIR_DRAW_SCENE,
];
