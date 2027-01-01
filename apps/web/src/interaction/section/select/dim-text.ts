// Posun čísla vybrané kóty v řezu a pohledu tažením (připomínka uživatele 2026-12-26, bod 11; v půdorysu totéž dělá
// tools/select/dim-text-mode.ts): číslo klouže po kótovací čáře i mimo kótu. Klik bez tažení otevře hodnotu.
import { sectionDimPoints, sectionDimView, type SectionDimension, type Vec2 } from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { dimShift, onDimNumber } from '../dims.ts';
import type { SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

/** Vybraná kóta, na jejímž čísle kurzor stojí; zamčená ne. */
export function dimNumberAt(sp: SectionSpace, p: Vec2): SectionDimension | null {
  const { s, sec } = sp;
  for (const id of s.selection.levelDims) {
    const d = s.model.sectionDims[id];
    if (d && !d.locked && d.sectionId === sec?.id && onDimNumber(sp, d, p)) return d;
  }
  return null;
}

export class SectionDimTextMode implements Mode {
  active = true;
  private shift: number | null = null;

  constructor(
    private readonly sp: SectionSpace,
    private readonly d: SectionDimension,
    private readonly start: PointerInfo,
    /** Klik bez tažení (otevřít hodnotu kóty). */
    private readonly click: () => void,
  ) {}

  move(p: PointerInfo) {
    const { screen, world } = this.start;
    if (this.shift === null && Math.hypot(p.screen.x - screen.x, p.screen.y - screen.y) <= DRAG_PX) return;
    const { s, sec } = this.sp;
    const pts = sec && sectionDimPoints(s.model, sec, this.d);
    if (!pts) return;
    const by = dimShift(this.d, pts, { x: p.world.x - world.x, y: p.world.y - world.y }).along;
    const next = Math.round((sectionDimView(s.model, sec, this.d)?.shift ?? 0) + by);
    // Poblíž středu skočí číslo zpět doprostřed.
    this.shift = Math.abs(next) <= this.sp.px(6) ? 0 : next;
  }

  up(p: PointerInfo) {
    // Rychlý tah: puštění může přijít bez předchozího pohybu.
    this.move(p);
    this.active = false;
    if (this.shift === null) return this.click();
    this.sp.s.run('sectionDim.update', { dimId: this.d.id, textShift: this.shift });
  }

  down(): boolean {
    return true;
  }

  escape() {
    this.active = false;
  }

  /** Kóta s číslem v nové poloze. */
  overlay(): SectionOverlay {
    const { s, sec } = this.sp;
    if (this.shift === null || !sec) return {};
    return { prims: sectionDimView(s.model, sec, { ...this.d, textShift: this.shift })?.prims ?? [] };
  }
}
