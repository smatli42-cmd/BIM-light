// Testovací scéna tvarů dílů vlastních šablon PS3 (docs/navrh-p2b-sablony.md 4.2, 8; navrh-jednotny-predmet
// PS3): kulatý stůl z válců, křeslo s boky z vytaženého obrysu, stolek s nohami z trubky knihovny po dráze;
// průchodka (výřez kruh) a vanička (výřez osmiboký obrys) v pracovní desce; PS4 řez a pohled předměty.
// Jen příkazy, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import { ARMCHAIR, GROMMET, OCTAGON_TRAY, ROUND_TABLE, tubeTable } from './item-template-shapes.ts';
import type { Sample, SampleContext } from './types.ts';

/** Dvě skříňky u horní stěny, pracovní deska a v ní průchodka a vanička z vlastních šablon. */
function worktopCuts(c: SampleContext) {
  const p = (x: number) => vec(x, 2800);
  const wall = wallNear(c.model, c.storeyId, p(900), 1000);
  if (!wall) throw new Error('Scéna tvary: chybí stěna u skříněk');
  const box = { width: 600, height: 870, depth: 600, plinth: 100 };
  const cabs = [900, 1500].map((x) => c.run('cabinet.create', { wallId: wall.id, point: p(x), ...box })[0]);
  const [wt] = c.run('worktop.create', { cabinetIds: cabs });
  const on = (x: number) => ({
    storeyId: c.storeyId,
    point: vec(x, 2900),
    mount: { kind: 'face', host: { worktop: wt } },
  });
  const [g] = c.run('itemTemplate.create', { definition: GROMMET });
  const [t] = c.run('itemTemplate.create', { definition: OCTAGON_TRAY });
  c.run('item.place', { template: g, ...on(700) });
  c.run('item.place', { template: t, ...on(1400) });
}

/** PS4: řez středem stolu, křesla a stolku (proříznuté díly) a pohled zepředu (jen dohled). */
function sectionAndView(c: SampleContext) {
  // Předměty stojí předním lícem na y = 1100, hloubka jde k menšímu y: řez vede jejich středy.
  c.run('section.create', {
    start: vec(-500, 700),
    end: vec(4700, 700),
    direction: 'left',
    kind: 'section',
    name: 'Řez předměty ze šablon',
  });
  c.run('section.create', {
    start: vec(4000, 1600),
    end: vec(200, 1600),
    direction: 'left',
    kind: 'elevation',
    name: 'Pohled na předměty ze šablon',
  });
}

export const TEMPLATE_SHAPES_SCENE: Sample = {
  key: 'sablony-tvary',
  title: 'Tvary dílů vlastní šablony PS3 – válec, vytažený obrys, trubka po dráze, výřez kruh a obrys',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Šablony předmětů zadané daty s tvary dílů: kulatý stůl (deska a noha jsou válce), křeslo s boky ' +
    'z vytaženého obrysu ve tvaru L, stolek s nohami z trubky ø 25 z knihovny profilů vedenými po dráze. ' +
    'V pracovní desce průchodka (díl výřez válec = kruhový otvor) a vanička (výřez osmiboký obrys). Zkus: ' +
    'klikni na stůl a změň průměr; u křesla výšku – bok se natáhne; ve 3D jsou válce a trubky, v desce otvory. ' +
    'PS4: půdorys kreslí skutečné díly (hrubě obrys, středně hrany dílů, jemně i nohy pod deskou čárkovaně – ' +
    'přepni podrobnost); Řez předměty ze šablon ukáže proříznuté díly, Pohled na předměty jen dohled.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
      closed: true,
    });
    const [round] = c.run('itemTemplate.create', { definition: ROUND_TABLE });
    c.run('item.place', { template: round, storeyId: c.storeyId, point: vec(1000, 1100) });
    const [chair] = c.run('itemTemplate.create', { definition: ARMCHAIR });
    c.run('item.place', { template: chair, storeyId: c.storeyId, point: vec(2300, 1100) });
    const [tube] = c.run('profile.create', { template: 'tube-25' });
    const [tt] = c.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    c.run('item.place', { template: tt, storeyId: c.storeyId, point: vec(3400, 1100) });
    worktopCuts(c);
    sectionAndView(c);
  },
};
