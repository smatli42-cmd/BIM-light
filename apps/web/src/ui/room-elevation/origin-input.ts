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
import { ElevationDrag } from './elevation-drag.ts';

/** Zásah do úchytu (px) a dosah přichycení (px). */
const HIT_PX = 10;
const SNAP_PX = 10;

export const ORIGIN_HINT =
  'Počátek spárořezu: táhni úchyt – přichytí se na roh, střed stěny, osu okna, hranu zóny (Alt volně); ' +
  'nebo „Posunout počátek“ a klikni na bod.';
const PICK_HINT =
  'Klikni na bod stěny, kde má začínat spárořez (roh / střed dlaždice podle zarovnání typu); ' +
  'přichytí se na roh, střed, osu okna a hranu zóny, Alt volně. Esc konec.';

export class OriginInput {
  private origin: ElevationOrigin | null = null;
  readonly tah: ElevationDrag;
  /** Přesun pod kurzorem: tažení, nebo najetí v režimu „Posunout počátek“ (vodítka a popisek). */
  shown: OriginMove | null = null;
  /** Panel, ve kterém se počátek posouvá (vodítka jen přes něj). */
  shownPanel: RoomElevationPanel | null = null;
  private last: { base: Model; key: string; model: Model | null } | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {
    this.tah = new ElevationDrag(v);
  }

  get picking(): boolean {
    return !!this.s.elevationEdit.pickOrigin;
  }

  get active(): boolean {
    return this.tah.active;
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
    this.tah.start(screen, {
      preview: (d, free) => {
        const r = free ? d : { x: roundTo(d.x), y: roundTo(d.y) };
        this.shown = this.keepAxis(o, this.moveTo(o, { x: o.at.x + r.x, y: o.at.y + r.y }, free), d);
      },
      clear: () => (this.shown = this.shownPanel = null),
      commit: () => {
        const m = this.shown;
        if (m && Math.hypot(m.at.x - o.at.x, m.at.y - o.at.y) > 0.05)
          this.s.run('covering.setOrigin', m.params);
      },
      click: () => undefined,
    });
    return true;
  }

  /** Tah držený v jedné ose (Shift, číslo ve směru osy): přichycení druhou osu nepohne. */
  private keepAxis(o: ElevationOrigin, m: OriginMove | null, d: Vec2): OriginMove | null {
    const room = this.s.model.rooms[o.roomId];
    if (!m || !room || (d.x && d.y)) return m;
    const at = d.y ? { x: o.at.x, y: m.at.y } : { x: m.at.x, y: o.at.y };
    const r = moveOrigin(room, o, at, 0);
    const { u, v } = m.snapped;
    return { ...r, snapped: { ...r.snapped, ...(d.y ? { v } : { u }) } };
  }

  move(screen: Vec2, alt: boolean, shift = false): boolean {
    if (!this.tah.active) {
      if (!this.picking) return false;
      const at = this.v.toWorld(screen);
      const p = originUnder(this.s.model, this.id, at);
      this.shown = p && this.moveTo(p, at, alt);
      if (!p) this.shownPanel = null;
      return true;
    }
    this.tah.move(screen, alt, shift);
    return this.tah.moved;
  }

  up(): boolean {
    if (!this.origin) return false;
    this.tah.up();
    this.settle();
    return true;
  }

  /** Číslo a Enter během tahu úchytu. */
  key(k: string): boolean {
    const used = this.tah.key(k);
    if (used) this.settle();
    return used;
  }

  private settle() {
    if (this.tah.active) return;
    this.origin = this.shown = this.shownPanel = this.last = null;
  }

  /** Zkušební model během tažení; stejný posun = tentýž model (fronta R1207-4). */
  previewModel(): Model | null {
    const m = this.tah.moved || this.picking ? this.shown : null;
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
    if (this.tah.moved) return ORIGIN_HINT;
    return screen && this.hit(screen) ? ORIGIN_HINT : null;
  }

  cursor(screen: Vec2 | null): string | null {
    if (this.picking) return 'crosshair';
    return this.tah.moved || (screen && this.hit(screen)) ? 'move' : null;
  }

  /** Esc nebo zavření okna: konec výběru bodu i rozpracovaného tažení (bez příkazu). */
  cancel() {
    delete this.s.elevationEdit.pickOrigin;
    this.drop();
  }

  /** Zahodí rozpracovaný tah, nástroj zůstane. */
  drop() {
    this.tah.cancel();
    this.origin = this.shown = this.shownPanel = this.last = null;
  }
}
