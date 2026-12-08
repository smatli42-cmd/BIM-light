// Počátek spárořezu v okně výkresu obkladu (krok B připomínek 2026-12-07; ArchiTiles „počátek kladení“,
// Revit posun vzoru): tažení úchytu počátku s přichycením k rohům, středu stěny, osám a hranám otvorů
// a hranám zón (jádro `moveOrigin`, Alt volně po 0,1 mm), nebo „Posunout počátek“ v liště = další klik do
// stěny dá počátek do bodu. Po puštění / kliknutí jeden příkaz covering.setOrigin = jeden krok Zpět.
import {
  elevationOrigins,
  moveOrigin,
  originUnder,
  roundTo,
  type ElevationOrigin,
  type Model,
  type OriginMove,
  type RoomElevationPanel,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { actionDone } from '../../session/elevation-tools.ts';

/** Zásah do úchytu (px), práh tažení (px) a dosah přichycení (px). */
const HIT_PX = 10;
const DRAG_PX = 3;
const SNAP_PX = 10;

export const ORIGIN_HINT =
  'Počátek spárořezu: táhni úchyt – přichytí se na roh, střed stěny, osu okna, hranu zóny (Alt volně); ' +
  'nebo „Posunout počátek“ a klikni na bod.';
const PICK_HINT =
  'Klikni na bod stěny, kde má začínat spárořez (roh / střed dlaždice podle zarovnání typu); ' +
  'přichytí se na roh, střed, osu okna a hranu zóny, Alt volně. Esc konec.';

export class OriginInput {
  private origin: ElevationOrigin | null = null;
  private start: Vec2 | null = null;
  private dragging = false;
  /** Přesun pod kurzorem: tažení, nebo najetí v režimu „Posunout počátek“ (vodítka a popisek). */
  shown: OriginMove | null = null;
  /** Panel, ve kterém se počátek posouvá (vodítka jen přes něj). */
  shownPanel: RoomElevationPanel | null = null;
  private last: { base: Model; key: string; model: Model | null } | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {}

  get picking(): boolean {
    return !!this.s.elevationEdit.pickOrigin;
  }

  get active(): boolean {
    return !!this.origin;
  }

  /** Úchyt počátku pod kurzorem (px obrazovky). */
  hit(screen: Vec2): ElevationOrigin | null {
    let best: ElevationOrigin | null = null;
    let dist = HIT_PX;
    for (const o of elevationOrigins(this.s.model, this.id)) {
      const c = this.v.toScreen(o.at);
      const d = Math.hypot(c.x - screen.x, c.y - screen.y);
      if (d <= dist) [best, dist] = [o, d];
    }
    return best;
  }

  private tol(alt: boolean) {
    return this.s.elevationEdit.snap && !alt ? SNAP_PX / this.v.s : 0;
  }

  private moveTo(o: ElevationOrigin, target: Vec2, alt: boolean): OriginMove | null {
    const room = this.s.model.rooms[o.roomId];
    this.shownPanel = o.panel;
    return room ? moveOrigin(room, o, target, this.tol(alt)) : null;
  }

  /** Stisk: úchyt začne tažení, v režimu výběru bodu klik posune počátek; true = převzato. */
  down(screen: Vec2, alt: boolean): boolean {
    if (this.picking) {
      const at = this.v.toWorld(screen);
      const o = originUnder(this.s.model, this.id, at);
      const m = o && this.moveTo(o, alt ? at : { x: roundTo(at.x), y: roundTo(at.y) }, alt);
      if (m) {
        this.s.run('covering.setOrigin', m.params);
        actionDone(this.s.elevationEdit);
        this.shown = this.shownPanel = null;
        this.s.changed();
      }
      return true;
    }
    const o = this.hit(screen);
    if (!o) return false;
    this.origin = o;
    this.start = screen;
    this.dragging = false;
    return true;
  }

  move(screen: Vec2, alt: boolean): boolean {
    const o = this.origin;
    if (!o || !this.start) {
      if (!this.picking) return false;
      const at = this.v.toWorld(screen);
      const p = originUnder(this.s.model, this.id, at);
      this.shown = p && this.moveTo(p, at, alt);
      if (!p) this.shownPanel = null;
      return true;
    }
    if (Math.hypot(screen.x - this.start.x, screen.y - this.start.y) > DRAG_PX) this.dragging = true;
    if (!this.dragging) return false;
    const d = { x: (screen.x - this.start.x) / this.v.s, y: -(screen.y - this.start.y) / this.v.s };
    const r = alt ? d : { x: roundTo(d.x), y: roundTo(d.y) };
    this.shown = this.moveTo(o, { x: o.at.x + r.x, y: o.at.y + r.y }, alt);
    return true;
  }

  up(): boolean {
    if (!this.origin) return false;
    const m = this.shown;
    if (this.dragging && m && Math.hypot(m.at.x - this.origin.at.x, m.at.y - this.origin.at.y) > 0.05)
      this.s.run('covering.setOrigin', m.params);
    this.origin = this.start = this.shown = this.shownPanel = this.last = null;
    this.dragging = false;
    return true;
  }

  /** Zkušební model během tažení; stejný posun = tentýž model (fronta R1207-4). */
  previewModel(): Model | null {
    const m = this.dragging || this.picking ? this.shown : null;
    if (!m) return null;
    const key = JSON.stringify(m.params);
    const base = this.s.model;
    if (this.last?.base === base && this.last.key === key) return this.last.model;
    const model = this.s.editor.preview('covering.setOrigin', m.params);
    this.last = { base, key, model };
    return model;
  }

  /** Nápověda do stavového řádku (null = nic k počátku pod kurzorem). */
  status(screen: Vec2 | null): string | null {
    if (this.picking) return PICK_HINT;
    if (this.dragging) return ORIGIN_HINT;
    return screen && this.hit(screen) ? ORIGIN_HINT : null;
  }

  cursor(screen: Vec2 | null): string | null {
    if (this.picking) return 'crosshair';
    return this.dragging || (screen && this.hit(screen)) ? 'move' : null;
  }

  /** Esc nebo zavření okna: konec výběru bodu i rozpracovaného tažení (bez příkazu). */
  cancel() {
    delete this.s.elevationEdit.pickOrigin;
    this.origin = this.start = this.shown = this.shownPanel = this.last = null;
    this.dragging = false;
  }
}
