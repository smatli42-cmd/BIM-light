// Trám v okně řezu (S4a; zaměřený krov se kreslí v příčném řezu): s nástrojem Trám klik = začátek, klik =
// konec osy v rovině řezu ve skutečné výšce (bod řezu = 3D bod, beam.create); pokračuje se od konce, Esc
// přeruší. Přichytí se k rohům proříznutých trámů a koncům os, k úrovním podlaží a hranám prvků (Alt vypne),
// Shift = vodorovně / svisle. Vybraný trám má čtvereček na koncích osy: tažení (nebo klik a klik) posune
// konec v jeho hloubce (beam.moveEnd). Model mění jen příkazy beam.* (stejně jako AI).
import {
  beamEndsInSection,
  findBeam,
  roundTo,
  sectionBeamPoint,
  sectionBeamSnaps,
  sectionSnapLevels,
  snapLevel,
  type Id,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import { beamCreateParams } from '../../session/beam-defaults.ts';
import type { Session } from '../../session/session.ts';
import type { SectionTracker } from './section-grips.ts';

const SNAP_PX = 8;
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

export class SectionBeam {
  private first: Vec2 | null = null;
  private cur: Vec2 | null = null;
  private screen: Vec2 = { x: 0, y: 0 };
  private label = '';
  private drag: Drag | null = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  private get sec() {
    return this.s.model.sections[this.sectionId];
  }

  get drawing(): boolean {
    return this.s.tool.id === 'beam';
  }

  get active(): boolean {
    return this.drawing || !!this.drag;
  }

  /** Přichycení bodu výkresu: body trámů, pak úrovně a hrany; Shift = vodorovně / svisle od předchozího. */
  private snap(p: Vec2, alt: boolean, shift: boolean, from: Vec2 | null, exclude = ''): Vec2 {
    const sec = this.sec;
    this.label = '';
    let q = { x: roundTo(p.x), y: roundTo(p.y) };
    if (from && shift)
      q = Math.abs(q.x - from.x) >= Math.abs(q.y - from.y) ? { ...q, y: from.y } : { ...q, x: from.x };
    if (!sec || alt) return q;
    const tol = this.v.px(SNAP_PX);
    const pts = sectionBeamSnaps(this.s.model, sec).filter((x) => Math.hypot(x.x - p.x, x.y - p.y) <= tol);
    const best = pts.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (best && !shift) return ((this.label = 'roh trámu'), best);
    const lv = snapLevel(sectionSnapLevels(this.s.model, sec, exclude), q.y, tol);
    if (lv) {
      this.label = lv.label;
      return { ...q, y: lv.z };
    }
    return q;
  }

  /** Stisk levého tlačítka; true = zpracováno (kreslení nebo úchop konce). */
  down(p: Vec2, screen: Vec2, alt = false, shift = false): boolean {
    const sec = this.sec;
    if (this.drag?.clicked) return (this.finish(), true);
    if (this.drawing && sec) {
      const q = this.snap(p, alt, shift, this.first);
      if (!this.first) return ((this.first = q), true);
      if (Math.hypot(q.x - this.first.x, q.y - this.first.y) < 10) return true;
      const a = sectionBeamPoint(this.s.model, sec, this.first, this.s.storeyId);
      const b = sectionBeamPoint(this.s.model, sec, q, this.s.storeyId);
      if (this.s.run('beam.create', beamCreateParams(this.s, a, b)).ok) this.first = q;
      return true;
    }
    const g = this.hit(p);
    if (!g) return false;
    this.drag = { ...g, start: screen, moved: false, clicked: false };
    return true;
  }

  /** Konce vybraného trámu na výkrese (úchopy). */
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

  move(screen: Vec2, p: Vec2, alt = false, shift = false): boolean {
    this.screen = screen;
    const d = this.drag;
    if (d) {
      d.moved ||= Math.hypot(screen.x - d.start.x, screen.y - d.start.y) > DRAG_PX;
      this.cur = this.snap(p, alt, shift, d.other, d.beamId);
      return true;
    }
    if (!this.drawing) return false;
    this.cur = this.snap(p, alt, shift, this.first);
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

  /** Esc: zruší tažení nebo rozkreslený trám; false = nic nebylo rozpracované. */
  escape(): boolean {
    if (this.drag) return ((this.drag = null), true);
    if (this.first) return ((this.first = null), true);
    return false;
  }

  tracker(): SectionTracker | null {
    const from = this.drag?.other ?? this.first;
    const c = this.cur;
    if (!from || !c || (this.drag && !this.drag.moved && !this.drag.clicked)) return null;
    const len = Math.hypot(c.x - from.x, c.y - from.y);
    const ang = (Math.atan2(c.y - from.y, c.x - from.x) * 180) / Math.PI;
    const value = `${Math.round(len)} mm · ${ang.toFixed(1).replace('.', ',')}°${this.label ? ` (${this.label})` : ''}`;
    return { label: 'Trám', value, at: this.screen };
  }

  private line(a: Vec2, b: Vec2, dashed = false): Primitive {
    return {
      kind: 'line',
      points: [a, b],
      closed: false,
      stroke: { pen: 1, color: AUX, lineType: dashed ? 'dashed' : 'solid' },
      source: { role: 'náhled trámu' },
    };
  }

  private square(at: Vec2): Primitive {
    const h = this.v.px(4);
    const polygon = [
      { x: at.x - h, y: at.y - h },
      { x: at.x + h, y: at.y - h },
      { x: at.x + h, y: at.y + h },
      { x: at.x - h, y: at.y + h },
    ];
    return {
      kind: 'line',
      points: polygon,
      closed: true,
      stroke: { pen: 1, color: AUX, lineType: 'solid' },
      source: { role: 'úchop' },
    };
  }

  overlay(r: RenderContext) {
    const from = this.drag?.other ?? (this.drawing ? this.first : null);
    if (from && this.cur && (!this.drag || this.drag.moved || this.drag.clicked))
      drawPrimitive(r, this.line(from, this.cur, !!this.drag), AUX);
    if (this.drawing && this.cur) drawPrimitive(r, this.square(this.cur), AUX);
    for (const e of this.ends()) drawPrimitive(r, this.square(e.at), AUX);
  }
}
