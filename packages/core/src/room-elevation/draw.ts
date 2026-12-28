// Kresba rozvinutého pohledu místnosti = výkres obkladu (prvky stavby 9, základy 4, 5, 11, 26, 29):
// panely stěn vedle sebe (panels.ts), každý s výplněmi zón, spárořezem, otvory, kótami a nadpisem; pod nimi
// rozpiska úprav se vzorky (legend.ts) a vlevo orientační půdorys (key-plan.ts); každá část je výřez, který jde
// posunout (viewports.ts) nebo odebrat z výkresu (VO4, `hidden`). Nic se neukládá – kresba se počítá z modelu a pamatuje pro daný
// model (každá změna je nový model). Chyba jednoho panelu ho vynechá a zapíše do `skipped`, ostatní se nakreslí.
import type { Drawing, Primitive, SkippedItem } from '../drawing/primitives.ts';
import { showsTileJoints } from '../covering/draw-joints.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { dimensionLookIn } from '../dimension/look.ts';
import { annotationFacts } from '../section/facts.ts';
import { viewDrawingFont, withDrawingFont } from '../style/drawing-font.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import { drawPanelDims, panelBottom } from './draw-dims.ts';
import { drawPanel, type PanelCtx } from './draw-panel.ts';
import { drawLegend, legendNotes, OUTLET_NOTE } from './legend.ts';
import { legendRows } from './legend-rows.ts';
import { panelFixtures, spreadPanels } from './fixtures.ts';
import { frontsOf, placeWithFronts, viewsOnly } from './front-panels.ts';
import { elevationLook } from './look.ts';
import { drawKeyPlan, keyPlanGeometry, keyPlanSize } from './key-plan.ts';
import { elevationPanels, PANEL_GAP_MM, type RoomElevationPanel } from './panels.ts';
import {
  isHidden,
  viewportBoundsOf,
  visiblePanels,
  LEGEND_KEY,
  panelLabel,
  PLAN_KEY,
  movePrimitives,
  shiftPanels,
  viewOffset,
  type ElevationViewport,
} from './viewports.ts';
import type { RoomElevation } from './types.ts';

const cache = new WeakMap<Model, Map<Id, Placed>>();

/** Panely pohledu; chyba výpočtu (spárořez, výšky líců) se zapíše do `skipped` a kreslí se prázdný pohled. */
function safePanels(model: Model, room: Room, view: RoomElevation, skipped: SkippedItem[]) {
  try {
    return elevationPanels(model, room, view.face, view.scale);
  } catch (e) {
    skipped.push({ kind: 'room', id: room.id, reason: e instanceof Error ? e.message : String(e) });
    return [];
  }
}

/** Rozpiska pod výkresem; chyba (vadný typ, spárořez) ji vynechá a zapíše do `skipped`, výkres zůstane. */
function safeLegend(
  c: PanelCtx,
  panels: readonly RoomElevationPanel[],
  bottom: number,
  skipped: SkippedItem[],
) {
  try {
    const rows = c.coverings ? legendRows(c.model, panels) : [];
    const notes = [
      ...(rows.length ? legendNotes(c.joints, c.view.narrowCuts === true) : []),
      ...(c.view.fixtures === 'outlets' ? [OUTLET_NOTE] : []),
    ];
    return drawLegend(c, rows, notes, 0, bottom);
  } catch (e) {
    skipped.push({
      kind: 'room',
      id: c.room.id,
      reason: `rozpiska: ${e instanceof Error ? e.message : String(e)}`,
    });
    return [];
  }
}

interface Placed {
  readonly drawing: Drawing;
  readonly viewports: readonly ElevationViewport[];
}

/** Orientační půdorys vlevo od panelů stěn, horní hranou s nimi (PR1210-1); chyba ho vynechá. */
function planPrims(c: PanelCtx, base: readonly RoomElevationPanel[], skipped: SkippedItem[]): Primitive[] {
  try {
    // Písmena jen viditelných pohledů (VO4: Revit smazaný pohled zmizí i ze značky v půdorysu).
    const room = c.view.face === null ? base : viewsOnly(elevationPanels(c.model, c.room, null, c.scale));
    const all = room.filter((p) => !isHidden(c.view, p.key));
    const k = keyPlanGeometry(c, all);
    if (!k) return [];
    const walls = base.filter((p) => p.place === 'wall');
    const top = Math.max(0, ...walls.map((p) => p.box.v1 + p.dy));
    const left = -PANEL_GAP_MM * c.scale - keyPlanSize(k).w;
    return drawKeyPlan(c, all, k, left, top);
  } catch (e) {
    skipped.push({
      kind: 'room',
      id: c.room.id,
      reason: `orientační půdorys: ${e instanceof Error ? e.message : String(e)}`,
    });
    return [];
  }
}

