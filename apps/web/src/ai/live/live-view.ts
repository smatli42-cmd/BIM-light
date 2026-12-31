// Pohled a výběr pro AI (nástroje app_view a app_selection, navrh-most-nazivo část 3, M2). Stejné funkce
// rozhraní jako myš (Obsah › pohled, záložka 3D, Home / Z, klik na prvek) – mění jen to, co program ukazuje,
// model ani Zpět ne. Postup app_view: pohled (viewId), podlaží (storey), 2D / 3D (mode), přiblížení (zoomTo).
import type { Id, ToolReply } from '@bim-light/core';
import { boundsOf } from '@bim-light/core';
import { pause } from '../../platform/hidden-tab.ts';
import { drawingPoints, foundationPoints } from '../../render/drawing-points.ts';
import { activeSection } from '../../interaction/section/surface.ts';
import { activeSite } from '../../interaction/site/surface.ts';
import { selectIds } from '../../session/groups.ts';
import { openSection, windowSection, windowSite } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { openInActive } from '../../session/windows.ts';
import { active3d, open3DView, view3d } from '../../view3d/state.ts';
import { in3D, viewOf } from './live-state.ts';
import { planKey, waitSurface } from './live-surfaces.ts';

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

/** Půdorysný pohled podlaží (id nebo název): ten v aktivním okně, v jiném okně, jinak první v projektu. */
function planOfStorey(s: Session, storey: string): Id | null {
  const want = storey.trim().toLowerCase();
  const st = Object.values(s.model.storeys).find((x) => x.id === storey || x.name.toLowerCase() === want);
  if (!st) return null;
  const shown = [s.viewId, ...s.windows.map((w) => w.viewId)];
  const views = Object.values(s.model.views).filter((v) => v.storeyId === st.id);
  return (views.find((v) => shown.includes(v.id)) ?? views[0])?.id ?? null;
}

/** Přiblížení v půdorysu: na celý obsah pohledu, nebo na prvky. */
function zoom2D(s: Session, zoomTo: 'all' | readonly string[]): ToolReply | null {
  const all = zoomTo === 'all';
  // Půdorys základů: stejný výřez jako Home.
  const pts = (all && foundationPoints(s)) || drawingPoints(s, all ? null : new Set(zoomTo));
  if (!pts.length)
    return fail('not-in-view', 'Prvky nejsou v tomto pohledu – jiné podlaží? (app_view {"storey": …})');
  const b = boundsOf(pts);
  s.viewport.zoomToBox(b.x0, b.y0, b.x1, b.y1);
  return null;
}

/** Přiblížení v okně Situace: celý výřez, nebo stavba; plocha se po přepnutí okna může ještě stavět. */
async function zoomSite(s: Session, viewId: Id, onlyHouse: boolean): Promise<ToolReply | null> {
  for (const end = Date.now() + 1500; Date.now() < end; await pause(16)) {
    const surface = activeSite(s);
    if (surface?.viewId !== viewId) continue;
    surface.zoomTo(onlyHouse);
    return null;
  }
  return fail('not-in-view', 'Okno Situace se nevykreslilo.');
}

/** Přiblížení v okně řezu: celá kresba, nebo prvky. */
async function zoomSection(s: Session, id: Id, zoomTo: 'all' | readonly string[]): Promise<ToolReply | null> {
  s.changed();
  const canvas = await waitSurface(s, planKey(s.active), id);
  const surface = activeSection(s);
  if (!canvas || !surface) return fail('not-in-view', 'Okno řezu se nevykreslilo.');
  // První vykreslení přibližuje na celek – musí proběhnout před přiblížením na prvky.
  canvas.draw();
  if (surface.zoomToIds(zoomTo === 'all' ? null : new Set(zoomTo))) return null;
  return fail('not-in-view', 'Prvky v tomto řezu nejsou vidět.');
}

/** Přiblížení ve 3D: celý obsah (jako při otevření), nebo prvky (scéna se může ještě stavět – zkusí znovu). */
async function zoom3D(s: Session, zoomTo: 'all' | readonly string[]): Promise<ToolReply | null> {
  if (zoomTo === 'all') {
    view3d(s).fit++;
    return null;
  }
  const end = Date.now() + 1500;
  for (;;) {
    const f = await waitSurface(s, '3d');
    if (f?.fit?.(zoomTo)) return null;
    if (Date.now() > end)
      return fail('not-in-view', 'Prvky nejsou ve 3D pohledu (skryté, nebo jiné podlaží).');
    await pause(50);
  }
}

async function zoom(s: Session, zoomTo: 'all' | readonly string[]): Promise<ToolReply | null> {
  if (in3D(s)) return zoom3D(s, zoomTo);
  const sec = windowSection(s, s.active);
  if (sec) return zoomSection(s, sec.id, zoomTo);
  const site = windowSite(s, s.active);
  return site ? zoomSite(s, site.id, zoomTo !== 'all') : zoom2D(s, zoomTo);
}

const zoomArg = (z: unknown): 'all' | string[] | null =>
  z === 'all' ? 'all' : Array.isArray(z) && z.every((x) => typeof x === 'string') && z.length ? z : null;

export async function liveView(s: Session, args: Record<string, unknown>): Promise<ToolReply> {
  const { viewId, storey, mode } = args;
  if (typeof viewId === 'string') {
    if (s.model.views3d[viewId]) open3DView(s, viewId);
    else if (s.model.views[viewId]) openInActive(s, viewId);
    else if (s.model.sections[viewId]) openSection(s, viewId);
    else return fail('unknown-view', `Pohled ${viewId} neexistuje (app_state › windows)`);
  }
  if (typeof storey === 'string') {
    const id = planOfStorey(s, storey);
    if (!id)
      return fail('unknown-storey', `Podlaží ${storey} nemá půdorysný pohled (project_summary › storeys)`);
    openInActive(s, id);
  }
  if (mode === '3d' && !in3D(s)) open3DView(s, active3d(s).id);
  if (mode === '2d' && in3D(s)) openInActive(s, s.viewId);
  const zoomTo = zoomArg(args['zoomTo']);
  if (args['zoomTo'] !== undefined && !zoomTo) return fail('invalid', 'zoomTo: pole id prvků, nebo "all"');
  const err = zoomTo ? await zoom(s, zoomTo) : null;
  s.changed();
  return err ?? { ok: true, data: { view: viewOf(s) } };
}

/** Výběr prvků jako klik myší (skupina se vybere celá); neznámá id se vrátí v `missing`. */
export function liveSelection(s: Session, args: Record<string, unknown>): ToolReply {
  const ids = args['ids'];
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === 'string'))
    return fail('invalid', 'ids: pole id prvků ([] = zrušit výběr)');
  if (!ids.length) s.selection.clear();
  else selectIds(s, ids);
  s.changed();
  const selected = s.selection.ids();
  const missing = ids.filter((id) => !s.selection.has(id));
  const byKind = Object.fromEntries(Object.entries(s.selection.byKind()).filter(([, v]) => v.length));
  return { ok: true, data: { selected, missing, selection: byKind } };
}
