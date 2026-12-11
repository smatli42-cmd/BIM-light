// Testovací scéna knihovny povrchů (navrh-povrchove-srafy 4.6; pokyn uživatele 2026-12-11): dům 8 × 5 m
// s fasádou z prken, terasou, střechou s plechovou krytinou a koupelnou s obkladem. Každá plocha má povrch
// z knihovny povrchů – výchozí povrch materiálu nebo přetření plochy (jen grafika, skladba zůstává).
import { vec } from '../geometry/index.ts';
import { elementFaces } from '../surface-pattern/faces.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const W = 8000;
const H = 5000;

/** Vnější líc stěny (normála od středu domu) přetřený povrchem z knihovny. */
function paintOutside(c: SampleContext, wallId: string | undefined, appearanceId: string) {
  const el = wallId ? c.model.elements[wallId] : undefined;
  if (!el) return;
  const out = elementFaces(c.model, el).find(
    (f) => f.n.x * (f.origin.x - W / 2) + f.n.y * (f.origin.y - H / 2) > 0,
  );
  if (out) c.run('surface.paint', { elementId: el.id, face: out.key, appearanceId });
}

/** Fasáda: typ s dřevěným obkladem (výchozí povrch Modřín – prkna svisle), dvě stěny přetřené jinak. */
function facade(c: SampleContext): string[] {
  const [clad] = c.run('material.load', { keys: ['cladding-wood'] });
  const [typeId] = c.run('wallType.duplicate', {
    typeId: c.type('Obvodová zateplená 465'),
    name: 'Obvodová – prkna',
  });
  c.run('wallType.setLayerMaterial', { typeId: typeId ?? '', layerIndex: 2, materialId: clad ?? '' });
  const walls = rect(c, 'Obvodová – prkna', W, H);
  const [south, east, north, west] = walls;
  c.run('opening.create', { wallId: south, offset: 1200, width: 2400, height: 2100, sill: 0 });
  c.run('opening.create', { wallId: east, offset: 1800, width: 1200, height: 1500, sill: 900 });
  c.run('opening.create', { wallId: north, offset: 5000, width: 900, height: 600, sill: 1500 });
  paintOutside(c, east, 'povrch.smrk-prkna-vodorovne');
  paintOutside(c, west, 'povrch.opalene-drevo');
  return walls.flatMap((w) => (w ? [w] : []));
}

/** Terasa před jižní stěnou: horní líc přetřený terasovými prkny WPC, prkna kolmo k domu. */
function terrace(c: SampleContext) {
  const typeId = Object.values(c.model.slabTypes).find((t) => t.name === 'Podlaha dřevěná 120')?.id;
  if (!typeId) return;
  const [slabId] = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: vec(500, -3000), b: vec(7500, -465) },
    topOffset: 0,
  });
  if (!slabId) return;
  c.run('surface.paint', { elementId: slabId, face: 'top', appearanceId: 'povrch.terasa-wpc' });
  c.run('surface.setPattern', { elementId: slabId, face: 'top', angle: 90 });
}

/** Sedlová střecha typu R1; obě roviny přetřené plechem na stojatou drážku (antracit RAL 7016). */
function roof(c: SampleContext) {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  if (!typeId) return;
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: vec(-465, -465), b: vec(W + 465, H + 465) },
    shape: 'gable',
    slope: 30,
    overhang: 400,
    refOffset: 3000,
  });
  const el = roofId ? c.model.elements[roofId] : undefined;
  for (const f of el ? elementFaces(c.model, el) : [])
    c.run('surface.paint', { elementId: roofId, face: f.key, appearanceId: 'povrch.falc-antracit' });
}

/** Koupelna v severovýchodním rohu: obklad do 2,10 m a dlažba (úpravy povrchu místnosti se spárořezem). */
function bathroom(c: SampleContext) {
  c.line(vec(5500, 2500), vec(W, 2500), { typeId: c.type('Příčka 100') });
  c.line(vec(5500, 2500), vec(5500, H), { typeId: c.type('Příčka 100') });
  const [bath] = c.run('room.create', { storeyId: c.storeyId, point: vec(6700, 3700), name: 'Koupelna' });
  c.run('room.create', { storeyId: c.storeyId, point: vec(2500, 2000), name: 'Obytný prostor' });
  if (!bath) return;
  c.run('covering.setZones', {
    roomId: bath,
    zones: [
      { typeId: 'cov-tiling-300x600', top: 2100 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  c.run('covering.assign', { roomId: bath, place: 'floor', typeId: 'cov-floor-tiles-600' });
}

export const KNIHOVNA_MATERIALU_SCENE: Sample = {
  key: 'knihovna-materialu',
  title: 'Knihovna povrchů – fasáda, terasa, střecha, koupelna',
  kind: 'scena',
  date: '2026-12-11',
  description:
    'Otevři s &flags=povrchove-srafy. Dům 8 × 5 m: fasáda z modřínových prken svisle (výchozí povrch ' +
    'materiálu obkladu), východní stěna přetřená smrkem vodorovně, západní opáleným dřevem; terasa s prkny ' +
    'WPC kolmo k domu; střecha z plechu na stojatou drážku antracit (RAL 7016); koupelna s obkladem ' +
    '300 × 600 do 2,10 m. Zkus: pohledy 1–4 a 3D; vyber stěnu › info box › Povrchy › Povrch – strom ' +
    'kategorií a hledání („cihla“, „RAL“), vyber jiný povrch; Editor typů › Materiály › Obklad dřevěný ' +
    'fasádní › Povrch – změna povrchu změní všechny tři fasády bez přetření.',
  build(c) {
    facade(c);
    bathroom(c);
    terrace(c);
    roof(c);
  },
};
