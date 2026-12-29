// Tah v rovině plochy (standard-rucni-kresleni 2.3–2.12, etapa RK2): společný kus služby interakce pro plochy
// mimo půdorys (editor skříně). Plocha dodá převod souřadnic a hostitele tahu (co tah dělá a k čemu se
// přichytí); služba dá jednotné chování: tah začíná po 4 px, Alt = bez přichycení, číslo psané během tahu =
// posun o přesnou délku ve směru tahu (Enter potvrdí, Backspace maže znak), Esc tah zruší, celý tah = jeden
// krok Zpět. Bez DOM – události dostává převedené (souřadnice plochy v mm a px).
import type { Vec2 } from '@bim-light/core';
import { DRAG_PX } from './mode.ts';

/** Výsledek jednoho kroku tahu: kde je přichycený bod, popisek přichycení a vodítka (mm plochy). */
export interface PlaneDragStep {
  readonly at: Vec2;
  readonly label: string | null;
  readonly guides?: readonly (readonly [Vec2, Vec2])[];
}

export interface PlaneDragHost {
  /** Posun od začátku tahu (mm plochy); `free` = bez přichycení (Alt nebo zadané číslo). Provede náhled. */
  apply(delta: Vec2, free: boolean): PlaneDragStep | null;
  /** Začátek změn (značka pro Zpět), zrušení změn tahu, potvrzení jako jeden krok. */
  begin(): void;
  rollback(): void;
  commit(): void;
  /** Puštění bez tahu = klik. */
  click(): void;
  /** Esc: tah zrušený (po rollback) – ať se překreslí i ostatní okna. */
  cancel?(): void;
  /** Tah jen po jedné ose plochy (police nahoru / dolů, bok do stran). */
  readonly axis?: 'x' | 'y' | null;
  /** Klik bez tahu úchop „zvedne“ (AutoCAD hot grip): bod sleduje myš bez držení tlačítka, číslo + Enter
   * nebo druhý klik potvrdí, Esc zruší. Bez volby je klik bez tahu výběr (`click`). */
  readonly pickUp?: boolean;
  /** Význam čísla psaného během tahu, není-li to délka posunu: velikost dílu před dělením (editor okna, RK6).
   * Vrací posun od začátku tahu. */
  typedDelta?(v: number): Vec2;
}

export interface PlaneDragView {
  readonly snap: { readonly point: Vec2; readonly label: string | null } | null;
  readonly guides: readonly (readonly [Vec2, Vec2])[];
  /** Rozepsané číslo (mm) u kurzoru, null = nepíše se. */
  readonly typed: string | null;
}

const NUM = /^[0-9.,-]$/;

/** Tah, který právě mění model (živý náhled se při každém pohybu vrací ke značce na začátku tahu). */
let running: PlaneDrag | null = null;
const started = (drag: PlaneDrag) => void (running = drag);

/**
 * Zruší běžící tah jako Esc. Volá se, než do modelu zapíše někdo jiný (AI přes most): další pohyb tahu nebo Esc by
 * se jinak vrátil před jeho zápis a potichu ho zahodil.
 */
export function cancelRunningDrag() {
  if (running?.active) running.key('Escape');
  running = null;
}

export class PlaneDrag {
  private dragging = false;
  private done = false;
  private step: PlaneDragStep | null = null;
  private dir: Vec2 = { x: 1, y: 0 };
  private typed = '';
  /** Myš puštěná během psaní čísla: tah čeká na Enter / Esc a myš už nesleduje. */
  private released = false;
  /** Úchop zvednutý klikem (pickUp): myš se sleduje bez držení tlačítka. */
  private picked = false;

  constructor(
    private readonly host: PlaneDragHost,
    private readonly start: Vec2,
    private readonly startPx: Vec2,
  ) {}

  get active() {
    return !this.done;
  }

  private axisOnly(d: Vec2): Vec2 {
    const a = this.host.axis;
    return a === 'x' ? { x: d.x, y: 0 } : a === 'y' ? { x: 0, y: d.y } : d;
  }

  private run(delta: Vec2, free: boolean) {
    if (!this.dragging) {
      this.dragging = true;
      started(this);
      this.host.begin();
    } else this.host.rollback();
    this.step = this.host.apply(delta, free);
  }

  /** Pohyb myši: bod plochy (mm) a v px; `alt` = bez přichycení. */
  move(at: Vec2, px: Vec2, alt: boolean) {
    if (this.done || this.typed || this.released) return;
    const near = Math.hypot(px.x - this.startPx.x, px.y - this.startPx.y) < DRAG_PX;
    if (!this.dragging && !this.picked && near) return;
    const d = this.axisOnly({ x: at.x - this.start.x, y: at.y - this.start.y });
    const len = Math.hypot(d.x, d.y);
    if (len > 1e-9) this.dir = { x: d.x / len, y: d.y / len };
    this.run(d, alt);
  }

  up() {
    if (this.done) return;
    if (this.typed) return void (this.released = true);
    if (this.host.pickUp && !this.dragging && !this.picked) return void (this.picked = true);
    this.done = true;
    if (this.picked && !this.dragging) return void this.host.cancel?.();
    if (this.dragging) this.host.commit();
    else this.host.click();
  }

  /** Klávesa během tahu; true = zpracovaná. */
  key(k: string): boolean {
    if (this.done || !(this.dragging || this.picked)) return false;
    if (NUM.test(k)) this.typed += k === ',' ? '.' : k;
    else if (k === 'Backspace') this.typed = this.typed.slice(0, -1);
    else if (k === 'Escape') {
      this.done = true;
      this.host.rollback();
      this.host.cancel?.();
    } else if (k === 'Enter') return this.enter();
    else return false;
    return true;
  }

  private enter(): boolean {
    const v = Number(this.typed);
    if (!this.typed && (this.released || this.picked)) {
      this.done = true;
      if (this.dragging) this.host.commit();
      else this.host.cancel?.();
      return true;
    }
    if (!this.typed || !Number.isFinite(v)) return true;
    this.run(this.host.typedDelta?.(v) ?? { x: this.dir.x * v, y: this.dir.y * v }, true);
    this.done = true;
    this.host.commit();
    return true;
  }

  view(): PlaneDragView {
    const s = this.step;
    return {
      snap: s && this.dragging && !this.done ? { point: s.at, label: s.label } : null,
      guides: (this.dragging && !this.done && s?.guides) || [],
      typed: (this.dragging || this.picked) && !this.done && this.typed ? this.typed : null,
    };
  }
}
