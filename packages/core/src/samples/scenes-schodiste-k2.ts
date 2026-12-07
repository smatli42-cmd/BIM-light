// Testovací scény etapy K2 – skladby a díly schodiště (navrh-schodiste-ai-2-rozhodnuti C6, C7, zkouška Z3):
// čtyři skladby vedle sebe se zakončeními a zkušební schodiště Z3 (dva ocelové pásy pod stupni, dřevěné
// stupnice bez podstupnic). Jen příkazy z registru, data vymyšlená (rozměry Z3 zvolil Code – uživatel je
// před K2 nedodal).
import { vec } from '../geometry/index.ts';
import { stairRoom } from './scenes-schodiste.ts';
import type { Sample } from './types.ts';

const FLOOR = { depth: 100 };

export const STAIR_ASSEMBLIES_SCENE: Sample = {
  key: 'schodiste-skladby',
  title: 'Schodiště K2 – čtyři skladby: ŽB deska, deska s obkladem, bočnice, dva středové pásy',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Čtyři rovná schodiště z 1.NP do 2.NP, každé jinou skladbou dílů. Zkus: 1) 3D – ŽB deska se zubatým spodkem ' +
    '(lomenice), deska s dřevěným obkladem (stupnice a podstupnice zvlášť), dvě dřevěné bočnice, dva ocelové pásy ' +
    'pod dubovými stupnicemi. 2) Řez A napříč – polohy pásů a bočnic; Řez B podél druhého schodiště – obklad na ' +
    'desce, dole uložení na nosnou desku 100 pod podlahou, nahoře ozub. 3) Vyber schodiště › Typ › Skladba: ' +
    'přepni skladbu nebo uprav díl (tloušťka, materiál, zakončení) – ostatní díly se nezmění. 4) Hrubá podrobnost ' +
    '– řez jedním obrysem, půdorys bez schodnic; střední – osy pásů čárkovaně; jemná – oba líce pásů. ' +
    "5) AI / konzole: __bim.query('stair.parts', { stairId }) – díly, objemy, délky pásů.",
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upper = Object.values(c.model.storeys).find((s) => s.name === '2.NP')?.id ?? '';
    c.run('slab.create', {
      storeyId: upper,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(-1000, -1000), b: vec(7500, 8000) },
      topOffset: 0,
    });
    const ends = {
      foot: { shape: 'horizontal', length: 300, ...FLOOR },
      head: { shape: 'notch', length: 150, ...FLOOR },
    };
    const setups: Record<string, unknown>[] = [
      { from: 'zb-deska', parts: [{ part: 'body', bottom: 'stepped', ...ends }] },
      { from: 'zb-deska-obklad', parts: [{ part: 'body', ...ends }] },
      { from: 'bocnice' },
      { from: 'stredove-pasy', parts: [{ part: 'stringer', foot: FLOOR, head: FLOOR }] },
    ];
    setups.forEach((setup, i) => {
      const [stairId] = c.run('stair.createPreset', {
        storeyId: c.storeyId,
        shape: 'straight',
        origin: vec(0, i * 2000),
        width: 1000,
      });
      c.run('stair.setAssembly', { stairId, ...setup });
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(2500, -1000), end: vec(2500, 7500), direction: 'right' });
    c.run('section.create', { start: vec(-1000, 2500), end: vec(7000, 2500), direction: 'left' });
  },
};

export const STAIR_Z3_SCENE: Sample = {
  key: 'schodiste-z3',
  title: 'Schodiště K2 – zkouška Z3: dva ocelové pásy pod stupni, dřevěné stupnice bez podstupnic',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Zkušební schodiště Z3 (rozhodnutí C5) do projektu uživatele: rovné z 1.NP do 2.NP, šířka 1000, dva ocelové ' +
    'pásy P15 × 200 odsazené 150 od okrajů, dřevěné stupnice 40 s přesahem 20 do stran, bez podstupnic; pásy dole ' +
    'i nahoře uložené na nosnou desku pod podlahou 100 (nosná na nosnou). Rozměry zvolil program – uživatel je ' +
    'pošle. Zkus: 1) 3D a Řez A podél osy – pásy pod stupnicemi, dosedací plochy dole a na stropní desce. ' +
    '2) Půdorys – pásy čárkovaně (zakryté), stupnice přesahují do stran. 3) Typ › Skladba › Ocelové pásy: ' +
    'počet 3, odsazení 100 – stupnice zůstanou. 4) Kontrola ČSN v info boxu bez nálezů.',
  build(c) {
    stairRoom(c);
    const [stairId] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(900, 900),
      width: 1000,
      railings: 'left',
    });
    c.run('stair.setAssembly', {
      stairId,
      from: 'stredove-pasy',
      parts: [
        {
          part: 'stringer',
          foot: { shape: 'horizontal', depth: 100, length: 150 },
          head: { shape: 'horizontal', depth: 100, length: 150 },
        },
        { part: 'tread', name: 'Dubové stupnice', sideOffset: -20 },
      ],
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(500, 1400), end: vec(6800, 1400), direction: 'left' });
  },
};

export const STAIR_K2_SCENES: readonly Sample[] = [STAIR_Z3_SCENE, STAIR_ASSEMBLIES_SCENE];
