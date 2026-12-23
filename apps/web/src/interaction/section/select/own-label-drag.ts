// Popiska okna, dveří nebo stěny v řezu a pohledu (docs/navrh-editor-popisek.md, etapa P5): klik vybere její prvek,
// tažení ji posune jen v tomto výkrese (label.move) a popiska jde dál s prvkem.
import {
  add,
  drawSectionLabel,
  roundTo,
  sectionLabelMovedTo,
  sub,
  type SectionLabel,
  type Vec2,
} from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import type { SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

/** Místo popisky v příkazu: u dveří je potřeba říct které. */
const placeOf = (l: SectionLabel) =>
  l.spot === 'door.label' ? { place: 'axis' } : l.spot === 'door.tag' ? { place: 'tag' } : {};

export const labelMoveParams = (sectionId: string, l: SectionLabel, offset: Vec2 | null) => ({
  elementIds: [l.elementId],
  sectionId,
  ...placeOf(l),
  offset,
});

export class SectionLabelMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };
  readonly hint = 'Táhni popisku; jde dál s prvkem. Výchozí místo vrátí info box pohledu.';

  constructor(
    private readonly sp: SectionSpace,
    private readonly label: SectionLabel,
    private readonly start: PointerInfo,
  ) {}

  private params() {
    const { at, anchor } = this.label;
    return labelMoveParams(this.sp.sectionId, this.label, add(sub(at, anchor), this.vector));
  }

  move(p: PointerInfo) {
    const { screen, world } = this.start;
    this.dragging ||= Math.hypot(p.screen.x - screen.x, p.screen.y - screen.y) > DRAG_PX;
    if (!this.dragging) return;
    const v = sub(p.world, world);
    this.vector = p.alt ? v : { x: roundTo(v.x), y: roundTo(v.y) };
  }

  up() {
    this.active = false;
    if (this.dragging && Math.hypot(this.vector.x, this.vector.y) > 0.5)
      this.sp.s.run('label.move', this.params());
  }

  down(): boolean {
    return false;
  }

  escape() {
    this.active = false;
  }

  /** Popiska v nové poloze; řez se při tahu nepřepočítává (kreslí se jen ona). */
  overlay(): SectionOverlay {
    const { s, sec } = this.sp;
    if (!this.dragging || !sec) return {};
    const l = sectionLabelMovedTo(this.label, add(this.label.at, this.vector), sec.scale);
    return { prims: drawSectionLabel(s.model, sec, l) };
  }
}
