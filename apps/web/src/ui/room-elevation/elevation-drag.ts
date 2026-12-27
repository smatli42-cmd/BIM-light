// Tah ve výkresu obkladu přes společnou službu `PlaneDrag` (standard ručního kreslení, etapa RK4): počátek
// spárořezu, dělicí čára, hranice zóny a výřez mají stejné chování – číslo psané během tahu je posun o přesnou
// délku ve směru tahu (Enter potvrdí, Backspace maže, i po puštění myši), Shift drží 0° / 90°, Alt bez
// přichycení, Esc tah zruší. Náhled nic nemění v modelu; po puštění jeden příkaz = jeden krok Zpět.
import type { Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { PlaneDrag, type PlaneDragHost } from '../../interaction/plane-drag.ts';
import { polarPoint } from './free-divide.ts';

export interface ElevationDragHost {
  /** Náhled posunu od začátku tahu (mm výkresu); `free` = Alt nebo napsané číslo. */
  preview(delta: Vec2, free: boolean): void;
  /** Konec náhledu (Esc, další krok). */
  clear(): void;
  commit(): void;
  click(): void;
  readonly axis?: 'x' | 'y';
  /** Posun pro napsané číslo, neměří-li se od místa chycení; `dir` = jednotkový směr tahu. */
  typedDelta?(v: number, dir: Vec2): Vec2;
}

const ORIGIN: Vec2 = { x: 0, y: 0 };

/** Směr tahu pro napsané číslo: přitažený ke kroku 15°, aby mírně šikmý tah neposunul i druhou osu. */
function direction(delta: Vec2): Vec2 {
  const len = Math.hypot(delta.x, delta.y);
  if (len < 1e-9) return { x: 1, y: 0 };
  // Úhel se počítá na dlouhém vektoru – `polarPoint` krátké úsečky nechává být.
  const p = polarPoint(ORIGIN, { x: (delta.x / len) * 1000, y: (delta.y / len) * 1000 });
  return { x: p.x / 1000, y: p.y / 1000 };
}

export class ElevationDrag {
  private drag: PlaneDrag | null = null;
  private from: { screen: Vec2; world: Vec2; axis: 'x' | 'y' | undefined } | null = null;
  /** Tah už se pohnul (jinak je to klik). */
  moved = false;
  /** Myš je puštěná a tah čeká na Enter (i když se číslo mezitím smazalo). */
  private released = false;

  constructor(private readonly v: Viewport) {}

  get active(): boolean {
    return !!this.drag?.active;
  }

  get waiting(): boolean {
    return this.active && this.released;
  }

  /** Napsané číslo (mm) nebo null. */
  get typed(): string | null {
    return this.active ? (this.drag?.view().typed ?? null) : null;
  }

  start(screen: Vec2, host: ElevationDragHost) {
    let last: Vec2 = { x: 1, y: 0 };
    const world = this.v.toWorld(screen);
    const plane: PlaneDragHost = {
      axis: host.axis ?? null,
      begin: () => (this.moved = true),
      rollback: () => host.clear(),
      apply: (delta, free) => {
        last = delta;
        host.preview(delta, free);
        return { at: { x: world.x + delta.x, y: world.y + delta.y }, label: null };
      },
      commit: () => host.commit(),
      click: () => host.click(),
      cancel: () => host.clear(),
      typedDelta: (n) => {
        const dir = direction(last);
        return host.typedDelta?.(n, dir) ?? { x: dir.x * n, y: dir.y * n };
      },
    };
    this.moved = this.released = false;
    this.from = { screen, world, axis: host.axis };
    this.drag = new PlaneDrag(plane, world, screen);
  }

  move(screen: Vec2, alt: boolean, shift: boolean) {
    const f = this.from;
    if (!f || !this.drag) return;
    let px = screen;
    const [dx, dy] = [Math.abs(px.x - f.screen.x), Math.abs(px.y - f.screen.y)];
    // Jedna osa (hranice zóny) nebo Shift (0° / 90°): druhá souřadnice zůstane na začátku tahu.
    const axis = f.axis ?? (shift ? (dx >= dy ? 'x' : 'y') : null);
    if (axis) px = axis === 'x' ? { x: px.x, y: f.screen.y } : { x: f.screen.x, y: px.y };
    this.drag.move(this.v.toWorld(px), px, alt);
  }

  /** Puštění myši; s napsaným číslem tah čeká na Enter nebo Esc. */
  up() {
    this.drag?.up();
    this.released = true;
    this.settle();
  }

  /** Číslice, Backspace a Enter během tahu (Esc obslouží okno – zruší tah i nástroj jako dřív). */
  key(k: string): boolean {
    if (k === 'Escape' || !this.active || !this.drag?.key(k)) return false;
    this.settle();
    return true;
  }

  cancel() {
    this.drag?.key('Escape');
    this.drag = this.from = null;
    this.moved = this.released = false;
  }

  private settle() {
    if (this.active) return;
    this.drag = this.from = null;
    this.moved = this.released = false;
  }
}
