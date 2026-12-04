// Nástroj Spojit prvky v půdorysu (klávesa E; logika v interaction/join.ts): klik na trám, pak na druhý
// trám, desku nebo střechu; strop podkroví a střechu (napojení stropu). Pod kurzorem se zvýrazní prvek,
// který se klikem vezme (trám, jinak střecha, jinak deska; strop pod střechou viz `under`). Karta prvku se při spojování neukazuje (zakrývala by druhý klik).
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { joinClick, joinEscape, joinHint, joinState, startJoin } from '../join.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { beamUnder } from './select/beam-modes.ts';
import { outlineUnder, roofUnder } from './select/slab-modes.ts';

export class JoinTool implements Tool {
  readonly id = 'join';
  private hover: Id | null = null;

  constructor(private readonly s: Session) {
    startJoin(s);
  }

  hint(): string {
    return joinHint(this.s);
  }

  /**
   * Prvek pod kurzorem: trám, jinak střecha, jinak deska. Strop podkroví leží v půdorysu pod střechou – bez
   * prvního kliku nebo po kliku na střechu má přednost strop, po kliku na strop střecha (pokyn 2026-12-01).
   */
  private under(p: PointerInfo): Id | null {
    const o = outlineUnder(this.s, p);
    const slab = o?.kind === 'slab' ? o.id : null;
    const first = joinState(this.s).first;
    const kind = first ? this.s.model.elements[first]?.category : undefined;
    const el = slab ? this.s.model.elements[slab] : undefined;
    const ceiling = el?.category === 'slab' && el.slabFunction === 'ceiling' ? slab : null;
    const roof = () => roofUnder(this.s, p, false);
    if (kind === 'slab') return roof() ?? slab;
    if (kind === 'roof') return slab ?? roof();
    return beamUnder(this.s, p) ?? (kind ? null : ceiling) ?? roof() ?? slab;
  }

  move(p: PointerInfo) {
    this.hover = this.under(p);
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    joinClick(this.s, this.under(p));
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    return joinEscape(this.s);
  }

  /** Zpět / Znovu: první klik (id prvku) se zapomene (revize 50-2). */
  modelChanged() {
    joinEscape(this.s);
    this.hover = null;
  }

  overlay(): Overlay {
    const first = joinState(this.s).first;
    return {
      ...(this.hover && { hover: [this.hover] }),
      ...(first && { selected: [first] }),
    };
  }

  tracker(): TrackerField[] | null {
    return null;
  }
}
