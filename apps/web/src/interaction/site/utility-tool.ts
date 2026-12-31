// Kreslení přípojky v situaci (navrh-situace kap. 7, S3) společným motorem DraftEngine: délka a úhel u kurzoru, Shift,
// Backspace, Enter i dvojklik jako jinde. Hotovou trasu uloží příkaz site.addUtility.
import { zoneBand, bandHalf, utilityWord, type DraftShape, type Vec2, type View } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { drawUtility, pickUtility, siteUi } from '../../session/site-ui.ts';
import { DraftEngine } from '../tools/draft/draft-engine.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { snapInSite, toHouse } from './plan-snap.ts';

export const segments = (points: readonly Vec2[]) =>
  points.slice(1).map((b, i) => [points[i] as Vec2, b] as const);

export class UtilityTool implements Tool {
  /** Pro klávesy je to řetězová čára. */
  readonly id = 'draftPolyline';
  private readonly engine: DraftEngine;

  constructor(
    private readonly s: Session,
    private readonly view: () => View | null,
    private readonly viewport: Pick<Viewport, 'px' | 'toScreen'>,
  ) {
    this.engine = new DraftEngine(
      {
        s,
        owner: () => ({ storeyId: '' }),
        px: (n) => viewport.px(n),
        toScreen: (p) => viewport.toScreen(p),
        snap: (raw, from, prevDir, shift, alt, guidePoints) =>
          snapInSite(s, view(), viewport, raw, { from, prevDir, shift, alt, guidePoints }),
        commit: (shape) => this.commit(shape),
      },
      'polyline',
    );
  }

  private no = 0;

  /** Nástroj pro kreslení číslo `no`; body z předchozího zahodí. */
  current(no: number): this {
    if (no !== this.no) while (this.engine.escape());
    this.no = no;
    return this;
  }

  private commit(shape: DraftShape): boolean {
    const v = this.view();
    if (shape.kind !== 'polyline' || !v) return false;
    const { points, closed } = shape.path;
    const route = closed ? [...points, points[0] as Vec2] : points;
    const r = this.s.run('site.addUtility', {
      ...siteUi(this.s).next,
      points: route.map((p) => toHouse(this.s, v, p)),
      viewId: v.id,
    });
    if (!r.ok || !r.created[0]) return false;
    drawUtility(this.s, null);
    pickUtility(this.s, r.created[0]);
    return true;
  }

  hint = () => {
    if (!this.engine.points.length)
      return `Klikni začátek: ${utilityWord(siteUi(this.s).next)}. Kresli od stavby k řadu, Alt vypne přichycení.`;
    return 'Klikni další bod nebo napiš délku (Tab = úhel). Enter nebo dvojklik dokončí, Backspace ubere bod.';
  };
  down = (p: PointerInfo) => this.engine.down(p.world, p.button, p.shift, p.alt);
  move = (p: PointerInfo) => this.engine.move(p.world, p.shift, p.alt);
  up() {}
  dblclick = () => this.engine.finish();
  drawing = () => this.engine.drawing();

  /** Trasa jsou jen úsečky, oblouk (M) nemá; Delete a šipky patří stavbě v jiném okně. */
  key(k: KeyInfo): boolean {
    if (!k.ctrl && k.key.toLowerCase() === 'm') return true;
    return this.engine.key(k) || k.key === 'Delete' || k.key === 'Backspace' || k.key.startsWith('Arrow');
  }

  /** Esc: zahodí rozkreslenou trasu, pak kreslení ukončí. */
  escape() {
    if (!this.engine.escape()) drawUtility(this.s, null);
    return true;
  }

  tracker = (): TrackerField[] | null => this.engine.tracker();

  overlay(): Overlay {
    const { points, cur, label, snapRes } = this.engine;
    const route = cur && points.length ? [...points, cur] : points;
    const half = bandHalf(siteUi(this.s).next) * 1000;
    return {
      snap: label && cur ? { point: cur, label } : null,
      guides: snapRes?.guides ?? [],
      markers: points.length || !cur || label ? points : [cur],
      lines: segments(route),
      ghosts: half && route.length > 1 ? zoneBand(route, half) : [],
    };
  }
}
