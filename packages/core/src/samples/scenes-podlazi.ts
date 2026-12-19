// Testovací scéna k připomínce uživatele 2026-12-01 (v programu chybělo vytvoření podlaží): správa podlaží
// jako v Archicadu – 1.PP vložené pod přízemí, 1.NP se stěnami a místností, Podkroví s ručním názvem,
// poloha projektu (±0,000 = 245,500 m Bpv) a řez se čarami úrovní. Vymyšlený domek. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

export const STOREYS_SCENE: Sample = {
  key: 'podlazi',
  title: 'Správa podlaží (Nastavení podlaží)',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Domek s 1.PP, 1.NP a Podkrovím. Zkus: Nastavení ▸ Nastavení podlaží… (nebo ⚙ u Podlaží v Obsahu, pravý ' +
    'klik na podlaží): vyber 1.NP a Vložit nad – vznikne 2.NP, Podkroví vyjede o 3000 výš a zůstane mu název; ' +
    'Vložit pod u 1.PP přidá 2.PP dolů. Duplikovat u 1.NP zkopíruje stěny, okno a místnost na nové podlaží. ' +
    'Smazat prázdné podlaží: podlaží nad ním sjedou dolů a čísla se přečíslují. Název, úroveň a výška se ' +
    'píšou do tabulky (Enter), sloupec Bpv ukáže nadmořskou výšku. V Obsahu dvojklik na podlaží přejmenuje. ' +
    'Řez A: modré úrovně – táhni název nahoru / dolů (úroveň podlaží), dvojklik na název přejmenuje. ' +
    'Ctrl+Z vrátí.',
  build: (c) => storeyHouse(c),
};

/** Domek se třemi podlažími, polohou projektu a řezem A (sdílí scény podlazi a urovne). */
function storeyHouse(c: SampleContext) {
  c.run('project.setGeoreference', {
    sjtskY: 740000,
    sjtskX: 1040000,
    rotationDeg: 0,
    elevationBpv: 245.5,
  });
  const [pp] = c.run('storey.insert', { storeyId: c.storeyId, where: 'below', height: 2700 });
  const [attic] = c.run('storey.insert', {
    storeyId: c.storeyId,
    where: 'above',
    name: 'Podkroví',
    height: 2800,
  });
  const points = [vec(0, 0), vec(9000, 0), vec(9000, 7000), vec(0, 7000)];
  const walls = (storeyId: string | undefined, value: number) =>
    storeyId
      ? c.run('wall.chain', {
          storeyId,
          typeId: c.type('Zdivo 300'),
          points,
          closed: true,
          height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value } },
        })
      : [];
  walls(pp, 2700);
  const [south] = walls(c.storeyId, 3000);
  walls(attic, 1200);
  if (south) c.run('opening.create', { wallId: south, offset: 3000, width: 1500, height: 1500, sill: 900 });
  c.run('room.create', { storeyId: c.storeyId, point: vec(4500, 3500), name: 'Obývací pokoj' });
  c.run('section.create', { start: vec(4500, -2000), end: vec(4500, 9000) });
}

// Akceptační list úrovní 2026-12-19 (připomínka uživatele: výšky podlaží v pohledech jako v Revitu).
export const LEVELS_SCENE: Sample = {
  key: 'urovne',
  title: 'Úrovně podlaží v pohledech a řezech',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Domek s 1.PP, 1.NP a Podkrovím, řez A a čtyři pohledy. Úrovně podlaží jsou modré pomocné značky jen ' +
    'na obrazovce (do tisku nejdou): čárkovaná čára a na obou koncích šipka s odkazovou čarou, název a výška. ' +
    'Zkus: otevři Jižní pohled; chyť šipku na konci a táhni do strany – konec čáry jde s ní (každý zvlášť). ' +
    'Název táhni nahoru / dolů = úroveň podlaží po 10 mm, klik na výšku ji dá přepsat, dvojklik na název ' +
    'přejmenuje. V Nastavení podlaží změň výšku 1.NP na 3300 – Podkroví vyjede výš. Ctrl+Z vrátí.',
  build(c) {
    storeyHouse(c);
    c.run('elevation.create', {});
  },
};
