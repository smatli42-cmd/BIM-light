// Dělení ploch v okně výkresu obkladu (návrh dělení ploch 3.3; Revit Split Face, Archicad Rozdělit): nástroj
// „Dělit“ = klik do dílu nebo pásu zóny dá čáru svisle / vodorovně přes díl pod kurzorem (Shift = přes celou
// plochu), „Plocha“ = tažení obdélníku; tažení dělicí čáry ji posune; klik do dílu ho vybere (Shift přidá
// další – Sloučit), se štětcem ho obarví. Přichycení k rohům, otvorům, hranám zón a dílů počítá jádro
// (`snapOnPanel`), okno jen spustí příkaz covering.divide / addRegion / moveDivider = jeden krok Zpět.
import {
  divideParams,
  divideTargetBox,
  editPanelAt,
  elevationDividerAt,
  elevationPartAt,
  freeLineBlocked,
  moveDividerParams,
  rectRegionParams,
  snapOnPanel,
  wallPanelAt,
  type ElevationDividerHit,
  type ElevationPart,
  type Model,
  type RoomElevationPanel,
  type SnappedOrigin,
  type Vec2,
  type Wall,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { actionDone, flatsOn } from '../../session/elevation-tools.ts';
import { clickPart, selectDivider, selectParts } from './part-actions.ts';
import { FreeDivide } from './free-divide.ts';
import { divideHint, DRAW_HINT, LINE_HINT, PART_HINT } from './region-hints.ts';

export { DRAW_HINT } from './region-hints.ts';

const EDGE_PX = 5;
const SNAP_PX = 10;
const DRAG_PX = 3;

/** Kreslení nebo tažení: panel, začátek (rovina panelu) a aktuální přichycený bod. */
interface Draft {
  readonly panel: RoomElevationPanel;
  readonly roomId: string;
  readonly start: SnappedOrigin;
  readonly screen: Vec2;
  readonly drag?: ElevationDividerHit;
  readonly click?: ElevationPart;
}

export class RegionInput {
  private draft: Draft | null = null;
  /** Přichycený bod pod kurzorem (kreslení / tažení) pro vodítka a popisek. */
  at: SnappedOrigin | null = null;
  panel: RoomElevationPanel | null = null;
  /** Shift při posledním pohybu (Dělit přes celou plochu, výběr dalšího dílu). */
  shift = false;
  private moved = false;
  private last: { base: Model; key: string; model: Model | null } | null = null;
  /** Šikmá čára nástroje Dělit (dva body přes kreslicí motor). */
  readonly free: FreeDivide;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {
    this.free = new FreeDivide(s, id, v);
  }

  /** Kreslí se šikmá čára (Dělit, směr šikmo)? */
  get freeOn(): boolean {
    this.syncDir();
    return this.drawing === 'divide' && this.s.elevationEdit.divideDir === 'free';
  }

  private dirSeen: string | undefined;

  /** Změna směru (mezerník, tlačítko ve štítku): rozkreslená šikmá čára se zahodí, nepokračuje ze starého bodu. */
  private syncDir() {
    const d = this.drawing === 'divide' ? this.s.elevationEdit.divideDir : undefined;
    if (d === this.dirSeen) return;
    this.dirSeen = d;
    this.free.cancel();
  }

  get drawing(): 'divide' | 'rect' | undefined {
    return this.s.elevationEdit.draw;
  }

  get dir(): 'v' | 'h' {
    const d = this.s.elevationEdit.divideDir;
    return d === 'h' ? 'h' : 'v';
  }

  get active(): boolean {
    return !!this.draft;
  }

  partAt(screen: Vec2): ElevationPart | null {
    return elevationPartAt(this.s.model, this.id, this.v.toWorld(screen), flatsOn());
  }

  lineAt(screen: Vec2): ElevationDividerHit | null {
    return elevationDividerAt(this.s.model, this.id, this.v.toWorld(screen), EDGE_PX / this.v.s, flatsOn());
  }

  private room() {
    const roomId = this.s.model.roomElevations[this.id]?.roomId;
    return roomId ? this.s.model.rooms[roomId] : undefined;
  }

  private snapAt(screen: Vec2, alt: boolean, panel?: RoomElevationPanel, skip?: string) {
    const w = this.v.toWorld(screen);
    // Dělit i na podlaze a stropu (D3b); obdélník Plocha jen na líci stěny.
    const flats = this.drawing === 'divide' && flatsOn();
    const p = panel ?? editPanelAt(this.s.model, this.id, w, flats);
    const room = this.room();
    if (!p || !room) return null;
    const tol = this.s.elevationEdit.snap && !alt ? SNAP_PX / this.v.s : 0;
    return { panel: p, roomId: room.id, at: snapOnPanel(room, p, w, tol, skip) };
  }

  /** Stisk: kreslení (Dělit / obdélník), dělicí čára (tažení), vnitřek dílu (klik). */
  down(screen: Vec2, alt: boolean, shift = false): boolean {
    this.shift = shift;
    if (this.freeOn) return (this.free.down(this.v.toWorld(screen), alt, shift), true);
    if (this.drawing) {
      const r = this.snapAt(screen, alt);
      if (!r) return true;
      this.draft = { panel: r.panel, roomId: r.roomId, start: r.at, screen };
      [this.at, this.panel, this.moved] = [r.at, r.panel, false];
      return true;
    }
    const line = this.lineAt(screen);
    const part = line ? null : this.partAt(screen);
    const panel = line?.panel ?? part?.panel;
    if (!panel) return false;
    const r = this.snapAt(screen, alt, panel, line?.boundary.id);
    if (!r) return false;
    this.draft = {
      panel: r.panel,
      roomId: r.roomId,
      start: r.at,
      screen,
      ...(line ? { drag: line } : part ? { click: part } : {}),
    };
    [this.at, this.panel, this.moved] = [r.at, r.panel, false];
    return true;
  }

  move(screen: Vec2, alt: boolean, shift = false): boolean {
    this.shift = shift;
    if (this.freeOn) return (this.free.move(this.v.toWorld(screen), alt, shift), true);
    // Jiný nástroj nebo směr: rozkreslená šikmá čára se zahodí (nepokračuje po návratu ze starého bodu).
    if (this.free.panel) this.free.cancel();
    const d = this.draft;
    if (!d) {
      if (!this.drawing) return false;
      const r = this.snapAt(screen, alt);
      [this.at, this.panel] = r ? [r.at, r.panel] : [null, null];
      return true;
    }
    if (Math.hypot(screen.x - d.screen.x, screen.y - d.screen.y) > DRAG_PX) this.moved = true;
    if (d.click) return true;
    this.at = this.snapAt(screen, alt, d.panel, d.drag?.boundary.id)?.at ?? this.at;
    return true;
  }

  /** Parametry příkazu podle rozpracovaného kreslení / tažení (null = nic). */
  private command(): { name: string; params: object } | null {
    const d = this.draft;
    const at = this.at;
    if (!d || !at) return null;
    if (d.drag)
      return this.moved
        ? {
            name: 'covering.moveDivider',
            params: moveDividerParams(this.s.model, d.drag, at.point, d.start.point),
          }
        : null;
    if (d.click) return null;
    if (this.drawing === 'divide')
      return {
        name: 'covering.divide',
        params: divideParams(d.roomId, d.panel, this.dir, at.point, { surface: this.shift }),
      };
    if (!this.moved) return null;
    const brush = this.s.elevationEdit.brush;
    const typed = brush !== undefined ? { typeId: brush } : {};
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
    // Po dělení a obdélníku zpět na Výběr (zamčený nástroj zůstane); nový díl obdélníkem se vybere.
    if (c && r?.ok && c.name !== 'covering.moveDivider') actionDone(this.s.elevationEdit);
    if (c && r?.ok && c.name === 'covering.addRegion' && r.created[0]) {
      const f = c.params as { roomId: string; wallId: string; side: 'ref' | 'opp' };
      selectParts(this.s, { roomId: f.roomId, wallId: f.wallId, side: f.side }, [r.created[0]]);
    }
    if (d.click && !this.moved) clickPart(this.s, d.click, this.shift);
    if (d.drag && !this.moved) selectDivider(this.s, d.drag);
    this.draft = this.last = null;
    this.moved = false;
    return true;
  }

  /** Zkušební model během tažení čáry (náhled přepočtených dílů a spárořezu). */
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

  /** Náhled čáry nástroje Dělit: obálka cíle (díl, buňka, celá plocha) v rovině panelu. */
  get divideBox(): { u0: number; u1: number; v0: number; v1: number } | null {
    const room = this.room();
    if (this.drawing !== 'divide' || !this.panel || !this.at || !room) return null;
    return divideTargetBox(room, this.panel, this.at.point, this.shift);
  }

  /** Šikmo nad obloukovou stěnou: důvod, proč tu nejde (jinak null). */
  private arcAt(screen: Vec2): string | null {
    const id = wallPanelAt(this.s.model, this.id, this.v.toWorld(screen))?.wallId;
    const el = id ? this.s.model.elements[id] : undefined;
    return freeLineBlocked(el?.category === 'wall' ? (el as Wall) : undefined);
  }

  status(screen: Vec2 | null): string | null {
    if (this.freeOn) return (screen && this.arcAt(screen)) ?? this.free.hint();
    if (this.drawing === 'divide') return divideHint(this.s.elevationEdit.divideDir ?? 'v');
    if (this.drawing) return DRAW_HINT[this.drawing];
    if (!screen) return null;
    return this.lineAt(screen) ? LINE_HINT : this.partAt(screen) ? PART_HINT : null;
  }

  cursor(screen: Vec2 | null): string | null {
    if (this.drawing) return 'crosshair';
    const line = this.draft?.drag ?? (screen && !this.draft ? this.lineAt(screen) : null);
    if (!line) return null;
    return line.boundary.dir === 'v' ? 'ew-resize' : line.boundary.dir === 'h' ? 'ns-resize' : 'move';
  }

  /** Esc nebo zavření okna: konec kreslení i rozpracovaného tažení (bez příkazu). */
  cancel() {
    delete this.s.elevationEdit.draw;
    delete this.s.elevationEdit.menu;
    this.free.cancel();
    this.draft = this.last = this.at = this.panel = null;
    this.moved = false;
  }
}
