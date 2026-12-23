// Testovací scény etapy K5 – výkres schodiště (navrh-schodiste-ai-2 tabulka etap K5, část 5.1): kóty schodiště
// v půdorysu (stair.dimension) a řez schodištěm (stair.section) s výškovými kótami podest, světlými výškami,
// popisem ramen a zakrytými hranami; točité celé v pohledu. K5b: ruční úprava zlomu a popisu, podlaží nad
// od zlomu, detaily nástupu a výstupu, výpisy schodišť a dílů. Jen příkazy z registru, data vymyšlená.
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

export const STAIR_MARK_SCENE: Sample = {
  key: 'schodiste-znacka-uprava',
  title: 'Schodiště K5b – ruční úprava zlomu a popisu, podlaží nad od zlomu',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Schodiště Z1 se zlomem posunutým na 5. stupeň a popisem druhého ramene odsunutým od zdi; styl kreslí ' +
    'v podlaží nad jen část od zlomu výš (E11, E12). Zkus: 1) Vyber schodiště a táhni popis ramene nebo čáru ' +
    'zlomu – zlom skáče po stupních. 2) Info box › Úprava značky: natočení zlomu a popisu, Zamknout (táhnout ' +
    'ani měnit pak nejde), Obnovit výchozí. 3) Přepni na 2.NP – je vidět jen část nad zlomem se zlomem; ' +
    'Značka schodiště › Podlaží nad › celé schodiště vrátí celé.',
  build(c) {
    const stairId = z1Room(c);
    c.run('view.setDetail', { viewId: c.viewId, detail: 'medium' });
    c.run('stair.setPlanMark', { stairId, breakStep: 5, label: { run: 1, across: 250 } });
    const styleId = c.model.views[c.viewId]?.styleId;
    if (styleId) {
      const items = { 'stair.upper': { options: { extent: 'fromBreak' } } };
      c.run('display.setItems', { styleId, items });
    }
  },
};

export const STAIR_DETAILS_SCENE: Sample = {
  key: 'schodiste-detaily',
  title: 'Schodiště K5b – detaily nástupu a výstupu, výpis schodišť a dílů',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Schodiště Z1 (ŽB deska s dřevěným obkladem) s detaily nástupu a výstupu 1 : 20 a výpisy obecnými výkazy ' +
    '(základ 8). Zkus: 1) Obsah › Řezy › „detail nástupu“ – podlaha před nástupem, první tři stupně se všemi ' +
    'díly skladby; „detail výstupu“ – poslední stupně a napojení na strop. 2) Obsah › Výkazy › Výpis schodišť ' +
    '(n × h × b, sklon, šířka, výška) a Výpis dílů schodiště (díly skladby, kusy, objem). 3) Změň počet výšek ' +
    'v info boxu – výpisy i detaily se přepočítají.',
  build(c) {
    const stairId = z1Room(c);
    c.run('stair.details', { stairId });
    c.run('schedule.create', { source: 'stairs', name: 'Výpis schodišť' });
    c.run('schedule.create', { source: 'stair-parts', name: 'Výpis dílů schodiště' });
  },
};

export const STAIR_K5A_SCENES = [STAIR_DRAWING_SCENE, STAIR_CURVED_SECTION_SCENE] as const;
export const STAIR_K5B_SCENES = [STAIR_DETAILS_SCENE, STAIR_MARK_SCENE] as const;
