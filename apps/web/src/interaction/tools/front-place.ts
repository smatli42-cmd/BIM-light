// Předstěna pod kurzorem (docs/navrh-zarizovaci-predmety.md kap. 5, Z4): nejbližší stěna a volná mezera na jejím líci,
// kterou předstěna vyplní. Náhled i příkaz počítá totéž jádro.
import {
  add,
  dist,
  gapAt,
  isWallFront,
  mul,
  nearestWall,
  norm,
  sub,
  type FaceLine,
  type FrontGap,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { fixtureUi } from '../../session/fixtures.ts';
import type { Session } from '../../session/session.ts';
import { gapViews } from '../gap-view.ts';
import type { Overlay } from '../types.ts';

/** Kótovací čára šířky před lícem předstěny (px). */
const DIM_OFF = 34;
/** Na kolik dílů se dělí předstěna u oblouku. */
const ARC_STEPS = 24;

/** Místo předstěny; `gap` null = na stěně není volno. */
export interface FrontNow {
  readonly wallId: Id;
  readonly line: FaceLine;
  /** Místo na líci pod kurzorem. */
  readonly at: Vec2;
  readonly gap: FrontGap | null;
}

export class FrontPlacing {
  private last: { key: string; of: Model; now: FrontNow | null } | null = null;

  constructor(private readonly s: Session) {}

  /** Počítá se jednou na polohu, míry a model. */
  now(at: Vec2 | null): FrontNow | null {
    const { s } = this;
    const { front } = fixtureUi(s);
    const key = JSON.stringify([at, front, s.storeyId]);
    if (this.last?.key === key && this.last.of === s.model) return this.last.now;
    const hit = at && nearestWall(s.model, s.storeyId, at, undefined, (h) => !isWallFront(h.line.wall));
    const now = hit && {
      ...{ wallId: hit.line.wall.id, line: hit.line, at: hit.line.at(hit.t).point },
      gap: gapAt(s.model, hit.line, hit.t, front),
    };
    this.last = { key, of: s.model, now };
    return now;
  }

  /** Vloží předstěnu příkazem, jaký pošle AI; false = není kam. */
  place(at: Vec2 | null): boolean {
    const [now, { front }] = [this.now(at), fixtureUi(this.s)];
    if (!now) return false;
    const { wallId, line } = now;
    const params = { wallId, face: line.face, at: now.at, ...front, status: this.s.options.newStatus };
    return this.s.run('wallFront.create', params).ok;
  }

  overlay(at: Vec2 | null): Overlay {
    const now = this.now(at);
    if (!now?.gap) return {};
    const { line, gap } = now;
    const { depth } = fixtureUi(this.s).front;
    const n = line.arc ? ARC_STEPS : 1;
    const back = Array.from({ length: n + 1 }, (_, i) => line.at(gap.lo + ((gap.hi - gap.lo) * i) / n));
    const off = (d: number) => back.map((p) => add(p.point, mul(p.out, d)));
    const ring = [...off(0), ...off(depth).reverse()];
    return { ghosts: [ring], ...(!line.arc && { tempDims: this.width(now, off) }) };
  }

  private width({ wallId, gap }: FrontNow, off: (d: number) => Vec2[]) {
    const pts = off(fixtureUi(this.s).front.depth + this.s.viewport.px(DIM_OFF));
    const [to, from] = [pts[0], pts.at(-1)];
    if (!gap || !to || !from) return [];
    const dir = norm(sub(to, from));
    const other = { kind: 'wall', id: wallId } as const;
    return gapViews(
      this.s,
      'front',
      [{ side: 'left', value: dist(from, to), from, to, dir, other, span: [0, 0] }],
      [],
    );
  }
}
