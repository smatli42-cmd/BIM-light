// Společný základ režimů úprav stěny: klik i tažení, Enter potvrdí, číslo jde psát (katalog kreslení 5).
import { add, dist, mul, parseNumber, sub, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { refuseFields, type NumberRule } from '../../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, Overlay, PointerInfo } from '../../types.ts';

/** Hodnota v trackeru: psané číslo s kurzorem, jinak míra z myši. */
export const typedText = (s: Session, value: string): string =>
  s.typed.len !== '' ? `${s.typed.len}▏` : value;

export abstract class ClickOrDrag implements Mode {
  active = true;
  protected moved = false;
  protected last: PointerInfo;
  private readonly startScreen: Vec2;
  /** Režim začal stiskem na úchopu nebo líci (ne příkazem z nabídky). */
  private readonly pressed: boolean;

  constructor(
    protected readonly s: Session,
    start: PointerInfo,
    protected dragging: boolean,
  ) {
    this.last = start;
    this.startScreen = start.screen;
    this.pressed = dragging;
  }

  move(p: PointerInfo) {
    if (this.dragging && dist(p.screen, this.startScreen) > DRAG_PX) this.moved = true;
    this.update(p);
  }

  up(p: PointerInfo) {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.moved && !this.refused()) this.finish(p);
  }

  down(p: PointerInfo): boolean {
    if (p.button !== 0) {
      this.escape();
      return true;
    }
    if (this.refused()) return true;
    // Druhý klik na stejném místě (dvojklik) nic neposune, úpravu jen ukončí.
    if (this.pressed && this.typedValue() === null && dist(p.screen, this.startScreen) <= DRAG_PX) {
      this.escape();
      return true;
    }
    this.update(p);
    this.finish(p);
    return true;
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter') {
      if (!this.refused()) this.finish(this.last);
      return true;
    }
    if (editTyped(this.s.typed, k.key, false)) {
      this.update(this.last);
      return true;
    }
    return false;
  }

  escape() {
    this.active = false;
    clearTyped(this.s.typed);
  }

  protected done() {
    this.active = false;
    clearTyped(this.s.typed);
  }

  /** Která čísla úchop bere (katalog-kresleni 2.5); záporné = na druhou stranu, kde to dává smysl. */
  protected rules(): readonly NumberRule[] {
    return ['any'];
  }

  /** Napsané číslo nejde použít (51-2a): řekne proč a úchop zůstane v ruce. */
  private refused(): boolean {
    const labels = (this as Mode).tracker?.()?.map((f) => f.label) ?? [];
    return refuseFields(
      this.s,
      this.rules().map((rule, i) => ({ name: labels[i] ?? 'Hodnota', rule })),
    );
  }

  protected typedValue(): number | null {
    const v = parseNumber(this.s.typed.len);
    return this.s.typed.len !== '' && Number.isFinite(v) ? v : null;
  }

  /** Bod ve směru k `to` v napsané vzdálenosti od `from` (standard 2.4: číslo má přednost před myší). */
  protected byNumber(from: Vec2 | null, to: Vec2): Vec2 {
    const v = this.typedValue();
    const d = from ? dist(from, to) : 0;
    return v === null || !from || d < 1e-6 ? to : add(from, mul(sub(to, from), v / d));
  }

  protected abstract update(p: PointerInfo): void;
  protected abstract finish(p: PointerInfo): void;
  abstract overlay(): Overlay;
}
