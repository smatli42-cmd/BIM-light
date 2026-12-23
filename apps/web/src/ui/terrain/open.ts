// Nástroj Terén: bez terénu otevře průvodce, s terénem ho vybere. Načíst znovu stáhne stejný výřez z ČÚZK.
import {
  dmrGrid,
  fetchHeights,
  fetchParcels,
  fetchPhoto,
  gridBox,
  terrainPhoto,
  touches,
  CuzkError,
  type GridSource,
} from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import type { Session } from '../../session/session.ts';
import { selectTerrain, terrainUi } from '../../session/terrain-ui.ts';
import { TerrainWizard } from './wizard.ts';
import { dataParams, type Net } from './wizard-data.ts';

export const todayIn = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });

export function openTerrain(s: Session) {
  if (s.model.site?.terrain) return selectTerrain(s);
  terrainUi(s).wizard = new TerrainWizard(
    () => s.model,
    browserPlatform,
    todayIn(browserPlatform.now()),
    () => s.changed(),
  );
  s.changed();
}

export function closeWizard(s: Session) {
  terrainUi(s).wizard?.close();
  terrainUi(s).wizard = null;
  s.changed();
}

/** Strana sítě v metrech. */
export const sideOf = (g: GridSource) => Math.round((g.cols - 1) * g.step);

/** Znovu stáhne výšky zdroje a s nimi parcely a snímek, když v projektu jsou; při chybě se projekt nezmění. */
export async function reloadSource(s: Session, g: GridSource, net: Net = browserPlatform) {
  const { terrain, parcels: old } = s.model.site ?? {};
  const hasPhoto = !!s.model.site && !!terrainPhoto(s.model.site);
  const box = gridBox(g);
  s.toast('Stahuji terén z ČÚZK…');
  try {
    const center = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2] as const;
    const today = todayIn(browserPlatform.now());
    const [h, parcels, photo] = await Promise.all([
      fetchHeights(net, center, sideOf(g)),
      old?.length ? fetchParcels(net, box) : [],
      hasPhoto ? fetchPhoto(net, box, 1200) : null,
    ]);
    // Mezitím se mohl terén smazat nebo vyměnit.
    if (s.model.site?.terrain !== terrain)
      return s.toast('Terén se mezitím změnil, stažená data jsem nepoužil.');
    const { parcels: next, ...rest } = dataParams(
      {
        grid: { ...g, ...h },
        parcels: parcels.filter((p) => touches(p, box)),
        photo: photo ? { box, data: photo } : null,
      },
      today,
    );
    if (s.run('terrain.replaceSource', { sourceId: g.id, ...rest, ...(old?.length && { parcels: next }) }).ok)
      s.toast('Terén je znovu načtený.', 'ok');
  } catch (e) {
    s.toast(`${e instanceof CuzkError ? e.message : 'Stahování se nepovedlo.'} Terén se nezměnil.`, 'bad');
  }
}

/** Znovu stáhne všechny podklady z ČÚZK; jeden po druhém, každý vychází z terénu po předchozím. */
export async function reloadAll(s: Session, net: Net = browserPlatform) {
  for (const g of s.model.site?.terrain?.sources.filter(canReload) ?? []) await reloadSource(s, g, net);
}

/** Jde síť stáhnout znovu? Jen čtverec na bodech služby. */
export const canReload = (g: GridSource) => {
  if (g.origin !== 'cuzk' || g.cols !== g.rows) return false;
  const b = gridBox(g);
  const same = dmrGrid([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], sideOf(g));
  return same.x0 === g.x0 && same.y0 === g.y0 && same.cols === g.cols;
};
