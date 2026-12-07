// Plochy přes zóny v okně výkresu obkladu (krok C připomínek 2026-12-07; Revit Split Face + Paint):
// „Svislé dělení“ = jeden klik na místo dělení, „Plocha“ = tažení obdélníku; tažení hrany vybrané plochy
// ji posune; klik do plochy ji vybere (se štětcem obarví). Přichycení k rohům, otvorům, hranám zón a ploch
// počítá jádro (`snapOnPanel`), okno jen spustí příkaz covering.addRegion / updateRegion = jeden krok Zpět.
import {
  dragRegionParams,
  elevationRegionAt,
  rectRegionParams,
  snapOnPanel,
  splitRegionParams,
  wallPanelAt,
  type ElevationRegion,
  type ElevationRegionHit,
  type Model,
  type RegionEdgeName,
  type RoomElevationPanel,
  type SnappedOrigin,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';

const EDGE_PX = 5;
const SNAP_PX = 10;
const DRAG_PX = 3;

export const DRAW_HINT = {
  split:
    'Svislé dělení: klikni na místo dělení stěny – vznikne plocha od něj k bližšímu rohu na celou výšku ' +
    '(přichytí se na osu a hrany okna, střed, hrany ploch; Alt volně). Esc konec.',
  rect:
    'Plocha: táhni obdélník na stěně (např. kout sprchy, čtverec uprostřed); přichytí se na rohy, otvory, ' +
    'hrany zón a ploch (Alt volně). Plocha má vlastní typ a vlastní počátek spárořezu. Esc konec.',
} as const;
const REGION_HINT =
  'Plocha na stěně: klik vybere (info box › typ, smazat; Delete), typ z lišty = štětec, táhni hranu.';

/** Kreslení nebo tažení: panel, začátek (rovina panelu) a aktuální přichycený bod. */
interface Draft {
  readonly panel: RoomElevationPanel;
  readonly roomId: string;
  readonly start: SnappedOrigin;
  readonly screen: Vec2;
  readonly drag?: { region: ElevationRegion; edge: RegionEdgeName };
  readonly click?: ElevationRegion;
}

export class RegionInput {
  private draft: Draft | null = null;
  /** Přichycený bod pod kurzorem (kreslení / tažení) pro vodítka a popisek. */
  at: SnappedOrigin | null = null;
  panel: RoomElevationPanel | null = null;
  private moved = false;
  private last: { base: Model; key: string; model: Model | null } | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {}

  get drawing(): 'split' | 'rect' | undefined {
    return this.s.elevationEdit.draw;
  }

  get active(): boolean {
    return !!this.draft;
  }

  hit(screen: Vec2): ElevationRegionHit | null {
    return elevationRegionAt(this.s.model, this.id, this.v.toWorld(screen), EDGE_PX / this.v.s);
  }

  private snapAt(screen: Vec2, alt: boolean, panel?: RoomElevationPanel, skip?: string) {
    const w = this.v.toWorld(screen);
    const p = panel ?? wallPanelAt(this.s.model, this.id, w);
    const roomId = this.s.model.roomElevations[this.id]?.roomId;
    const room = roomId ? this.s.model.rooms[roomId] : undefined;
    if (!p || !room) return null;
    const tol = this.s.elevationEdit.snap && !alt ? SNAP_PX / this.v.s : 0;
    return { panel: p, roomId: room.id, at: snapOnPanel(room, p, w, tol, skip) };
  }

  /** Stisk: kreslení (svislé dělení / obdélník), hrana plochy (tažení), vnitřek plochy (klik). */
  down(screen: Vec2, alt: boolean): boolean {
    if (this.drawing) {
      const r = this.snapAt(screen, alt);
      if (!r) return true;
      this.draft = { panel: r.panel, roomId: r.roomId, start: r.at, screen };
      [this.at, this.panel, this.moved] = [r.at, r.panel, false];
      return true;
    }
    const h = this.hit(screen);
    if (!h) return false;
    const r = this.snapAt(screen, alt, h.region.panel, h.region.region.id);
    if (!r) return false;
    this.draft = h.edge
      ? { panel: r.panel, roomId: r.roomId, start: r.at, screen, drag: { region: h.region, edge: h.edge } }
      : { panel: r.panel, roomId: r.roomId, start: r.at, screen, click: h.region };
    [this.at, this.panel, this.moved] = [r.at, r.panel, false];
    return true;
  }

  move(screen: Vec2, alt: boolean): boolean {
    const d = this.draft;
    if (!d) {
      if (!this.drawing) return false;
      const r = this.snapAt(screen, alt);
      [this.at, this.panel] = r ? [r.at, r.panel] : [null, null];
      return true;
    }
    if (Math.hypot(screen.x - d.screen.x, screen.y - d.screen.y) > DRAG_PX) this.moved = true;
    if (d.click) return true;
    this.at = this.snapAt(screen, alt, d.panel, d.drag?.region.region.id)?.at ?? this.at;
    return true;
  }

  /** Parametry příkazu podle rozpracovaného kreslení / tažení (null = nic). */
  private command(): { name: string; params: object } | null {
    const d = this.draft;
    const at = this.at;
    if (!d || !at) return null;
    if (d.drag && this.moved)
      return {
        name: 'covering.updateRegion',
        params: dragRegionParams(d.drag.region, d.drag.edge, at.point),
      };
    if (d.click || d.drag) return null;
    const brush = this.s.elevationEdit.brush;
    const typed = brush !== undefined ? { typeId: brush } : {};
    if (this.drawing === 'split')
      return {
        name: 'covering.addRegion',
        params: { ...splitRegionParams(d.roomId, d.panel, at.point.x), ...typed },
      };
    if (!this.moved) return null;
    const p = rectRegionParams(d.roomId, d.panel, d.start.point, at.point);
    return p.u1 - p.u0 > 1 && (p.v1 ?? d.panel.box.v1) - p.v0 > 1
      ? { name: 'covering.addRegion', params: { ...p, ...typed } }
      : null;
  }

  up(): boolean {
    const d = this.draft;
    if (!d) return false;
    const c = this.command();
    const r = c && this.s.run(c.name, c.params);
    const id = r && r.ok && !d.drag ? r.created[0] : undefined;
    if (c && id) {
      // Nová plocha: konec kreslení a výběr plochy (info box › typ, smazat).
      delete this.s.elevationEdit.draw;
      const f = c.params as { roomId: string; wallId: string; side: 'ref' | 'opp' };
      this.select({ roomId: f.roomId, wallId: f.wallId, side: f.side }, id);
    }
    // Klik bez tahu do plochy i na její hranu = výběr (malá plocha je při oddálení skoro celá hrana).
    const hit = d.click ?? d.drag?.region;
    if (hit && !this.moved) this.click(hit);
    this.draft = this.last = null;
    this.moved = false;
    return true;
  }

  /** Klik do plochy: se štětcem ji obarví, jinak ji vybere (info box › Povrchy). */
  private click(r: ElevationRegion) {
    const brush = this.s.elevationEdit.brush;
    if (brush !== undefined && brush !== r.region.typeId)
      this.s.run('covering.updateRegion', {
        roomId: r.roomId,
        wallId: r.wallId,
        side: r.side,
        regionId: r.region.id,
        typeId: brush,
      });
    this.select(r, r.region.id);
  }

  private select(f: { roomId: string; wallId: string; side: ElevationRegion['side'] }, region: string) {
    this.s.selection.only('roomIds', [f.roomId]);
    this.s.selection.face = { roomId: f.roomId, wallId: f.wallId, side: f.side, region };
    this.s.changed();
  }

  /** Zkušební model během tažení hrany (náhled přepočtené plochy a spárořezu). */
  previewModel(): Model | null {
    const c = this.draft?.drag && this.moved ? this.command() : null;
    if (!c) return null;
    const key = JSON.stringify(c.params);
    const base = this.s.model;
    if (this.last?.base === base && this.last.key === key) return this.last.model;
    const model = this.s.editor.preview(c.name, c.params);
    this.last = { base, key, model };
    return model;
  }

  /** Obdélník rozpracovaného kreslení (rovina panelu), nebo null. */
  get rect(): { panel: RoomElevationPanel; a: Vec2; b: Vec2 } | null {
    const d = this.draft;
    return d && !d.drag && !d.click && this.drawing === 'rect' && this.at
      ? { panel: d.panel, a: d.start.point, b: this.at.point }
      : null;
  }

  status(screen: Vec2 | null): string | null {
    if (this.drawing) return DRAW_HINT[this.drawing];
    return screen && this.hit(screen) ? REGION_HINT : null;
  }

  cursor(screen: Vec2 | null): string | null {
    if (this.drawing) return 'crosshair';
    const edge = this.draft?.drag?.edge ?? (screen && this.hit(screen)?.edge);
    if (!edge) return null;
    return edge === 'u0' || edge === 'u1' ? 'ew-resize' : 'ns-resize';
  }

  /** Esc nebo zavření okna: konec kreslení i rozpracovaného tažení (bez příkazu). */
  cancel() {
    delete this.s.elevationEdit.draw;
    this.draft = this.last = this.at = this.panel = null;
    this.moved = false;
  }
}
