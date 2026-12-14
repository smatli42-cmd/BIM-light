// Tažení výřezů výkresu obkladu (fronta PR1210-2; Revit / Archicad: výřez na listu se táhne myší): ve Výběru
// jde chytit legendu a orientační půdorys kdekoli, pohled na stěnu za okraj s kótami a nadpisem (obsah pohledu
// patří zónám a dílům). Během tahu se kreslí jen čárkovaný obrys v nové poloze (žádný přepočet výkresu);
// po puštění jeden příkaz roomElevation.moveViewport = jeden krok Zpět. Klik bez tahu výřez vybere a otevře
// nabídku „Odebrat z výkresu“ (VO4; levý klik, pravé tlačítko je zkratka), Delete ho odebere.
import {
  grabViewport,
  roomElevationViewports,
  viewPanels,
  type ElevationViewport,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { activeTool } from '../../session/elevation-tools.ts';
import type { Session } from '../../session/session.ts';

const DRAG_PX = 3;
/** Tolerance kolem výřezu (px). */
const PAD_PX = 4;

export const VIEWPORT_HINT = 'Výřez výkresu: táhni a přesuň ho (pohled na stěnu za nadpis nebo kóty).';

export class ViewportInput {
  private grab: { v: ElevationViewport; start: Vec2; at: Vec2; moved: boolean } | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly vp: Viewport,
    /** Bod plátna → místo nabídky v okně (posun plátna v rámečku). */
    private readonly menuAt: (p: Vec2) => Vec2 = (p) => p,
  ) {}

  /** Vybere výřez v bodě a otevře u něj nabídku; false = tam žádný není. */
  pick(screen: Vec2): boolean {
    const v = this.hit(screen);
    if (!v) return false;
    this.s.elevationEdit.viewport = { id: this.id, key: v.key, menu: this.menuAt(screen) };
    return true;
  }

  get active(): boolean {
    return !!this.grab;
  }

  /** Výřez, který jde v bodě obrazovky chytit (jen nástroj Výběr). */
  hit(screen: Vec2): ElevationViewport | null {
    const e = this.s.model.roomElevations[this.id];
    const room = e && this.s.model.rooms[e.roomId];
    if (!e || !room || activeTool(this.s.elevationEdit) !== 'select') return null;
    const panels = viewPanels(this.s.model, room, e);
    const vps = roomElevationViewports(this.s.model, this.id);
    return grabViewport(vps, panels, this.vp.toWorld(screen), PAD_PX / this.vp.s);
  }

  down(screen: Vec2): boolean {
    const v = this.hit(screen);
    if (!v) return false;
    this.grab = { v, start: screen, at: screen, moved: false };
    return true;
  }

  move(screen: Vec2): boolean {
    const g = this.grab;
    if (!g) return false;
    g.at = screen;
    g.moved ||= Math.hypot(screen.x - g.start.x, screen.y - g.start.y) > DRAG_PX;
    return true;
  }

  /** Posun ve výkrese (mm), zaokrouhlený na 1 mm. */
  private delta(): Vec2 | null {
    const g = this.grab;
    if (!g?.moved) return null;
    const a = this.vp.toWorld(g.start);
    const b = this.vp.toWorld(g.at);
    return { x: Math.round(b.x - a.x), y: Math.round(b.y - a.y) };
  }

  /** Puštění: jeden příkaz; true = tah výřezu skončil (i bez pohybu). */
  up(): boolean {
    const g = this.grab;
    if (!g) return false;
    const by = this.delta();
    this.grab = null;
    if (by && (by.x || by.y))
      this.s.run('roomElevation.moveViewport', { roomElevationId: this.id, key: g.v.key, by });
    else this.s.elevationEdit.viewport = { id: this.id, key: g.v.key, menu: this.menuAt(g.start) };
    return true;
  }

  cancel() {
    this.grab = null;
  }

  status(screen: Vec2 | null): string | null {
    return this.grab || (screen && this.hit(screen)) ? VIEWPORT_HINT : null;
  }

  cursor(screen: Vec2 | null): string | null {
    if (this.grab) return 'grabbing';
    return screen && this.hit(screen) ? 'move' : null;
  }

  /** Vybraný výřez (VO4) – plný obrys; výřez, který na výkrese už není, se nekreslí. */
  private selected(): ElevationViewport | null {
    const sel = this.s.elevationEdit.viewport;
    const key = sel?.id === this.id ? sel.key : null;
    return key ? (roomElevationViewports(this.s.model, this.id).find((v) => v.key === key) ?? null) : null;
  }

  /** Čárkovaný obrys výřezu pod kurzorem nebo taženého výřezu v nové poloze, plný u vybraného. */
  draw(ctx: CanvasRenderingContext2D, mouse: Vec2 | null) {
    const sel = this.grab ? null : this.selected();
    if (sel) this.outline(ctx, sel, { x: 0, y: 0 }, []);
    const v = this.grab?.v ?? (mouse ? this.hit(mouse) : null);
    if (!v || v.key === sel?.key) return;
    this.outline(ctx, v, this.delta() ?? { x: 0, y: 0 }, [6, 4]);
  }

  private outline(ctx: CanvasRenderingContext2D, v: ElevationViewport, d: Vec2, dash: number[]) {
    const a = this.vp.toScreen({ x: v.box.x0 + d.x, y: v.box.y1 + d.y });
    const b = this.vp.toScreen({ x: v.box.x1 + d.x, y: v.box.y0 + d.y });
    ctx.save();
    ctx.strokeStyle = AUX;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(dash);
    ctx.strokeRect(
      Math.min(a.x, b.x) - 4,
      Math.min(a.y, b.y) - 4,
      Math.abs(b.x - a.x) + 8,
      Math.abs(b.y - a.y) + 8,
    );
    ctx.restore();
  }
}
