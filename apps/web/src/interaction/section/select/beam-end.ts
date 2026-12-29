// Úchopy konců vybraného trámu v okně řezu (S4a): čtvereček na konci osy; tažení (nebo klik a klik) posune
// konec v jeho hloubce za rovinou řezu (beam.moveEnd). Přichytává se jako kreslení, Alt vypne, Shift
// vodorovně / svisle od druhého konce; Esc zruší.
import {
  add,
  beamEndsInSection,
  dist,
  findBeam,
  mul,
  parseNumber,
  sectionBeamPoint,
  sub,
  type Id,
  type Primitive,
  type SectionSnapResult,
  type Vec2,
} from '@bim-light/core';
import { refuseFields } from '../../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import { typedText } from '../../tools/select/click-or-drag.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, PointerInfo, TrackerField } from '../../types.ts';
import { lineOf, type SectionOverlay } from '../prims.ts';
import { snapMark, type SectionSpace } from '../space.ts';

const GRIP_PX = 6;

export interface BeamEndGrip {
  readonly beamId: Id;
  readonly end: 'start' | 'end';
  /** Hloubka konce za rovinou řezu. */
  readonly depth: number;
  readonly at: Vec2;
  /** Druhý konec (délka a směr). */
  readonly other: Vec2;
}

/** Konce vybraného trámu na výkrese. */
function beamEnds(sp: SectionSpace): BeamEndGrip[] {
  const { s, sec } = sp;
  const b = findBeam(s.model, s.selection.singleBeam);
  if (!sec || !b) return [];
  const ends = beamEndsInSection(s.model, sec, b);
  return ends.map((e, i) => {
    const o = ends[1 - i] ?? e;
    return { beamId: b.id, end: e.end, depth: e.d, at: { x: e.u, y: e.z }, other: { x: o.u, y: o.z } };
  });
}

export function beamEndAt(sp: SectionSpace, p: Vec2): BeamEndGrip | null {
  const tol = sp.px(GRIP_PX);
  return beamEnds(sp).find((e) => Math.abs(e.at.x - p.x) <= tol && Math.abs(e.at.y - p.y) <= tol) ?? null;
}

export function beamEndMarks(sp: SectionSpace): Primitive[] {
  const h = sp.px(4);
  return beamEnds(sp).map(({ at }) =>
    lineOf(
      [
        { x: at.x - h, y: at.y - h },
        { x: at.x + h, y: at.y - h },
        { x: at.x + h, y: at.y + h },
        { x: at.x - h, y: at.y + h },
      ],
      'úchop',
      false,
      true,
    ),
  );
}

export class BeamEndMode implements Mode {
  active = true;
  readonly hint = 'Táhni konec trámu na nové místo (přichytí se k prvkům). Shift drží směr, Esc zruší.';
  private cur: Vec2;
  private snap: SectionSnapResult | null = null;
  private moved = false;
  private clicked = false;
  private last: PointerInfo;

  constructor(
    private readonly sp: SectionSpace,
    private readonly grip: BeamEndGrip,
    private readonly start: PointerInfo,
  ) {
    this.cur = grip.at;
    this.last = start;
  }

  move(p: PointerInfo) {
    this.last = p;
    const { screen: a } = this.start;
    this.moved ||= Math.hypot(p.screen.x - a.x, p.screen.y - a.y) > DRAG_PX;
    if (!this.moved && !this.clicked) return;
    const { other: from, beamId: exclude } = this.grip;
    this.snap = this.sp.snap(p.world, { from, shift: p.shift, alt: p.alt, exclude });
    this.cur = this.byNumber(from, this.snap.point);
  }

  /** Napsaná délka trámu má přednost před myší (standard 2.4). */
  private byNumber(from: Vec2, to: Vec2): Vec2 {
    const { len } = this.sp.s.typed;
    const v = parseNumber(len);
    const d = dist(from, to);
    return len === '' || !Number.isFinite(v) || d < 1e-6 ? to : add(from, mul(sub(to, from), v / d));
  }

  up() {
    if (this.moved) this.finish();
    else this.clicked = true;
  }

  down(p: PointerInfo): boolean {
    if (p.button === 2) this.escape();
    else if (p.button === 0 && this.clicked) {
      this.move(p);
      this.finish();
    }
    return true;
  }

  private finish() {
    // Neplatné číslo nic neposune a konec trámu zůstane v ruce (51-2a).
    if (refuseFields(this.sp.s, [{ name: 'Délka', rule: 'nonzero' }])) return void (this.clicked = true);
    this.escape();
    const { s, sec } = this.sp;
    const b = findBeam(s.model, this.grip.beamId);
    if (!sec || !b) return;
    const point = sectionBeamPoint(s.model, sec, this.cur, b.storeyId, this.grip.depth);
    s.run('beam.moveEnd', { beamId: b.id, end: this.grip.end, point });
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter') this.finish();
    else if (!editTyped(this.sp.s.typed, k.key, false)) return false;
    else {
      this.moved = true;
      this.move(this.last);
    }
    return true;
  }

  escape() {
    this.active = false;
    clearTyped(this.sp.s.typed);
  }

  tracker(): TrackerField[] | null {
    if (!this.moved && !this.clicked) return null;
    const { other: o } = this.grip;
    const len = Math.round(Math.hypot(this.cur.x - o.x, this.cur.y - o.y));
    return [{ label: 'Délka', value: typedText(this.sp.s, String(len)), active: true }];
  }

  overlay(): SectionOverlay {
    const prims = beamEndMarks(this.sp);
    if (!this.moved && !this.clicked) return { prims };
    return { prims, lines: [[this.grip.other, this.cur]], ...snapMark(this.cur, this.snap) };
  }
}
