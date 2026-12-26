// Stisk na délkové kótě v okně řezu: tažení posune kótovací čáru (zarovná se na kótu poblíž), klik u čísla
// otevře pole hodnoty – nové číslo posune trám (sectionDim.setValue, připomínka uživatele 2026-11-29; vybraný
// trám se hýbe, jinak druhý odkaz).
import { formatLength, parseNumber, sectionDimPoints, sectionDimValue, type Vec2 } from '@bim-light/core';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { alignDimLine, type SectionDimHit } from '../dims.ts';
import { changedOnly } from '../../value-edit.ts';
import { lineOf, type SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

/** Klik do této vzdálenosti od středu kótovací čáry je klik na číslo (px). */
const TEXT_PX = 40;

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

  /** Posun napříč kótou (svislá po u, vodorovná po z). */
  private get delta(): number {
    const { world } = this.start;
    return this.hit.vertical ? this.mouse.x - world.x : this.mouse.y - world.y;
  }

  private get points() {
    const { s, sec } = this.sp;
    const dim = s.model.sectionDims[this.hit.id];
    const pts = sec && dim ? sectionDimPoints(s.model, sec, dim) : null;
    return sec && dim && pts ? { sec, dim, pts } : null;
  }

  private get span(): [number, number] {
    const [p, q] = this.points?.pts ?? [this.mouse, this.mouse];
    const [a, b] = this.hit.vertical ? [p.y, q.y] : [p.x, q.x];
    return [Math.min(a, b), Math.max(a, b)];
  }

  /** Tažená čára se zarovná na rovnoběžnou kótu poblíž; vlastní řada (díly téhož řetězu) se nepočítá. */
  private get offset(): number {
    const at = this.hit.offset + this.delta;
    const got = this.points;
    if (!got) return at;
    const own = Object.values(this.sp.s.model.sectionDims)
      .filter((x) => x.sectionId === got.dim.sectionId && x.orientation === got.dim.orientation)
      .filter((x) => x.offset === this.hit.offset)
      .map((x) => x.id);
    return alignDimLine(this.sp, this.hit.vertical, this.span, at, own).offset;
  }

  /** Pole hodnoty; `onNumber` = klik přímo na (třeba posunuté) číslo. */
  editValue(onNumber = false) {
    const { s } = this.sp;
    const got = this.points;
    const value = got ? sectionDimValue(s.model, got.sec, got.dim) : null;
    if (!got || value === null) return;
    const { dim, pts } = got;
    const { world, screen } = this.start;
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    if (!onNumber && Math.hypot(world.x - mid.x, world.y - mid.y) > this.sp.px(TEXT_PX)) return;
    const owner = (r: typeof dim.a) => (r.kind === 'side' || r.kind === 'edge' ? r.elementId : '');
    const sel = s.selection.beams;
    const moveRef = sel.includes(owner(dim.a)) && !sel.includes(owner(dim.b)) ? 'a' : undefined;
    s.valueEdit = {
      at: screen,
      value: formatLength(value),
      commit: changedOnly(formatLength(value), (text) => {
        const v = parseNumber(text);
        if (v > 0) s.run('sectionDim.setValue', { dimId: dim.id, value: v, ...(moveRef && { moveRef }) });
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
    if (!this.moved || !this.points) return {};
    const [lo, hi] = this.span;
    const c = this.offset;
    const at = (t: number): Vec2 => (this.hit.vertical ? { x: c, y: t } : { x: t, y: c });
    return { prims: [lineOf([at(lo), at(hi)], 'náhled')] };
  }
}
