// Testovací scény etapy K5 – výkres schodiště (navrh-schodiste-ai-2 tabulka etap K5, část 5.1): kóty schodiště
// v půdorysu (stair.dimension) a řez schodištěm (stair.section) s výškovými kótami podest, světlými výškami,
// popisem ramen a zakrytými hranami; točité celé v pohledu. Jen příkazy z registru, data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import { mapZones, type StairZone } from '../stair/footprint.ts';
import { rect } from './scene-helpers.ts';
import { Z1_ZONES } from './stair-z1.ts';
import type { Sample, SampleContext } from './types.ts';

const at = (zones: readonly StairZone[], d: Vec2) => mapZones(zones, (p) => vec(p.x + d.x, p.y + d.y));

/** Místnost 6 × 4 m, 1.NP 3100, 2.NP se ŽB stropem 250; Z1 s ŽB deskou a dřevěným obkladem. */
function z1Room(c: SampleContext): string {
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
  c.run('stair.setAssembly', { stairId: id, from: 'zb-deska-obklad' });
  return id;
}

export const STAIR_DRAWING_SCENE: Sample = {
  key: 'schodiste-vykres',
  title: 'Schodiště K5a – kóty v půdorysu a řez schodištěm',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Zkušební schodiště Z1 (ŽB deska s dřevěným obkladem) okótované a s řezem pro DPS. Zkus: 1) Půdorys 1.NP: ' +
    'řada podél ramen (délka ramene 2 200, hloubka podesty 1 100, celkem), příčná řada před nástupem (ramena ' +
    '1 000, zrcadlo 100, celkem 2 100) a výška podesty v rámečku. 2) Vyber schodiště a v info boxu › Výkres ' +
    'změň stopu (táhni konec ramene) – kóty jdou se schodištěm. Tlačítko „Okótovat schodiště“ kóty obnoví. ' +
    '3) Otevři „Řez A – schodiště“: nástupní rameno řezané se šrafou, druhé v pohledu, za řezaným ramenem ' +
    'čárkovaně; popis ramen „9 × 172,2 × 275“ podél sklonu, u podesty čistá (+1,550) a pod ní hrubá výška, ' +
    'světlá výška od podlahy a od podesty ke stropu. 4) Styl › Značka › Popis v řezu vypne popis ramen.',
  build(c) {
    const stairId = z1Room(c);
    c.run('stair.dimension', { stairId, viewId: c.viewId });
    c.run('stair.section', { stairId });
  },
};

export const STAIR_CURVED_SECTION_SCENE: Sample = {
  key: 'schodiste-rez-tocite',
  title: 'Schodiště K5a – řez točitým schodištěm: celé v pohledu',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Točité schodiště (vnitřní poloměr 400, šířka 900) a řez založený tlačítkem „Řez schodištěm“: točité se ' +
    'podle ČSN neřeže, čára řezu leží vně schodiště a celé schodiště je v pohledu (Rozhodl Code 139, 143). ' +
    'Zkus: 1) Otevři „Řez A – schodiště“ – žádná šrafa schodiště, jen pohledové hrany. 2) V půdorysu posuň čáru ' +
    'řezu přes schodiště – objeví se skutečný průřez po ploškách.',
  build(c) {
    rect(c, 'Zdivo 300', 6000, 6000);
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'curved',
      origin: vec(3000, 1500),
      direction: 90,
      turn: 'left',
      width: 900,
      radius: 400,
    });
    c.run('stair.section', { stairId });
  },
};

export const STAIR_K5A_SCENES = [STAIR_DRAWING_SCENE, STAIR_CURVED_SECTION_SCENE] as const;
