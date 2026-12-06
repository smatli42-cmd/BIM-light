// Testovací scény nového pojetí schodišť, etapa K1a (navrh-schodiste-ai-2-rozhodnuti U6 body 2 a 4, C2, C5):
// zkušební schodiště Z1 po zónách (stopa → kostra), totéž se špendlíkem „podesta na +1,400“ (nálezy kontroly
// s opravami) a zaměřené stávající schodiště mimo normu (vlastní výšky stupňů, sada pravidel, která nic
// nehlásí). Jen příkazy z registru, data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import { mapZones, type StairZone } from '../stair/footprint.ts';
import { rect } from './scene-helpers.ts';
import { Z1_ZONES } from './stair-z1.ts';
import type { Sample, SampleContext } from './types.ts';

const at = (zones: readonly StairZone[], d: Vec2) => mapZones(zones, (p) => vec(p.x + d.x, p.y + d.y));

/** Místnost 6 × 4 m, 1.NP vysoké 3100, 2.NP se ŽB stropem; Z1 po zónách uvnitř. Vrátí id schodiště. */
function z1(c: SampleContext): string {
  rect(c, 'Zdivo 300', 6000, 4000);
  c.run('storey.update', { storeyId: c.storeyId, height: 3100 });
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  c.run('slab.create', {
    storeyId: upper,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(0, 0), b: vec(6000, 4000) },
    topOffset: 0,
  });
  const [id = ''] = c.run('stair.create', {
    storeyId: c.storeyId,
    footprint: at(Z1_ZONES as unknown as StairZone[], vec(1200, 900)),
    division: { risers: 18 },
    railings: 'left',
  });
  return id;
}

const Z1_TEXT =
  'Zkušební schodiště Z1: dvouramenné železobetonové s mezipodestou, výška 3 100, 18 × 172,2 × 275, šířka ' +
  'ramene 1 000, zrcadlo 100. Uložená je stopa ze zón (rameno = levý a pravý okraj, podesta = obrys) a pravidla ' +
  'dělení; stupně z nich počítá program.';

export const STAIR_Z1_SCENE: Sample = {
  key: 'schodiste-z1',
  title: 'Schodiště K1a – stopa ze zón a kostra: Z1 dvouramenné s mezipodestou',
  kind: 'scena',
  date: '2026-12-06',
  description:
    `${Z1_TEXT} Zkus: 1) Vyber schodiště – info box › Dělení stupňů: „Výšek: 9 + 9 = 18“, u každého ramene ` +
    'n × h × b. 2) Do „Počet výšek (špendlík)“ u ramene 1 napiš 10 – stopa se nepohne, ramena mají 10 + 8 ' +
    'výšek a Kontrola dole ukáže, co nevyšlo, s tlačítky oprav (např. „rameno 1 prodloužit o …“). Klikni na ' +
    "opravu, nebo pole vymaž (prázdné = dopočítat). 3) Konzole: __bim.query('stair.get', { stairId }) – " +
    "záměr (zóny, dělení) a kostra; __bim.query('stair.check', {}) – jen nálezy s opravami. 4) Řez, 3D a " +
    'otvor ve stropě se počítají z téže kostry. Nástroj na kreslení a úchopy okrajů zón přijdou v K1b.',
  build(c) {
    z1(c);
  },
};

