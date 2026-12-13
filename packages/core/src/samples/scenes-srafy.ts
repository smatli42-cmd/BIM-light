// Testovací scéna šraf jako vrstvy (etapa H1c, pokyn uživatele 13. 12.): dům s povrchovými šrafami
// (terasa z prken, obklad, tašky), šrafami řezu ve stylu Projekt a úpravami povrchů (dlažba a obklad
// místnosti se spárořezem, výkres obkladu; připomínka 13. 12.); povrchové šrafy jsou v půdorysu šedé
// a kombinace „Bez šraf“ skryje všechny.
import { vec } from '../geometry/index.ts';
import { POVRCHOVE_SRAFY_SCENE } from './scenes-povrchove-srafy.ts';
import type { Sample, SampleContext } from './types.ts';

const layerByKey = (c: SampleContext, key: string) =>
  Object.values(c.model.display.layers).find((l) => l.key === key)?.id;

/**
 * Úpravy povrchů: dlažba 600 × 600, obklad 300 × 600 do 1,5 m a nad ním béžová malba (barva v řezu, připomínka
 * 13. 12.), výkres obkladu místnosti; v půdorysu je zapnutá barva podlahy (Nastavení zobrazení › Úpravy povrchů).
 */
function finishes(c: SampleContext): void {
  const room = Object.values(c.model.rooms).find((r) => r.name === 'Obytný prostor');
  if (!room) return;
  c.run('covering.assign', { roomId: room.id, place: 'floor', typeId: 'cov-floor-tiles-600' });
  c.run('covering.setZones', {
    roomId: room.id,
    zones: [
      { typeId: 'cov-tiling-300x600', top: 1500 },
      { typeId: 'cov-paint-beige', top: null },
    ],
  });
  c.run('roomElevation.create', { roomId: room.id });
  // Řez interiérem s pohledem na severní stěnu zevnitř: obklad se spárořezem (připomínka 13. 12.).
  const [cut] = c.run('section.create', {
    start: vec(-1000, 3000),
    end: vec(10000, 3000),
    direction: 'left',
    name: 'Řez interiérem',
  });
  const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
  if (cut && project) c.run('section.update', { sectionId: cut, styleId: project.id });
}

function hatchesSetup(c: SampleContext): void {
  const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
  if (project) c.run('view.setStyle', { viewId: c.viewId, styleId: project.id });
  // Barva podlahy jen v tomto pohledu (výchozí styly ji nekreslí, připomínka 13. 12.).
  c.run('display.setItems', { viewId: c.viewId, items: { 'covering.floorFill': { visible: true } } });
  // 3D pohledy: Spárořez Normální i ve Studii (její výchozí kombinace ho skrývá; připomínka 13. 12.).
  for (const v of Object.values(c.model.views3d))
    c.run('view3d.setTileJoints', { viewId: v.id, visible: true });
  const surface = layerByKey(c, 'hatches.surface');
  const all = layerByKey(c, 'hatches');
  if (surface) c.run('view.setLayerState', { viewId: c.viewId, layerId: surface, mode: 'halftone' });
  if (!all) return;
  const [id] = c.run('layerCombination.create', { name: 'Bez šraf' });
  if (id) c.run('layerCombination.setStates', { combinationId: id, states: { [all]: { mode: 'hidden' } } });
}

export const SRAFY_VRSTVY_SCENE: Sample = {
  key: 'srafy',
  title: 'Šrafy jako vrstva – šrafy řezu a povrchové šrafy zvlášť (H1c)',
  kind: 'scena',
  date: '2026-12-13',
  description:
    'Dům s terasou z prken, dřevěným a cihelným obkladem a taškami, v místnosti dlažba se spárořezem a ' +
    'obklad do 1,5 m (Obsah › Výkresy obkladu a Řez interiérem); půdorys ve stylu Projekt. Ve Vrstvách je kořen Šrafy › ' +
    'Šrafy řezu, Povrchové šrafy a Spárořez: povrchové jsou v tomto pohledu šedé (modrá tečka), klik ' +
    'na oko nabídne Normální / Šedá / Skrytá. Kořen Úpravy povrchů řídí barvu a plochu obkladu, dlažby ' +
    'a malby (Skrytá = holá konstrukce); v řezu interiérem je béžová malba a obklad v barvě, v půdorysu barva ' +
    'dlažby (Nastavení zobrazení › Úpravy povrchů › Barva podlahy, jen v tomto pohledu). Panel řídí okno, které je otevřené (půdorys, pohled, řez, ' +
    'výkres obkladu, 3D – i s kombinacemi). Šrafy řezu Skrytá = stěny jen s obrysem a výplní. Kombinace ' +
    '„Bez šraf“ skryje vše. ' +
    'Nastavení zobrazení › skupina Šrafy: vypni šrafy ve stylu (všechny ' +
    'pohledy stylu) nebo v „Tento pohled“; vyber stěnu › info box › Zobrazení › Šrafa ukáže proč.',
  build(c) {
    POVRCHOVE_SRAFY_SCENE.build(c);
    finishes(c);
    hatchesSetup(c);
  },
};
