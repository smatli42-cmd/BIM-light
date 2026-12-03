// Správnost mezipaměti pro zásah myší (revize 52-3): zastaralý výsledek po změně modelu je horší chyba
// než pomalý výpočet. Dům z ukázky, příkazy přes editor.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { pointAt } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { roomsAt, roomStampsAt, selectableRoomOutlines } from '../room/pick.ts';
import type { View } from '../view/types.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { findWall } from '../wall/queries.ts';
import { selectableWallGeometry, wallsAt } from './pick.ts';

const viewOf = (m: Model, id: Id) => m.views[id] as View;
const under = (m: Model, viewId: Id, wallId: Id, source = m) => {
  const w = findWall(source, wallId);
  if (!w) throw new Error('stěna chybí');
  return wallsAt(selectableWallGeometry(m, viewOf(m, viewId)), pointAt(w.path, 0.5), 5);
};

describe('revize 52-3: zásah myší po změně modelu', { timeout: 60_000 }, () => {
  it('revize 52-3 / a: po příkazu, Zpět a Znovu se pod kurzorem hledá v aktuálním modelu', () => {
    const h = houseEditor();
    const m0 = h.editor.model;
    expect(under(m0, h.viewId, h.wallId)).toContain(h.wallId);
    const m1 = h.run('selection.delete', { wallIds: [h.wallId] });
    expect(under(m1, h.viewId, h.wallId, m0)).not.toContain(h.wallId);
    expect(allWallGeometry(m1, viewOf(m1, h.viewId).storeyId).has(h.wallId)).toBe(false);
    h.editor.undo();
    expect(under(h.editor.model, h.viewId, h.wallId)).toContain(h.wallId);
    h.editor.redo();
    expect(under(h.editor.model, h.viewId, h.wallId, m0)).not.toContain(h.wallId);
    // Starý model dál dává svůj výsledek (náhled a skutečný model vedle sebe).
    expect(under(m0, h.viewId, h.wallId)).toContain(h.wallId);
  });

  it('revize 52-3 / b: jiný pohled a jiná rovina řezu mají vlastní geometrii', () => {
    const h = houseEditor();
    const m = h.editor.model;
    const a = selectableWallGeometry(m, viewOf(m, h.viewId));
    const b = selectableWallGeometry(m, viewOf(m, h.otherViewId));
    expect(a.map((g) => g.wallId)).not.toEqual(b.map((g) => g.wallId));
    const storey = viewOf(m, h.viewId).storeyId;
    expect(allWallGeometry(m, storey, 1000)).not.toBe(allWallGeometry(m, storey));
    expect(allWallGeometry(m, storey, 1000)).toBe(allWallGeometry(m, storey, 1000));
    // Skrytí vrstev v pohledu = příkazy = nový model: stěny přestanou jít vybrat.
    for (const layerId of Object.keys(m.display.layers))
      h.run('view.setLayerState', { viewId: h.viewId, layerId, visible: false });
    const hidden = h.editor.model;
    expect(selectableWallGeometry(hidden, viewOf(hidden, h.viewId))).toHaveLength(0);
    expect(selectableWallGeometry(m, viewOf(m, h.viewId))).toBe(a);
  });

  it('revize 52-3 / c: opakované hledání nad stejným modelem a pohledem nic nesestavuje', () => {
    const h = houseEditor();
    const m = h.editor.model;
    const view = viewOf(m, h.viewId);
    under(m, h.viewId, h.wallId);
    roomsAt(m, view, { x: 0, y: 0 });
    const before = workCounts();
    for (let i = 0; i < 50; i++) {
      wallsAt(selectableWallGeometry(m, view), { x: i * 100, y: i * 50 }, 5);
      roomsAt(m, view, { x: i * 100, y: i * 50 });
      roomStampsAt(m, view, { x: i * 100, y: i * 50 }, 5);
    }
    expect(workSince(before)).toMatchObject({ wallGeometry: 0, selectableWalls: 0, roomPick: 0 });
  });

  it('revize 52-3 / a: místnost pod kurzorem a její razítko odpovídají aktuálnímu modelu', () => {
    const h = houseEditor();
    const m0 = h.editor.model;
    const view = viewOf(m0, h.viewId);
    const room = Object.values(m0.rooms).find((r) => r.storeyId === view.storeyId);
    if (!room) throw new Error('Ukázkový dům nemá místnost v přízemí');
    expect(roomsAt(m0, view, room.seed)).toContain(room.id);
    const stamp = room.stampAt ?? room.seed;
    expect(roomStampsAt(m0, view, stamp, 5)).toContain(room.id);
    expect(selectableRoomOutlines(m0, view).some((r) => r.id === room.id)).toBe(true);
    // Posun razítka: staré místo už razítko nemá, nové ano; plocha místnosti zůstává.
    const to = { x: stamp.x + 900, y: stamp.y + 700 };
    const m1 = h.run('room.update', { roomId: room.id, stampAt: to });
    const v1 = viewOf(m1, h.viewId);
    expect(roomStampsAt(m1, v1, to, 5)).toContain(room.id);
    expect(roomStampsAt(m1, v1, stamp, 5)).not.toContain(room.id);
    expect(roomStampsAt(m0, view, stamp, 5)).toContain(room.id);
    const m2 = h.run('selection.delete', { roomIds: [room.id] });
    expect(roomsAt(m2, viewOf(m2, h.viewId), room.seed)).not.toContain(room.id);
    h.editor.undo();
    expect(roomsAt(h.editor.model, viewOf(h.editor.model, h.viewId), room.seed)).toContain(room.id);
  });
});
