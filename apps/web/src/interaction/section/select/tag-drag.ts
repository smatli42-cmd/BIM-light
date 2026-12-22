// Tažení popisu skladby v okně řezu: kolečko s řádky se posune, čára zůstane v pravých úhlech (stejné pravidlo
// jako příkaz compositionTag.move).
import { moveLeaderEnd, tagCross, type CompositionTag, type Id } from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import type { SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';
import { tagPrims } from '../tags.ts';

export class TagMode implements Mode {
  active = true;
  private moved = false;
  private delta = { x: 0, y: 0 };

  constructor(
    private readonly sp: SectionSpace,
    private readonly tagId: Id,
    private readonly start: PointerInfo,
  ) {}

  move(p: PointerInfo) {
    const { screen, world } = this.start;
    this.moved ||= Math.hypot(p.screen.x - screen.x, p.screen.y - screen.y) > DRAG_PX;
    this.delta = { x: p.world.x - world.x, y: p.world.y - world.y };
  }

  up() {
    this.active = false;
    if (this.moved) this.sp.s.run('compositionTag.move', { tagId: this.tagId, delta: this.delta });
  }

  down(): boolean {
    return true;
  }

  escape() {
    this.active = false;
  }

  private ghost(): CompositionTag | null {
    const { s, sec } = this.sp;
    const t = this.moved ? s.model.compositionTags[this.tagId] : undefined;
    if (!t || !sec) return null;
    const axis = tagCross(s.model, sec, t.elementId, t.anchor)?.axis;
    return { ...t, leader: (axis && moveLeaderEnd(axis, t.leader, this.delta)) || t.leader };
  }

  overlay(): SectionOverlay {
    return { prims: tagPrims(this.sp, this.ghost()) };
  }
}
