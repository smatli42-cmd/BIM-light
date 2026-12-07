// Testovací scéna schodiště, etapa K1c (navrh-schodiste-2 část 2.4 bod 3, doplněk E8; ČSN 73 4130): zabíhavé
// stupně ve stopě po zónách – do L a do U přepnuté z podesty (stair.setFootprint › turn), L se zkoseným
// vnějším rohem (okraje s různým počtem lomů) a stísněné L s úzkým kosým stupněm a nálezem s opravami.
// Jen příkazy z registru, data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { StairZone } from '../stair/footprint.ts';
import type { Sample, SampleContext } from './types.ts';

const fl = (left: Vec2[], right: Vec2[]): StairZone => ({ kind: 'flight', left, right, risers: null });
const land = (outline: Vec2[]): StairZone => ({ kind: 'landing', outline, level: null });

/** L doleva s podestou: rameno po x délky a, čtverec w × w, rameno po y délky b. */
function zonesL(x: number, w: number, a: number, b: number): StairZone[] {
  const h = w / 2;
  return [
    fl([vec(x, h), vec(x + a, h)], [vec(x, -h), vec(x + a, -h)]),
    land([vec(x + a, -h), vec(x + a + w, -h), vec(x + a + w, h), vec(x + a, h)]),
    fl([vec(x + a, h), vec(x + a, h + b)], [vec(x + a + w, h), vec(x + a + w, h + b)]),
  ];
}

/** U doleva se zrcadlem 200: ramena 2 700, podesta přes obě ramena. */
function zonesU(x: number): StairZone[] {
  return [
    fl([vec(x, 500), vec(x + 2700, 500)], [vec(x, -500), vec(x + 2700, -500)]),
    land([vec(x + 2700, -500), vec(x + 3700, -500), vec(x + 3700, 1700), vec(x + 2700, 1700)]),
    fl([vec(x + 2700, 700), vec(x, 700)], [vec(x + 2700, 1700), vec(x, 1700)]),
  ];
}

/** Schodiště se stopou po zónách a lomem 1 přepnutým na zabíhavé stupně. */
function winders(c: SampleContext, zones: StairZone[]) {
  const [id] = c.run('stair.create', { storeyId: c.storeyId, footprint: zones, railings: 'both' });
  c.run('stair.setFootprint', { stairId: id, turn: 1, as: 'winders' });
}

export const STAIR_WINDER_ZONES_SCENE: Sample = {
  key: 'schodiste-zabihave-zony',
  title: 'Schodiště K1c – zabíhavé stupně ze dvou okrajů: L, U, zkosený roh, úzký stupeň s nálezem',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Čtyři schodiště z 1.NP do 2.NP se stopou po zónách: do L a do U se zabíhavými stupni (přepnuté z podesty), ' +
    'L se zkoseným vnějším rohem (okraje s různým počtem lomů) a stísněné L šířky 1 200 s úzkým kosým stupněm. ' +
    'Výstupní čára leží od vnějšího okraje podle ČSN (300 / 400 / třetina), v lomu je oblouk a b se měří po ' +
    'tětivě. Zkus: 1) Půdorys 1.NP – kosé hrany jdou přes body výstupní čáry, zábradlí sleduje vnější roh. ' +
    '2) Vyber L vlevo – ve Stopě přepni Lom 1 na Podestu a zpět (jeden krok Zpět). 3) Vyber stísněné L vpravo – ' +
    'Kontrola ČSN hlásí nejužší zabíhavý stupeň pod 130 a nabízí opravy: podesta v lomu, nebo metoda rozvinutí. ' +
    '4) Nástroj Schodiště › V zalomení: Zabíhavé stupně – nakresli U (klik, konec ramene, klik zpět vedle).',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    // Stěna za nástupy schodišť.
    c.line(vec(-1000, -1000), vec(19500, -1000));
    winders(c, zonesL(0, 1000, 2500, 2000));
    winders(c, zonesU(5000));
    c.run('stair.create', {
      storeyId: c.storeyId,
      footprint: [
        fl(
          [vec(10000, 500), vec(12500, 500), vec(12500, 3000)],
          [vec(10000, -500), vec(13000, -500), vec(13500, 0), vec(13500, 3000)],
        ),
      ],
      railings: 'both',
    });
    winders(c, zonesL(15500, 1200, 1500, 1300));
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(-1000, 0), end: vec(19500, 0), direction: 'left' });
  },
};

export const STAIR_K1C_SYMBOL_SCENE: Sample = {
  key: 'schodiste-pulkrouzek-cisla',
  title: 'Schodiště K1c – půlkroužek výstupní čáry a čísla stupňů průběžně přes podlaží (U nad sebou)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Dvě stejná schodiště do U nad sebou (1.NP → 2.NP → 3.NP). Zkus: 1) Přepni na 2.NP: dolní schodiště je ' +
    'celé plně a nástup jeho prvního ramene leží přesně pod hranou podlahy – výstupní čára začíná ' +
    'půlkroužkem (ČSN 01 3420). 2) Čísla stupňů horního schodiště navazují na dolní (od 19), jak ' +
    'chce ČSN – průběžně od nejnižšího podlaží. 3) Vyber schodiště – info box › Značka v půdorysu › ' +
    'Číslování: „každé schodiště od 1“ (platí pro styl pohledu). 4) Vyber první rameno a táhni úchop ' +
    'začátku druhého ramene do podesty – podesta dostane zub, první rameno stojí; Ctrl+Z vrátí.',
  build(c) {
    const [second = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    c.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    c.line(vec(-1000, -1000), vec(5000, -1000));
    for (const storeyId of [c.storeyId, second])
      c.run('stair.create', { storeyId, footprint: zonesU(0), railings: 'none' });
    for (const v of Object.values(c.model.views)) c.run('view.setDetail', { viewId: v.id, detail: 'medium' });
  },
};