export const STAIR_PIN_SCENE: Sample = {
  key: 'schodiste-spendlik',
  title: 'Schodiště K1a – špendlík „podesta na +1,400“: nálezy kontroly s opravami',
  kind: 'scena',
  date: '2026-12-06',
  description:
    'Schodiště Z1 se špendlíkem výšky mezipodesty 1 400 mm nad nástupem. Špendlík platí přesně a stopa se ' +
    'sama neposouvá: ramena mají 8 + 10 výšek, výšky stupňů 175 a 170 mm a šířky 314 a 244 mm. Zkus: 1) Vyber ' +
    'schodiště – Kontrola dole hlásí 2h + b, šířku stupně, nestejná ramena a nestejné výšky; u nálezů jsou ' +
    'tlačítka oprav. 2) Klikni „podestu 1 dát na 1377,8 mm nad nástupem“ – výšky se srovnají; pak „rameno 1 ' +
    'zkrátit“ a „rameno 2 prodloužit“ – stupně vyjdou stejné a nálezy zmizí. Každá oprava je jeden krok Zpět. ' +
    '3) Info box › Dělení stupňů › Podesta 1: pole vymaž – špendlík se zruší a jádro vrátí 9 + 9.',
  build(c) {
    const stairId = z1(c);
    c.run('stair.setDivision', { stairId, landingLevels: [{ landing: 1, level: 1400 }] });
  },
};

/** Zaměřené úrovně nášlapů nad nástupem (mm) – staré schodiště s nestejnými výškami kolem 205 mm. */
const MEASURED = [200, 410, 615, 820, 1030, 1235, 1440, 1650, 1850] as const;

/** Přímé rameno 900 × 2160 (9 stupnic po 240) od bodu o, 10 výšek na 2 050 mm; vlastní výšky stupňů. */
function measured(c: SampleContext, o: Vec2, typeId: string | undefined): string {
  const [id = ''] = c.run('stair.create', {
    storeyId: c.storeyId,
    footprint: [
      {
        kind: 'flight',
        left: [vec(o.x, o.y + 900), vec(o.x + 2160, o.y + 900)],
        right: [vec(o.x, o.y), vec(o.x + 2160, o.y)],
      },
    ],
    height: 2050,
    division: { risers: 10 },
    status: 'existing',
    ...(typeId ? { typeId } : {}),
  });
  MEASURED.forEach((level, i) => c.run('stair.setStep', { stairId: id, step: i + 1, level }));
  return id;
}

export const STAIR_EXISTING_SCENE: Sample = {
  key: 'schodiste-stavajici',
  title: 'Schodiště K1a – zaměřené stávající schodiště mimo normu (vlastní výšky stupňů)',
  kind: 'scena',
  date: '2026-12-06',
  description:
    'Dvě stejná stará schodiště: 10 výšek na 2 050 mm, každý stupeň má vlastní zaměřenou výšku (200–215 mm), ' +
    'šířka stupně 240. Horní má typ se sadou pravidel „Stávající schodiště (bez kontrol)“, dolní běžnou sadu. ' +
    'Zkus: 1) Vyber horní – Kontrola nic nehlásí, schodiště jde nakreslit tak, jak je. 2) Vyber dolní – ' +
    'kontrola upozorní (výška stupně, 2h + b, sklon, nestejné výšky), ale nic nebrání. 3) Konzole: ' +
    "__bim.query('stair.get', { stairId, detail: 'steps' }) – výška každého stupně; " +
    "__bim.run('stair.setStep', { stairId, step: 3, level: 600 }) – přepíše úroveň třetího nášlapu, " +
    'level: null výjimku zruší. 4) Řez A: nestejné výšky jsou vidět.',
  build(c) {
    const [quiet] = c.run('stairType.create', {});
    const silent = Object.values(c.model.stairRules).find((r) => r.silent);
    if (quiet && silent)
      c.run('stairType.update', { typeId: quiet, name: 'Stávající schodiště', rulesId: silent.id });
    // Stará zeď, podél které obě schodiště vedou.
    c.line(vec(-600, 3050), vec(3200, 3050), { status: 'existing' });
    measured(c, vec(0, 2000), quiet);
    measured(c, vec(0, 0), undefined);
    c.run('section.create', { start: vec(-500, 2450), end: vec(3000, 2450), direction: 'left' });
  },
};

export const STAIR_FOOTPRINT_SCENES: readonly Sample[] = [
  STAIR_Z1_SCENE,
  STAIR_PIN_SCENE,
  STAIR_EXISTING_SCENE,
];
