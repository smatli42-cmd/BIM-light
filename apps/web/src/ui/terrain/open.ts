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
  type JtskBox,
  type PointSource,
  type Site,
  type TerrainSource,
} from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import type { Session } from '../../session/session.ts';
import { selectTerrain, terrainUi } from '../../session/terrain-ui.ts';
import { SurveyWork } from './survey-work.ts';
import { TerrainWizard } from './wizard.ts';
import { dataParams, type Net } from './wizard-data.ts';

export const todayIn = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });

const cuzkWizard = (s: Session) =>
  new TerrainWizard(
    () => s.model,
    browserPlatform,
    todayIn(browserPlatform.now()),
    () => s.changed(),
  );

export function openTerrain(s: Session) {
  if (s.model.site?.terrain) return selectTerrain(s);
  openAround(s);
}

/** Průvodce okolím z ČÚZK; s terénem ze zaměření okolí přidá. */
export function openAround(s: Session) {
  terrainUi(s).wizard = cuzkWizard(s);
  s.changed();
}

/** Průvodce zaměřením; `old` = Načíst znovu. */
export function openSurveyWizard(s: Session, old: PointSource | null = null): SurveyWork {
  const w = new SurveyWork(
    () => s.model,
    browserPlatform,
    todayIn(browserPlatform.now()),
    () => s.changed(),
    old,
  );
  terrainUi(s).survey = w;
  s.changed();
  return w;
}

/** Přepínač Z ČÚZK / Ze zaměření v průvodci: rozdělaná práce druhé strany zůstane až do zavření okna. */
const parked = new WeakMap<Session, SurveyWork>();
export function switchSource(s: Session, survey: boolean) {
  const ui = terrainUi(s);
  if (survey) {
    ui.survey = parked.get(s) ?? openSurveyWizard(s);
  } else {
    if (ui.survey) parked.set(s, ui.survey);
    ui.survey = null;
    ui.wizard ??= cuzkWizard(s);
  }
  s.changed();
}

export function closeWizard(s: Session) {
  const ui = terrainUi(s);
  ui.wizard?.close();
  ui.survey?.close();
  parked.get(s)?.close();
  parked.delete(s);
  [ui.wizard, ui.survey] = [null, null];
  s.changed();
}

export const isGrid = (g: TerrainSource): g is GridSource => g.kind === 'grid';

/** Strana sítě v metrech. */
export const sideOf = (g: GridSource) => Math.round((g.cols - 1) * g.step);

/** Podklad, ke kterému patří letecký snímek terénu: ten, který má střed nejblíž středu snímku. */
function photoSource(site: Site): GridSource | undefined {
  const photo = terrainPhoto(site);
  if (!photo) return undefined;
  const mid = (b: JtskBox) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] as const;
  const [x, y] = mid(photo.box);
  const away = (g: GridSource) => {
    const [gx, gy] = mid(gridBox(g));
    return Math.hypot(gx - x, gy - y);
  };
  return (site.terrain?.sources ?? []).filter(isGrid).sort((a, b) => away(a) - away(b))[0];
}

/** Stáhne podklad a s ním parcely a snímek, když v projektu jsou = parametry terrain.replaceSource. */
async function downloaded(site: Site, g: GridSource, net: Net) {
  const box = gridBox(g);
  const center = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2] as const;
  const withParcels = site.parcels.length > 0;
  const [h, parcels, photo] = await Promise.all([
    fetchHeights(net, center, sideOf(g)),
    withParcels ? fetchParcels(net, box) : [],
    photoSource(site)?.id === g.id ? fetchPhoto(net, box, 1200) : null,
  ]);
  const { parcels: next, ...rest } = dataParams(
    {
      grid: { ...g, ...h },
      parcels: parcels.filter((p) => touches(p, box)),
      photo: photo ? { box, data: photo } : null,
    },
    todayIn(browserPlatform.now()),
  );
  return { sourceId: g.id, ...rest, ...(withParcels && { parcels: next }) };
}

/** Znovu stáhne podklady terénu a vymění je jedním krokem Zpět; při chybě kteréhokoli se projekt nezmění. */
export async function reloadSources(s: Session, list: readonly GridSource[], net: Net = browserPlatform) {
  const { site } = s.model;
  if (!site || !list.length) return;
  s.toast('Stahuji terén z ČÚZK…');
  try {
    const all = [];
    for (const g of list) all.push(await downloaded(site, g, net));
    // Mezitím se mohl terén smazat nebo vyměnit.
    if (s.model.site?.terrain !== site.terrain)
      return s.toast('Terén se mezitím změnil, stažená data jsem nepoužil.');
    const mark = s.editor.mark();
    if (!all.every((p) => s.run('terrain.replaceSource', p).ok)) return s.editor.rollback(mark);
    if (all.length > 1) s.editor.squash(mark, 'Načíst terén znovu');
    s.toast('Terén je znovu načtený.', 'ok');
  } catch (e) {
    s.toast(`${e instanceof CuzkError ? e.message : 'Stahování se nepovedlo.'} Terén se nezměnil.`, 'bad');
  }
}

/** Znovu stáhne všechny podklady z ČÚZK. */
export const reloadAll = (s: Session, net: Net = browserPlatform) =>
  reloadSources(s, s.model.site?.terrain?.sources.filter(isGrid).filter(canReload) ?? [], net);

/** Jde síť stáhnout znovu? Jen čtverec na bodech služby. */
export const canReload = (g: GridSource) => {
  if (g.origin !== 'cuzk' || g.cols !== g.rows) return false;
  const b = gridBox(g);
  const same = dmrGrid([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], sideOf(g));
  return same.x0 === g.x0 && same.y0 === g.y0 && same.cols === g.cols;
};
