// Které otvory a jejich popisky pohled kreslí – jedno místo pro kresbu půdorysu a pohledu na strop i pro počty
// popisek v editoru typů a dotaz label.list (fronta P3-1): vrstva, pravidla a přepis otvoru, skrytá stěna, skrytí
// v pohledu a u popisky ještě rovina řezu (okno nad ní se kreslí jen čárkovaným obrysem).
import type { OpeningSpot } from '../label/types.ts';
import { scopeShows } from '../layered/scope.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { openingLayerState } from '../opening/layer.ts';
import { cutRelation } from '../opening/plan-cut.ts';
import type { Opening } from '../opening/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { modelAtCut } from '../wall/band-model.ts';
import { findWall } from '../wall/queries.ts';
import { isPassage } from './draw-ceiling-view.ts';
import { viewShows } from './hidden.ts';
import type { View } from './types.ts';
import { visibleWalls } from './visible-walls.ts';

/** Grafika otvoru, který pohled kreslí; null = nekreslí (skrytí v pohledu odfiltruje až hotová kresba). */
export function shownOpening(model: Model, view: View, o: Opening): ElementGraphics | null {
  if (o.storeyId !== view.storeyId || o.variant.kind !== 'main') return null;
  const { hidden, shown } = visibleWalls(model, view);
  if (hidden.has(o.hostId)) return null;
  // Jen jádro nosných skryje i otvory nenosných stěn (plán stěn Z7).
  const host = shown.find((x) => x.wall.id === o.hostId);
  if (host && !scopeShows(model, host.wall, host.g)) return null;
  if (!openingLayerState(model, view, o).visible) return null;
  const g = resolveGraphics(model.display, view, openingFacts(model, o));
  return g.effect.visible ? g : null;
}

/** Kreslí pohled popisku otvoru na místě `spot`? (stejné podmínky jako drawFillInView a drawView) */
export function openingLabelIn(model: Model, view: View, o: Opening, spot: OpeningSpot): boolean {
  if (o.storeyId !== view.storeyId || view.kind === 'site' || view.kind === 'foundation') return false;
  if (view.kind === 'ceiling' && isPassage(model, o)) return false;
  const wall = findWall(model, o.hostId);
  if (!wall || !viewShows(model, view, o.id) || !shownOpening(model, view, o)?.item(spot)) return false;
  return cutRelation(modelAtCut(model, view.cutPlane), o, wall, view.cutPlane) === 'cut';
}
