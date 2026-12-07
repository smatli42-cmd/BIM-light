// Kresba rozvinutého pohledu místnosti = výkres obkladu (prvky stavby 9, základy 4, 5, 11, 26, 29):
// panely stěn vedle sebe (panels.ts), každý s výplněmi zón, spárořezem, otvory, kótami a nadpisem; pod nimi
// rozpiska úprav se vzorky (legend.ts). Nic se neukládá – kresba se počítá z modelu a pamatuje pro daný
// model (každá změna je nový model). Chyba jednoho panelu ho vynechá a zapíše do `skipped`, ostatní se nakreslí.
import type { Drawing, Primitive, SkippedItem } from '../drawing/primitives.ts';
import { showsTileJoints } from '../covering/draw-joints.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { viewDimensionSettings } from '../style/dimension-settings.ts';
import { styleDrawingFont, withDrawingFont } from '../style/drawing-font.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import { drawPanelDims, panelBottom } from './draw-dims.ts';
import { drawPanel, type PanelCtx } from './draw-panel.ts';
import { drawLegend, legendNotes } from './legend.ts';
import { legendRows } from './legend-rows.ts';
import { elevationLook } from './look.ts';
import { elevationPanels, type RoomElevationPanel } from './panels.ts';
import type { RoomElevation } from './types.ts';

const cache = new WeakMap<Model, Map<Id, Drawing>>();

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
    return drawLegend(c, rows, rows.length ? legendNotes(c.joints) : [], 0, bottom);
  } catch (e) {
    skipped.push({
      kind: 'room',
      id: c.room.id,
      reason: `rozpiska: ${e instanceof Error ? e.message : String(e)}`,
    });
    return [];
  }
}

function compute(model: Model, id: Id): Drawing {
  const view = model.roomElevations[id];
  const room = view && model.rooms[view.roomId];
  if (!view || !room) return { scale: view?.scale ?? 25, primitives: [], skipped: [] };
  const c: PanelCtx = {
    model,
    view,
    room,
    look: elevationLook(model, view, room),
    detail: detailOf(model.display, view),
    scale: view.scale,
    paper: model.display.paperSizes,
    coverings: categoryState(model.display, view, 'covering').visible,
    joints: showsTileJoints(model, view),
  };
  const set = viewDimensionSettings(model.display, view);
  const out: Primitive[] = [];
  const skipped: SkippedItem[] = [];
  const panels = safePanels(model, room, view, skipped);
  let bottom = 0;
  for (const p of panels) {
    try {
      out.push(...drawPanel(c, p), ...drawPanelDims(c, p, set));
      bottom = Math.min(bottom, panelBottom(c, p));
    } catch (e) {
      skipped.push({
        kind: 'room',
        id: room.id,
        reason: `${p.key}: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }
  if (!panels.length) {
    const lines = ['Místnost nemá uzavřený obrys, nebo stěna už k ní nepatří.'];
    out.push(...drawLegend(c, [], lines, 0, 0));
  } else out.push(...safeLegend(c, panels, bottom, skipped));
  const font = styleDrawingFont(model.display.styles[view.styleId]);
  return { scale: view.scale, primitives: withDrawingFont(out, font), skipped };
}

/** Kresba rozvinutého pohledu `id` (prázdná, když pohled nebo místnost neexistuje). */
export function drawRoomElevation(model: Model, id: Id): Drawing {
  const m = cache.get(model) ?? new Map<Id, Drawing>();
  cache.set(model, m);
  const hit = m.get(id);
  if (hit) return hit;
  const d = compute(model, id);
  m.set(id, d);
  return d;
}
