// Napsaná čísla nástrojů Dělit a Plocha ve výkresu obkladu (standard ručního kreslení 2.4, 2.12): Dělit =
// vzdálenost čáry od levého / spodního okraje dílu, Plocha = šířka, Tab, výška. Číslo má přednost před myší.
import type { Vec2 } from '@bim-light/core';
import { clearTyped, editTyped, type TypedInput } from '../../session/ui-state.ts';

const num = (t: string): number | null => {
  const v = Number(t.replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(v) ? v : null;
};

export class TypedSize {
  readonly t: TypedInput = { field: 'len', len: '', ang: '' };

  get any(): boolean {
    return this.t.len !== '' || this.t.ang !== '';
  }

  /** Napsaný text není kladné číslo („1.2.3“, „5-“, 0). */
  get bad(): boolean {
    return [this.t.len, this.t.ang].some((t) => t !== '' && !((num(t) ?? 0) > 0));
  }

  /** První číslo (vzdálenost, šířka), null = nenapsané nebo neúplné. */
  get first(): number | null {
    return num(this.t.len);
  }

  key(k: string, two: boolean): boolean {
    return editTyped(this.t, k, two);
  }

  clear() {
    clearTyped(this.t);
  }

  /** Druhý roh obdélníku: napsaná šířka a výška od prvního rohu na stranu, kde je myš. */
  corner(a: Vec2, b: Vec2): Vec2 {
    const [w, h] = [num(this.t.len), num(this.t.ang)];
    return {
      x: w === null ? b.x : a.x + (b.x < a.x ? -1 : 1) * Math.abs(w),
      y: h === null ? b.y : a.y + (b.y < a.y ? -1 : 1) * Math.abs(h),
    };
  }

  /** Pole do popisku u kurzoru („Šířka 600 ↵“). */
  label(names: readonly string[]): string {
    const vals = [this.t.len, this.t.ang];
    return names
      .map((n, i) =>
        vals[i] || (names.length > 1 && this.t.field === 'ang' && i) ? `${n} ${vals[i] || '…'}` : '',
      )
      .filter(Boolean)
      .join(' × ')
      .concat(' ↵');
  }
}
