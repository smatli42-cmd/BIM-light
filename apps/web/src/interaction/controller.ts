// Rozvod událostí myši a klávesnice k aktivnímu nástroji plochy (půdorys, okno řezu – surface.ts). Bez DOM:
// dostává už převedené události, takže jde testovat i mimo prohlížeč.
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { confirmValueEdit } from '../session/confirm-edit.ts';
import { undoFloor } from '../session/history.ts';
import { touchStroke } from '../session/stroke.ts';
import { refuseFields } from '../session/typed-check.ts';
import { isNumberKey } from '../session/ui-state.ts';
import { cursorOnly } from './cursor-only.ts';
import { handleKey } from './keyboard.ts';
import { planSurface, type Surface } from './surface.ts';
import type { KeyInfo, PointerInfo } from './types.ts';
import { wheelZoomPlan, type WheelLike } from '../canvas/wheel.ts';

export interface RawPointer {
  readonly x: number;
  readonly y: number;
  readonly button: number;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly alt: boolean;
}

/** Klávesy psaní čísla do trackeru (vedle číslic). */
const TYPING_KEYS = ['Backspace', 'Tab', 'Enter'];

export class Controller {
  private pan: { x: number; y: number } | null = null;
  /** Shift a Alt při posledním pohybu myši (napsané číslo směr ani přichycení nezmění). */
  private held = { shift: false, alt: false };

  constructor(
    private readonly s: Session,
    private readonly surface: Surface = planSurface(s),
  ) {}

  /** Posouvá se výkres prostředním tlačítkem (kurzor ručička). */
  get panning(): boolean {
    return !!this.pan;
  }

  private info(r: RawPointer): PointerInfo {
    const screen: Vec2 = { x: r.x, y: r.y };
    return {
      screen,
      world: this.surface.viewport.toWorld(screen),
      button: r.button,
      shift: r.shift,
      ctrl: r.ctrl,
      alt: r.alt,
    };
  }

  private track(p: PointerInfo) {
    this.surface.cursor = { screen: p.screen, world: p.world, inside: true };
    this.held = { shift: p.shift, alt: p.alt };
  }

  down(r: RawPointer) {
    const s = this.s;
    if (r.button === 1) {
      this.pan = { x: r.x, y: r.y };
      this.surface.panned?.();
      return;
    }
    s.menu = null;
    confirmValueEdit(s);
    const p = this.info(r);
    this.track(p);
    if (this.surface.press?.(p)) return this.surface.changed('state');
    // Klik s nedopsaným nebo neplatným číslem nic nepoloží (51-2b).
    const { tool } = this.surface;
    if (p.button === 0 && refuseFields(s, tool.typedFields?.() ?? [])) return this.surface.changed('state');
    touchStroke(s, this.surface, () => this.surface.tool, undoFloor(s));
    tool.down(p);
    s.snapCycle = 0;
    this.surface.changed('state');
  }

  move(r: RawPointer) {
    if (this.pan) {
      this.surface.viewport.pan(r.x - this.pan.x, r.y - this.pan.y);
      this.pan = { x: r.x, y: r.y };
      this.surface.changed('cursor');
      return;
    }
    const p = this.info(r);
    this.track(p);
    // Nástroj změnil jen svůj náhled = oznámení „kurzor“ (panely a ostatní okna se nepřekreslí; revize 58-1).
    this.surface.changed(cursorOnly(this.s, () => this.surface.tool.move(p)) ? 'cursor' : 'state');
  }

  up(r: RawPointer) {
    if (r.button === 1) {
      this.pan = null;
      this.surface.panned?.();
      return;
    }
    const p = this.info(r);
    this.surface.tool.up(p);
    this.surface.changed('state');
  }

  dblclick(r: RawPointer) {
    this.surface.tool.dblclick?.(this.info(r));
    this.surface.changed('state');
  }

  leave() {
    this.surface.cursor = { ...this.surface.cursor, inside: false };
    this.surface.left?.();
    this.surface.changed('state');
  }

  wheel(x: number, y: number, by: WheelLike) {
    this.surface.viewport.zoomAt({ x, y }, wheelZoomPlan(by));
    this.surface.changed('cursor');
  }

  /** Vrací true, když klávesu zpracoval. */
  key(k: KeyInfo): boolean {
    const used = handleKey(this.s, k, this.surface);
    if (used) {
      const c = this.surface.cursor;
      const typing = isNumberKey(k.key) || TYPING_KEYS.includes(k.key);
      // Číslice horní řady se na české klávesnici píšou se Shiftem: ten směr nekreslí, platí stav při pohybu myši.
      const shift = isNumberKey(k.key) ? this.held.shift : k.shift || (typing && this.held.shift);
      const alt = k.alt || (typing && this.held.alt);
      if (c.inside)
        this.surface.tool.move(
          this.info({ x: c.screen.x, y: c.screen.y, button: 0, shift, ctrl: k.ctrl, alt }),
        );
      this.surface.changed('state');
    }
    return used;
  }
}
