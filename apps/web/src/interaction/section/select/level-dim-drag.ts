// Tažení výškové kóty v okně řezu: praporek po hraně a nad / pod ní, u šipky se táhne rameno s hodnotou a hrot
// stojí (vzor uživatele 2026-11-30). Náhled i příkaz levelDim.move počítá stejná pravidla (level-actions.ts).
import type { Vec2 } from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { finishLevelDrag } from '../level-actions.ts';
import type { LevelHit } from '../level-hit.ts';
import { levelPreview } from '../level-preview.ts';
import type { SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

export class LevelDimMode implements Mode {
  active = true;
  private moved = false;
  private mouse: Vec2;

  constructor(
    private readonly sp: SectionSpace,
    private readonly hit: LevelHit,
    private readonly start: PointerInfo,
  ) {
    this.mouse = start.world;
  }

  private get drag() {
    const { id, at, z, marker } = this.hit;
    return { id, start: this.start.world, at0: at, z, arrow: marker === 'arrow', moved: this.moved };
  }

  move(p: PointerInfo) {
    const { screen } = this.start;
    this.mouse = p.world;
    this.moved ||= Math.hypot(p.screen.x - screen.x, p.screen.y - screen.y) > DRAG_PX;
  }

  up() {
    this.active = false;
    if (this.moved) finishLevelDrag(this.sp.s, this.sp.sectionId, this.drag, this.mouse);
  }

  down(): boolean {
    return true;
  }

  escape() {
    this.active = false;
  }

  overlay(): SectionOverlay {
    const { s, sec, v } = this.sp;
    return sec ? { prims: levelPreview(s.model, sec, v, this.mouse, null, this.drag) } : {};
  }
}
