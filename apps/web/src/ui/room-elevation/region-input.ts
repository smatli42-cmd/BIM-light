// Dělení ploch v okně výkresu obkladu (návrh dělení ploch 3.3; Revit Split Face, Archicad Rozdělit): nástroj
// „Dělit“ = klik do dílu nebo pásu zóny dá čáru svisle / vodorovně přes díl pod kurzorem (Shift = přes celou
// plochu), „Plocha“ = tažení obdélníku; tažení dělicí čáry ji posune; klik do dílu ho vybere (Shift přidá
// další – Sloučit), se štětcem ho obarví. Přichycení k rohům, otvorům, hranám zón a dílů počítá jádro
// (`snapOnPanel`), okno jen spustí příkaz covering.divide / addRegion / moveDivider = jeden krok Zpět.
import {
  divideParams,
  divideTargetBox,
  elevationDividerAt,
  elevationPartAt,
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
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { selectParts } from './part-actions.ts';

const EDGE_PX = 5;
const SNAP_PX = 10;
const DRAG_PX = 3;

export const DRAW_HINT = {
  divide:
    'Dělit: klikni do dílu nebo pásu zóny – čára přes díl pod kurzorem (mezerník = svisle / vodorovně, ' +
    'Shift = přes celou plochu); přichytí se na rohy, střed, osu a hrany okna, hrany zón a dílů (Alt volně). ' +
    'Esc konec.',
  rect:
    'Plocha: táhni obdélník na stěně (např. kout sprchy, čtverec uprostřed); přichytí se na rohy, otvory, ' +
    'hrany zón a dílů (Alt volně). Díl má vlastní typ a vlastní počátek spárořezu. Esc konec.',
} as const;
const PART_HINT =
  'Díl plochy: klik vybere (Shift přidá další – Sloučit), pravé tlačítko = menu, typ z lišty = štětec, Delete zruší dělení.';
const LINE_HINT =
  'Dělicí čára: táhni ji (posune hranici dílů); zruší ji Zrušit dělení dílu (info box, menu, Delete).';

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

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {}

  get drawing(): 'divide' | 'rect' | undefined {
    return this.s.elevationEdit.draw;
  }

  get dir(): 'v' | 'h' {
    return this.s.elevationEdit.divideDir ?? 'v';
  }

  get active(): boolean {
    return !!this.draft;
  }

  partAt(screen: Vec2): ElevationPart | null {
    return elevationPartAt(this.s.model, this.id, this.v.toWorld(screen));
  }

  lineAt(screen: Vec2): ElevationDividerHit | null {
    return elevationDividerAt(this.s.model, this.id, this.v.toWorld(screen), EDGE_PX / this.v.s);
  }

  private room() {
    const roomId = this.s.model.roomElevations[this.id]?.roomId;
    return roomId ? this.s.model.rooms[roomId] : undefined;
  }

  private snapAt(screen: Vec2, alt: boolean, panel?: RoomElevationPanel, skip?: string) {
    const w = this.v.toWorld(screen);
    const p = panel ?? wallPanelAt(this.s.model, this.id, w);
    const room = this.room();
    if (!p || !room) return null;
    const tol = this.s.elevationEdit.snap && !alt ? SNAP_PX / this.v.s : 0;
    return { panel: p, roomId: room.id, at: snapOnPanel(room, p, w, tol, skip) };
  }

  /** Stisk: kreslení (Dělit / obdélník), dělicí čára (tažení), vnitřek dílu (klik). */
  down(screen: Vec2, alt: boolean, shift = false): boolean {
    this.shift = shift;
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
        ? { name: 'covering.moveDivider', params: moveDividerParams(this.s.model, d.drag, at.point) }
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
    if (c && r?.ok && c.name === 'covering.addRegion' && r.created[0]) {
      // Nový díl obdélníkem: konec kreslení a výběr dílu (info box › typ, dělení). Dělit zůstává zapnutý.
      delete this.s.elevationEdit.draw;
      const f = c.params as { roomId: string; wallId: string; side: 'ref' | 'opp' };
      selectParts(this.s, { roomId: f.roomId, wallId: f.wallId, side: f.side }, [r.created[0]]);
    }
    if (d.click && !this.moved) this.click(d.click);
    this.draft = this.last = null;
    this.moved = false;
    return true;
  }

  /** Klik do dílu: se štětcem ho obarví, jinak ho vybere (Shift přidá / ubere k výběru). */
  private click(p: ElevationPart) {
    const brush = this.s.elevationEdit.brush;
    if (brush !== undefined && brush !== p.part.typeId)
      this.s.run('covering.setPart', {
        roomId: p.roomId,
        surface: p.surface,
        partId: p.part.id,
        typeId: brush,
      });
    const f = this.s.selection.face;
    const same = f && f.roomId === p.roomId && f.wallId === p.wallId && f.side === p.side;
    const had = same && f.region ? [f.region, ...(f.parts ?? [])] : [];
    const ids = !this.shift
      ? [p.part.id]
      : had.includes(p.part.id)
        ? had.filter((x) => x !== p.part.id)
        : [...had, p.part.id];
    selectParts(this.s, p, ids);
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

  status(screen: Vec2 | null): string | null {
    if (this.drawing) return DRAW_HINT[this.drawing];
    if (!screen) return null;
    return this.lineAt(screen) ? LINE_HINT : this.partAt(screen) ? PART_HINT : null;
  }

  cursor(screen: Vec2 | null): string | null {
    if (this.drawing) return 'crosshair';
    const line = this.draft?.drag ?? (screen && !this.draft ? this.lineAt(screen) : null);
    if (!line) return null;
    return line.boundary.dir === 'v' ? 'ew-resize' : 'ns-resize';
  }

  /** Esc nebo zavření okna: konec kreslení i rozpracovaného tažení (bez příkazu). */
  cancel() {
    delete this.s.elevationEdit.draw;
    delete this.s.elevationEdit.menu;
    this.draft = this.last = this.at = this.panel = null;
    this.moved = false;
  }
}
