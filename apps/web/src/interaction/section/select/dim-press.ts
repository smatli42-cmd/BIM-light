// Stisk na délkové kótě v okně řezu: tažení posune kótovací čáru (zarovná se na kótu poblíž), klik u čísla
// otevře pole hodnoty – nové číslo posune trám (sectionDim.setValue, připomínka uživatele 2026-11-29; vybraný
// trám se hýbe, jinak druhý odkaz).
import {
  alignedLine,
  formatLength,
  isAlong,
  pointOf,
  sectionDimPoints,
  sectionDimValue,
  snapAlignedDim,
  snapAlongDim,
  type Vec2,
} from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { alignDimLine, atDimNumber, DIM_SNAP_PX, dimShift, type SectionDimHit } from '../dims.ts';
import { changedOnly, dimNumber } from '../../value-edit.ts';
import { lineOf, type SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

export class SectionDimMode implements Mode {
  active = true;
  private moved = false;
  private mouse: Vec2;

  constructor(
    private readonly sp: SectionSpace,
    private readonly hit: SectionDimHit,
    private readonly start: PointerInfo,
  ) {
    this.mouse = start.world;
  }

  move(p: PointerInfo) {
    const { screen } = this.start;
    this.mouse = p.world;
    this.moved ||= Math.hypot(p.screen.x - screen.x, p.screen.y - screen.y) > DRAG_PX;
  }

  up() {
    this.active = false;
    const { s } = this.sp;
    if (!this.moved) return this.editValue();
    if (Math.abs(this.delta) > this.sp.px(3))
      s.run('sectionDim.update', { dimId: this.hit.id, offset: this.offset });
  }

  /** O kolik mm se čára posunula napříč. */
  private get delta(): number {
    const { world } = this.start;
    const got = this.points;
    const by = { x: this.mouse.x - world.x, y: this.mouse.y - world.y };
    return got ? dimShift(got.dim, got.pts, by).across : 0;
  }

  private get points() {
    const { s, sec } = this.sp;
    const dim = s.model.sectionDims[this.hit.id];
    const pts = sec && dim ? sectionDimPoints(s.model, sec, dim) : null;
    return sec && dim && pts ? { sec, dim, pts } : null;
  }

  /** Tažená čára se zarovná na rovnoběžnou kótu poblíž; vlastní řada (díly téhož řetězu) se nepočítá. */
  private get offset(): number {
    const got = this.points;
    if (!got) return this.hit.offset;
    const { s } = this.sp;
    const { dim, pts, sec } = got;
    const own = Object.values(s.model.sectionDims)
      .filter((x) => x.sectionId === dim.sectionId && x.orientation === dim.orientation)
      .filter((x) => x.offset === this.hit.offset)
      .map((x) => x.id);
    const { world } = this.start;
    const end = isAlong(dim) ? pointOf(s.model, sec, dim.a) : null;
    if (end) {
      const p = { x: pts[0].x + this.mouse.x - world.x, y: pts[0].y + this.mouse.y - world.y };
      return snapAlongDim(s.model, dim.sectionId, end, p, this.sp.px(DIM_SNAP_PX), new Set(own)).offset;
    }
    if (dim.orientation === 'aligned') {
      const line = alignedLine(s.model, sec, dim);
      const p = { x: pts[0].x + this.mouse.x - world.x, y: pts[0].y + this.mouse.y - world.y };
      const tol = this.sp.px(DIM_SNAP_PX);
      return line
        ? snapAlignedDim(s.model, dim.sectionId, line, p, tol, new Set(own)).offset
        : this.hit.offset;
    }
    const vertical = dim.orientation === 'vertical';
    const [a, b] = vertical ? [pts[0].y, pts[1].y] : [pts[0].x, pts[1].x];
    const at = this.hit.offset + (vertical ? this.mouse.x - world.x : this.mouse.y - world.y);
    return alignDimLine(this.sp, vertical, [Math.min(a, b), Math.max(a, b)], at, own).offset;
  }

  /** Pole hodnoty; `onNumber` = klik přímo na (třeba posunuté) číslo. */
  editValue(onNumber = false) {
    const { s } = this.sp;
    const got = this.points;
    const value = got ? sectionDimValue(s.model, got.sec, got.dim) : null;
    // Délku podél šikminy určuje sklon a přesah, číslem ji přepsat nejde.
    if (!got || value === null || isAlong(got.dim)) return;
    const { dim } = got;
    const { world, screen } = this.start;
    if (!onNumber && !atDimNumber(this.sp, dim, world)) return;
    const owner = (r: typeof dim.a) => (r.kind === 'side' || r.kind === 'edge' ? r.elementId : '');
    const sel = s.selection.beams;
    const moveRef = sel.includes(owner(dim.a)) && !sel.includes(owner(dim.b)) ? 'a' : undefined;
    s.valueEdit = {
      at: screen,
      value: formatLength(value),
      commit: changedOnly(formatLength(value), (text) => {
        const v = dimNumber(s, text);
        if (v !== null)
          s.run('sectionDim.setValue', { dimId: dim.id, value: v, ...(moveRef && { moveRef }) });
      }),
    };
  }

  down(): boolean {
    return true;
  }

  escape() {
    this.active = false;
  }

  /** Kótovací čára v nové poloze. */
  overlay(): SectionOverlay {
    const got = this.moved ? this.points : null;
    const pts = got && sectionDimPoints(this.sp.s.model, got.sec, { ...got.dim, offset: this.offset });
    return pts ? { prims: [lineOf(pts, 'náhled')] } : {};
  }
}
