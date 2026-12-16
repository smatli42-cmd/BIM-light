// Úchopy konců vybraného trámu v okně řezu (S4a): čtvereček na konci osy; tažení (nebo klik a klik) posune
// konec v jeho hloubce za rovinou řezu (beam.moveEnd). Přichytává se jako kreslení (section/snap.ts), Alt
// vypne, Shift vodorovně / svisle od druhého konce; Esc zruší.
import {
  beamEndsInSection,
  findBeam,
  resolveSectionSnap,
  sectionBeamPoint,
  sectionSnapEdges,
  type Id,
  type Primitive,
  type SectionSnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { drawSnapMark, SNAP_PX } from './section-beam.ts';
import type { SectionTracker } from './section-grips.ts';
import { osnapOption } from '../../session/osnap.ts';

const GRIP_PX = 6;
const DRAG_PX = 4;

interface Drag {
  readonly beamId: Id;
  readonly end: 'start' | 'end';
  readonly depth: number;
  readonly other: Vec2;
  readonly start: Vec2;
  moved: boolean;
  clicked: boolean;
}

export class SectionBeamGrips {
  private drag: Drag | null = null;
  private cur: Vec2 | null = null;
  private snap: SectionSnapResult | null = null;
  private screen: Vec2 = { x: 0, y: 0 };

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  private get sec() {
    return this.s.model.sections[this.sectionId];
  }

  get active(): boolean {
    return !!this.drag;
  }

  /** Konce vybraného trámu na výkrese. */
  private ends() {
    const sec = this.sec;
    const b = findBeam(this.s.model, this.s.selection.singleBeam);
    if (!sec || !b) return [];
    const ends = beamEndsInSection(this.s.model, sec, b);
    return ends.map((e, i) => {
      const o = ends[1 - i] ?? e;
      return { beamId: b.id, end: e.end, depth: e.d, at: { x: e.u, y: e.z }, other: { x: o.u, y: o.z } };
    });
  }

  private hit(p: Vec2) {
    const tol = this.v.px(GRIP_PX);
    return this.ends().find((e) => Math.abs(e.at.x - p.x) <= tol && Math.abs(e.at.y - p.y) <= tol) ?? null;
  }

  down(p: Vec2, screen: Vec2, alt: boolean, shift: boolean): boolean {
    if (this.drag?.clicked) return (this.move(screen, p, alt, shift), this.finish(), true);
    const g = this.hit(p);
    if (!g) return false;
    this.drag = { ...g, start: screen, moved: false, clicked: false };
    this.cur = g.at;
    return true;
  }

  move(screen: Vec2, p: Vec2, alt = false, shift = false): boolean {
    const d = this.drag;
    if (!d) return false;
    this.screen = screen;
    d.moved ||= Math.hypot(screen.x - d.start.x, screen.y - d.start.y) > DRAG_PX;
    const sec = this.sec;
    const edges = sec ? sectionSnapEdges(this.s.model, sec) : [];
    this.snap = alt
      ? null
      : resolveSectionSnap(edges, p, this.v.px(SNAP_PX), {
          from: d.other,
          ortho: shift,
          exclude: d.beamId,
          ...osnapOption(this.s),
        });
    this.cur = this.snap?.point ?? p;
    return true;
  }

  up() {
    const d = this.drag;
    if (!d) return;
    if (d.moved) this.finish();
    else d.clicked = true;
  }

  private finish() {
    const d = this.drag;
    const sec = this.sec;
    const b = d && findBeam(this.s.model, d.beamId);
    this.drag = null;
    if (!d || !sec || !b || !this.cur) return;
    const point = sectionBeamPoint(this.s.model, sec, this.cur, b.storeyId, d.depth);
    this.s.run('beam.moveEnd', { beamId: b.id, end: d.end, point });
  }

  key(key: string): boolean {
    if (!this.drag) return false;
    if (key === 'Enter') return (this.finish(), true);
    return false;
  }

  escape(): boolean {
    if (!this.drag) return false;
    this.drag = null;
    return true;
  }

  tracker(): SectionTracker | null {
    const d = this.drag;
    const c = this.cur;
    if (!d || !c || (!d.moved && !d.clicked)) return null;
    const len = Math.hypot(c.x - d.other.x, c.y - d.other.y);
    return { label: 'Trám', value: `${Math.round(len)} mm`, at: this.screen };
  }

  private square(at: Vec2): Primitive {
    const h = this.v.px(4);
    const points = [
      { x: at.x - h, y: at.y - h },
      { x: at.x + h, y: at.y - h },
      { x: at.x + h, y: at.y + h },
      { x: at.x - h, y: at.y + h },
    ];
    const stroke = { pen: 1, color: AUX, lineType: 'solid' as const };
    return { kind: 'line', points, closed: true, stroke, source: { role: 'úchop' } };
  }

  overlay(r: RenderContext) {
    const d = this.drag;
    if (d && this.cur && (d.moved || d.clicked)) {
      const stroke = { pen: 1, color: AUX, lineType: 'dashed' as const };
      drawPrimitive(
        r,
        { kind: 'line', points: [d.other, this.cur], closed: false, stroke, source: { role: 'náhled' } },
        AUX,
      );
      drawSnapMark(r, this.v, this.cur, this.snap);
    }
    for (const e of this.ends()) drawPrimitive(r, this.square(e.at), AUX);
  }
}
