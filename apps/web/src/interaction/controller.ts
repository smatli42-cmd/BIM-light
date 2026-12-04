// Rozvod událostí myši a klávesnice k aktivnímu nástroji. Bez DOM: dostává už převedené
// události, takže jde testovat i mimo prohlížeč.
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { cursorOnly } from './cursor-only.ts';
import { joinMarkerAt, toggleJoin } from './join-markers.ts';
import { handleKey } from './keyboard.ts';
import type { KeyInfo, PointerInfo } from './types.ts';

export interface RawPointer {
  readonly x: number;
  readonly y: number;
  readonly button: number;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly alt: boolean;
}

export class Controller {
  private pan: { x: number; y: number } | null = null;

  constructor(private readonly s: Session) {}

  private info(r: RawPointer): PointerInfo {
    const screen: Vec2 = { x: r.x, y: r.y };
    return {
      screen,
      world: this.s.viewport.toWorld(screen),
      button: r.button,
      shift: r.shift,
      ctrl: r.ctrl,
      alt: r.alt,
    };
  }

  private track(p: PointerInfo) {
    this.s.cursor = { screen: p.screen, world: p.world, inside: true };
  }

  down(r: RawPointer) {
    const s = this.s;
    if (r.button === 1) {
      this.pan = { x: r.x, y: r.y };
      return;
    }
    s.menu = null;
    s.valueEdit = null;
    const p = this.info(r);
    this.track(p);
    // Klik na značku napojení v rohu vybrané stěny přepne průběžnou stěnu (join-markers.ts).
    const jm = r.button === 0 && !r.shift && !r.ctrl ? joinMarkerAt(s, p.screen) : null;
    if (jm) {
      toggleJoin(s, jm);
      s.changed();
      return;
    }
    s.tool.down(p);
    s.snapCycle = 0;
    s.changed();
  }

  move(r: RawPointer) {
    if (this.pan) {
      this.s.viewport.pan(r.x - this.pan.x, r.y - this.pan.y);
      this.pan = { x: r.x, y: r.y };
      this.s.changed('cursor');
      return;
    }
    const p = this.info(r);
    this.track(p);
    // Nástroj změnil jen svůj náhled = oznámení „kurzor“ (panely a ostatní okna se nepřekreslí; revize 58-1).
    this.s.changed(cursorOnly(this.s, () => this.s.tool.move(p)) ? 'cursor' : 'state');
  }

  up(r: RawPointer) {
    if (r.button === 1) {
      this.pan = null;
      return;
    }
    const p = this.info(r);
    this.s.tool.up(p);
    this.s.changed();
  }

  dblclick(r: RawPointer) {
    this.s.tool.dblclick?.(this.info(r));
    this.s.changed();
  }

  leave() {
    this.s.cursor = { ...this.s.cursor, inside: false };
    this.s.changed();
  }

  wheel(x: number, y: number, deltaY: number) {
    this.s.viewport.zoomAt({ x, y }, Math.exp(-deltaY * 0.0015));
    this.s.changed('cursor');
  }

  /** Vrací true, když klávesu zpracoval. */
  key(k: KeyInfo): boolean {
    const used = handleKey(this.s, k);
    if (used) {
      const c = this.s.cursor;
      if (c.inside)
        this.s.tool.move(
          this.info({ x: c.screen.x, y: c.screen.y, button: 0, shift: k.shift, ctrl: k.ctrl, alt: k.alt }),
        );
      this.s.changed();
    }
    return used;
  }
}