const panelCtx = (model: Model, view: RoomElevation, room: Room): PanelCtx => ({
  model,
  view,
  room,
  look: elevationLook(model, view, room),
  detail: detailOf(model.display, view),
  scale: view.scale,
  paper: model.display.paperSizes,
  coverings: categoryState(model.display, view, 'covering').visible,
  joints: showsTileJoints(model, view),
});

type AddViewport = (key: string, kind: ElevationViewport['kind'], label: string, prims: Primitive[]) => void;

/** Legenda a orientační půdorys (každý jen, když není odebraný z výkresu – VO4). */
function extras(
  c: PanelCtx,
  panels: readonly RoomElevationPanel[],
  base: readonly RoomElevationPanel[],
  bottom: number,
  skipped: SkippedItem[],
  add1: AddViewport,
) {
  const at = (key: string) => viewOffset(c.view, key);
  if (!isHidden(c.view, LEGEND_KEY))
    add1(
      LEGEND_KEY,
      'legend',
      'Legenda',
      movePrimitives(safeLegend(c, panels, bottom, skipped), at(LEGEND_KEY)),
    );
  if (!isHidden(c.view, PLAN_KEY))
    add1(PLAN_KEY, 'plan', 'Orientační půdorys', movePrimitives(planPrims(c, base, skipped), at(PLAN_KEY)));
}

function compute(model: Model, id: Id): Placed {
  const view = model.roomElevations[id];
  const room = view && model.rooms[view.roomId];
  if (!view || !room)
    return { drawing: { scale: view?.scale ?? 25, primitives: [], skipped: [] }, viewports: [] };
  const c = panelCtx(model, view, room);
  const look = dimensionLookIn(model.display, view, annotationFacts(view.id, 'dimension'));
  const out: Primitive[] = [];
  const viewports: ElevationViewport[] = [];
  const add1: AddViewport = (key, kind, label, prims) => {
    out.push(...prims);
    const box = viewportBoundsOf(prims);
    if (box) viewports.push({ key, kind, label, box });
  };
  const skipped: SkippedItem[] = [];
  const raw = safePanels(model, room, view, skipped);
  const base = spreadPanels(model, room, view, visiblePanels(view, viewsOnly(raw)));
  const all = placeWithFronts(raw, () => shiftPanels(view, base));
  const panels = viewsOnly(all);
  let bottom = 0;
  panels.forEach((p, i) => {
    try {
      const fs = panelFixtures(model, room, view, p);
      add1(p.key, 'panel', panelLabel(p), [
        ...drawPanel(c, p, fs, frontsOf(all, p)),
        ...drawPanelDims(c, p, look, fs),
      ]);
      bottom = Math.min(bottom, panelBottom(c, base[i] as RoomElevationPanel, fs));
    } catch (e) {
      skipped.push({
        kind: 'room',
        id: room.id,
        reason: `${p.key}: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  });
  if (panels.length) extras(c, all, base, bottom, skipped, add1);
  else {
    const lines = raw.length
      ? ['Všechny pohledy jsou odebrané z výkresu – vrať je v záhlaví okna (Skryté pohledy).']
      : ['Místnost nemá uzavřený obrys, nebo stěna už k ní nepatří.'];
    out.push(...drawLegend(c, [], lines, 0, 0));
  }
  const font = viewDrawingFont(model.display, view);
  return { drawing: { scale: view.scale, primitives: withDrawingFont(out, font), skipped }, viewports };
}

function placed(model: Model, id: Id): Placed {
  const m = cache.get(model) ?? new Map<Id, Placed>();
  cache.set(model, m);
  const hit = m.get(id);
  if (hit) return hit;
  const d = compute(model, id);
  m.set(id, d);
  return d;
}

/** Výřezy výkresu (panely, legenda, orientační půdorys) s rozsahem ve výkrese – pro tažení a AI. */
export const roomElevationViewports = (model: Model, id: Id): readonly ElevationViewport[] =>
  placed(model, id).viewports;

/** Kresba rozvinutého pohledu `id` (prázdná, když pohled nebo místnost neexistuje). */
export const drawRoomElevation = (model: Model, id: Id): Drawing => placed(model, id).drawing;
