// Testovací scéna atypu A2 (navrh-atyp-nabytek-2 kap. 5, STAV-nabytek-atyp.md): šatna A21 se dvěma pevnými
// tyčemi (osa 1 000 a 2 000 nad podlahou) s řídicí kótou k ose horní a výsuvnou tyčí v druhé přihrádce;
// skříň A22 s přihrádkami 600 + 400 a nezávislými čely – tři stejná dvířka nahoře (hláška pant na příčce
// chybí) a zásuvky dole přes obě přihrádky; šatna A23 s tyčemi různých profilů (skutečný tvar tyče). Jen příkazy z registru.
import { laidSpaces } from '../cabinet/spaces.ts';
import { houseAtypDim } from './scenes-atyp-a1.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Šatna 1 054 × 2 236 × 600, bez soklu, přihrádky 600 + 400 (světlost). */
function wardrobe(c: SampleContext, x: number, mark: string, name: string, doors: 0 | 1, y = 2400): Id {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(x, y),
    ...{ width: 1054, height: 2236, depth: 600, plinth: 0, shelves: 0, doors },
    mark,
    name,
  });
  const cid = id as Id;
  c.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  c.run('cabinet.setSpaceSize', { cabinetId: cid, path: [0], size: 600 });
  return cid;
}

/** A21: dvě pevné tyče vlevo, kóta od spodku k ose horní, výsuvná tyč vpravo. */
function rails(c: SampleContext) {
  const cid = wardrobe(c, 0, 'A21', 'Šatna – tyče', 0);
  c.run('cabinet.setRails', {
    cabinetId: cid,
    path: [0],
    rails: [
      { kind: 'fixed', floor: 1000 },
      { kind: 'fixed', floor: 2000 },
    ],
  });
  c.run('cabinet.setRails', { cabinetId: cid, path: [1], rails: [{ kind: 'pullout' }] });
  c.run('cabinet.addDim', {
    cabinetId: cid,
    view: 'front',
    points: [vec(300, 0), vec(300, 1000), vec(300, 2000)],
    offset: -500,
    anchors: [
      null,
      { board: 'rail:0:t1', edge: 'z0', axis: true },
      { board: 'rail:0:t2', edge: 'z0', axis: true },
    ],
  });
}

/** A22: nezávislá čela – tři dvířka nahoře přes příčku, zásuvky dole přes obě přihrádky. */
function fronts(c: SampleContext) {
  const cid = wardrobe(c, 1600, 'A22', 'Skříň – nezávislá čela', 1);
  c.run('cabinet.setSpace', { cabinetId: cid, path: [0], shelves: 3 });
  c.run('cabinet.setSpace', { cabinetId: cid, path: [1], shelves: 3 });
  c.run('cabinet.setFrontsIndependent', { cabinetId: cid, on: true });
  c.run('cabinet.mergeFront', { cabinetId: cid, path: [0] });
  c.run('cabinet.splitFront', { cabinetId: cid, path: [], dir: 'rows' });
  c.run('cabinet.setFrontSize', { cabinetId: cid, path: [1], size: 600 });
  c.run('cabinet.splitFront', { cabinetId: cid, path: [0], dir: 'cols', count: 3 });
  c.run('cabinet.setFront', { cabinetId: cid, path: [0, 2], hinge: 'right' });
  c.run('cabinet.setFront', { cabinetId: cid, path: [1], front: 'drawers', drawers: 3 });
  c.run('cabinet.setFront', {
    cabinetId: cid,
    path: [1],
    handle: { template: 'handleBar', params: { length: 320 } },
  });
}

/** A23: tvar tyče podle profilu – vlevo oválná (výchozí) a kruhová, vpravo výsuvná a dutý jekl. */
function shapes(c: SampleContext) {
  const cid = wardrobe(c, 0, 'A23', 'Šatna – profily tyčí', 0, 1100);
  const [round] = c.run('profile.create', { form: 'round', dims: { d: 25 }, name: 'Tyč kruhová 25' });
  const [rhs] = c.run('profile.create', { form: 'rhs', dims: { b: 20, h: 40, t: 2 }, name: 'Jekl 20 × 40' });
  c.run('cabinet.setRails', {
    cabinetId: cid,
    path: [0],
    rails: [
      { kind: 'fixed', floor: 2000 },
      { kind: 'fixed', floor: 1000, profileId: round },
    ],
  });
  c.run('cabinet.setRails', {
    cabinetId: cid,
    path: [1],
    rails: [{ kind: 'pullout' }, { kind: 'fixed', floor: 1000, profileId: rhs }],
  });
}

export const ATYP_A2_SCENE: Sample = {
  key: 'atyp-a2',
  title: 'Atyp A2 – šatní tyče (víc v přihrádce, výsuvná) a nezávislá čela',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Šatna A21: vlevo dvě pevné tyče s osou 1 000 a 2 000 nad podlahou a řídicí kóta k jejich osám, vpravo ' +
    'výsuvná tyč pod horní deskou. Skříň A22: přihrádky 600 + 400 a nezávislá čela – nahoře tři stejná ' +
    'dvířka přes příčku (hláška pant na příčce chybí), dole zásuvky přes obě přihrádky. Šatna A23 vpředu: tyče ' +
    'podle profilu – ovál, kruh 25, dutý jekl 20 × 40 a výsuvná; v editoru přepni na Řez, vyber tyč › Upravit ' +
    'profil…. Zkus: vyber' +
    '  skříň › Upravit v editoru. Táhni tyč nahoru a dolů (po 10 mm, přichytí se ' +
    'k 1 700 / 2 000 nad podlahou), přepiš číslo kóty k ose tyče, vyber tyč a změň výšku nebo druh. Vyber ' +
    'přihrádku › + Pevná tyč / + Výsuvná tyč. U A22 vyber dvířka: čelo, pant, druh pantu, úchytka, ' +
    'prosklení, rozdělit / sloučit, šířka; táhni hranu dvířek – posune se spára, příčka stojí. Bez výběru ' +
    'přepínač Čela nezávisle na přihrádkách (vypnutí se zeptá).',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-300, -300), vec(3200, -300), vec(3200, 3300), vec(-300, 3300)],
      closed: true,
    });
    rails(c);
    fronts(c);
    shapes(c);
  },
};

/** Ukázkový dům: šatní skříň A1 – dvě pevné tyče nad sebou v nejvyšší přihrádce (dvě řady ramínek, A2). */
export function houseAtypRails(c: SampleContext) {
  const cab = Object.values(c.model.cabinets ?? {}).find((x) => x.mark === 'A1');
  const h = (r: { z0: number; z1: number }) => r.z1 - r.z0;
  const sp = cab && [...laidSpaces(cab).spaces].sort((a, b) => h(b.rect) - h(a.rect))[0];
  if (!cab || !sp) return;
  const rails = [...(sp.panel.rails ?? []), { kind: 'fixed' as const }];
  if (rails.length < 2) rails.push({ kind: 'fixed' });
  c.run('cabinet.setRails', { cabinetId: cab.id, path: sp.path, rails });
}

/** Ukázkový dům: atyp A1 (řídicí kóty) a A2 (šatní tyče) ve skříni A1. */
export function houseAtyp(c: SampleContext) {
  houseAtypDim(c);
  houseAtypRails(c);
}
