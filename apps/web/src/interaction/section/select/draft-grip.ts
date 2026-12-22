// Tažení úchytu vybrané 2D kresby řezu: posune bod (draft.setVertex). Vybraná kresba (i text a popiska) se při
// tažení kreslí v nové poloze (připomínka uživatele 2026-12-12).
import type { Model, SectionSnapResult, Vec2 } from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import type { DraftGrip } from '../drafts.ts';
import type { SectionOverlay } from '../prims.ts';
import { snapMark, type SectionSpace } from '../space.ts';

export class DraftGripMode implements Mode {
  active = true;
  private at: Vec2 | null = null;
  private snap: SectionSnapResult | null = null;
  private cache: { at: Vec2; base: Model; model: Model | null } | null = null;

  constructor(
    private readonly sp: SectionSpace,
    private readonly grip: DraftGrip,
    private readonly start: PointerInfo,
  ) {}

  move(p: PointerInfo) {
    const { screen: a } = this.start;
    if (!this.at && Math.hypot(p.screen.x - a.x, p.screen.y - a.y) <= DRAG_PX) return;
    const { x, y } = this.grip.offset ?? { x: 0, y: 0 };
    this.snap = this.sp.snap(
      { x: p.world.x + x, y: p.world.y + y },
      { shift: p.shift, alt: p.alt, exclude: this.grip.id },
    );
    this.at = this.snap.point;
  }

  up() {
    this.active = false;
    if (this.at) this.sp.s.run('draft.setVertex', this.params(this.at));
  }

  private params(point: Vec2) {
    return { draftId: this.grip.id, index: this.grip.index, point };
  }

  down(): boolean {
    return true;
  }

  escape() {
    this.active = false;
  }

  /** Model po tažení (počítá se jen, když se úchyt pohne). */
  private preview(at: Vec2): Model | null {
    const base = this.sp.s.model;
    if (this.cache?.at !== at || this.cache.base !== base)
      this.cache = { at, base, model: this.sp.s.editor.preview('draft.setVertex', this.params(at)) };
    return this.cache.model;
  }

  overlay(): SectionOverlay {
    if (!this.at) return {};
    return { draftModel: this.preview(this.at), ...snapMark(this.at, this.snap) };
  }
}
