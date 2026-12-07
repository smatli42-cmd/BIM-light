// Myš v okně výkresu obkladu (prvky stavby 9): tažení křížku počátku spárořezu (zaokrouhleně na mm, Alt
// přesně) s náhledem zkušebním příkazem, po puštění jeden příkaz covering.setOrigin = jeden krok Zpět
// (stejný příkaz jako tažení v půdorysu). Hranice a pásy zón povrchů obslouží `ZoneInput` (výška obkladu,
// výběr, štětec). Prostřední tlačítko nebo tah mimo křížek a hranici posune výkres, klik bez tahu vybere zónu.
import {
  elevationOrigins,
  originParams,
  roundTo,
  type ElevationOrigin,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { ZoneInput } from './zone-input.ts';

/** Zásah do křížku (px) a práh tažení (px). */
const HIT_PX = 10;
const DRAG_PX = 3;

export class ElevationInput {
  private origin: ElevationOrigin | null = null;
  private start: Vec2 | null = null;
  private delta: Vec2 = { x: 0, y: 0 };
  private dragging = false;
  private pan: Vec2 | null = null;
  /** Stisk do pásu zóny: bez tahu = klik (výběr / štětec), s tahem posun výkresu. */
  private click: { at: Vec2; ctrl: boolean } | null = null;
  readonly zones: ZoneInput;
  /** Poslední zkušební model: stejný posun nad stejným modelem = tentýž náhled i kresba z mezipaměti. */
  private last: { base: Model; key: string; model: Model | null } | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {
    this.zones = new ZoneInput(s, id, v);
  }

  get panning(): boolean {
    return !!this.pan;
  }

  /** Křížek pod kurzorem (px obrazovky). */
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

  down(screen: Vec2, button: number, ctrl = false) {
    const o = button === 0 ? this.hit(screen) : null;
    this.click = null;
    if (o) {
      this.origin = o;
      this.start = screen;
      this.delta = { x: 0, y: 0 };
      this.dragging = false;
    } else if (button === 0 && this.zones.down(screen, ctrl)) return;
    else if (button === 0 || button === 1) {
      this.pan = screen;
      if (button === 0) this.click = { at: screen, ctrl };
    }
  }

  move(screen: Vec2, alt: boolean): boolean {
    if (this.zones.active) return this.zones.move(screen, alt);
    const c = this.click;
    if (c && Math.hypot(screen.x - c.at.x, screen.y - c.at.y) > DRAG_PX) this.click = null;
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return true;
    }
    if (!this.origin || !this.start) return false;
    if (Math.hypot(screen.x - this.start.x, screen.y - this.start.y) > DRAG_PX) this.dragging = true;
    if (!this.dragging) return false;
    const d = { x: (screen.x - this.start.x) / this.v.s, y: -(screen.y - this.start.y) / this.v.s };
    this.delta = alt ? d : { x: roundTo(d.x), y: roundTo(d.y) };
    return true;
  }

  up() {
    if (this.zones.active) return this.zones.up();
    if (this.click) this.zones.click(this.click.at, this.click.ctrl);
    this.click = null;
    const o = this.origin;
    if (o && this.dragging && Math.hypot(this.delta.x, this.delta.y) > 0.5)
      this.s.run('covering.setOrigin', originParams(o, this.delta));
    this.origin = this.start = this.pan = null;
    this.dragging = false;
    this.last = null;
  }

  /**
   * Zkušební model během tažení (náhled přepočteného spárořezu), jinak null. Snímky se stejným posunem
   * (zaokrouhleno na mm) dostanou tentýž model, takže se spárořez ani kresba pohledu nepočítají znovu
   * (fronta R1207-4).
   */
  previewModel(): Model | null {
    const z = this.zones.previewModel();
    if (z) return z;
    const o = this.origin;
    if (!o || !this.dragging) return null;
    const params = originParams(o, this.delta);
    const key = JSON.stringify(params);
    const base = this.s.model;
    if (this.last?.base === base && this.last.key === key) return this.last.model;
    const model = this.s.editor.preview('covering.setOrigin', params);
    this.last = { base, key, model };
    return model;
  }

  /** Kurzor: nad křížkem ruka s křížem (move), nad hranicí zóny svislé tažení, při posunu ručička. */
  cursor(screen: Vec2 | null): string {
    if (this.pan && !this.click) return 'grabbing';
    if (this.dragging || (screen && this.hit(screen))) return 'move';
    return this.zones.cursor(screen) ?? 'default';
  }
}
