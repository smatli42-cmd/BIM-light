// Úchyty tloušťky lichoběžníkové stěny (STAV-steny-tvar, vzor Archicad – úchyt na rohu šikmého líce):
// tažení mění celkovou tloušťku na svém konci, referenční čára stojí. Číslo = tloušťka, Enter. Klik nebo
// puštění potvrdí příkaz wall.setTaper.
import {
  dot,
  findWall,
  pathLength,
  stationAt,
  sub,
  wallSection,
  wallThicknesses,
  type Id,
  type Model,
  type PathEnd,
  type Vec2,
  type Wall,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { GripView } from '../../hits.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { ClickOrDrag } from './click-or-drag.ts';
import { CurveMode } from './curve-mode.ts';

export type TaperGrip = 'thick-start' | 'thick-end';
const END: Record<TaperGrip, PathEnd> = { 'thick-start': 'start', 'thick-end': 'end' };

/** Úchyty tloušťky na koncích protilehlého líce (jen lichoběžníková stěna). */
export function taperGrips(s: Session, w: Wall): GripView[] {
  if (!w.taper || w.path.kind !== 'line') return [];
  return (['start', 'end'] as const).map((end) => {
    const u = end === 'start' ? 0 : 1;
    const st = stationAt(w.path, u * pathLength(w.path));
    const o = wallSection(s.model, w, undefined, u).faces.opp;
    const at = { x: st.point.x + st.normal.x * o, y: st.point.y + st.normal.y * o };
    return { wallId: w.id, end: end === 'start' ? 'thick-start' : 'thick-end', at: s.viewport.toScreen(at) };
  });
}

/** Režim úchytu: zakřivení (kolečko) nebo tloušťka lichoběžníku. */
export function sideGripMode(s: Session, wallId: Id, grip: 'mid' | TaperGrip, p: PointerInfo) {
  return grip === 'mid' ? new CurveMode(s, wallId, p, true) : new TaperMode(s, wallId, END[grip], p, true);
}

export class TaperMode extends ClickOrDrag {
  readonly hint = 'Táhni roh stěny: mění se tloušťka na tomto konci. Číslo = tloušťka (mm), Enter.';
  private thickness: number;
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly wallId: Id,
    private readonly end: PathEnd,
    start: PointerInfo,
    drag: boolean,
  ) {
    super(s, start, drag);
    const w = findWall(s.model, wallId);
    this.thickness = w ? wallThicknesses(s.model, w)[end] : 0;
  }

  protected override rules() {
    return ['positive'] as const;
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const w = findWall(this.s.model, this.wallId);
    if (!w) return;
    const u = this.end === 'start' ? 0 : 1;
    const f = wallSection(this.s.model, w, undefined, u).faces;
    const st = stationAt(w.path, u * pathLength(w.path));
    const o = dot(sub(this.s.snap(p.world, { alt: p.alt }).point, st.point), st.normal);
    const dir = Math.sign(f.opp - f.ref) || 1;
    this.thickness = this.typedValue() ?? Math.round(Math.max(1, (o - f.ref) * dir));
    this.preview = this.s.editor.preview('wall.setTaper', this.params());
  }

  private params() {
    const w = findWall(this.s.model, this.wallId);
    const t = w ? wallThicknesses(this.s.model, w) : { start: 0, end: 0 };
    return {
      wallId: this.wallId,
      thicknessStart: this.end === 'start' ? this.thickness : t.start,
      thicknessEnd: this.end === 'end' ? this.thickness : t.end,
    };
  }

  protected finish() {
    this.done();
    this.preview = null;
    this.s.run('wall.setTaper', this.params());
  }

  overlay(): Overlay {
    const at: Vec2 = this.last.world;
    return this.preview ? { previewModel: this.preview, markers: [at] } : { markers: [at] };
  }
}
