// Nástroj Spojit prvky v půdorysu (klávesa E; logika v interaction/join.ts): klik na trám, pak na druhý
// trám, desku nebo střechu. Pod kurzorem se zvýrazní prvek, který se klikem vezme (trám, jinak střecha,
// jinak deska). Karta prvku se při spojování neukazuje (zakrývala by druhý klik).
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

  private under(p: PointerInfo): Id | null {
    const slab = outlineUnder(this.s, p);
    return beamUnder(this.s, p) ?? roofUnder(this.s, p, false) ?? (slab?.kind === 'slab' ? slab.id : null);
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
