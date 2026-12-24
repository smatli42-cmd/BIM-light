// Výběr rámečkem a přesun výběru tažením myší (pravidla-interakce: Výběr; základ 25).
import {
  add,
  allWallGeometry,
  rectOf,
  roundTo,
  sub,
  type Id,
  type PickIds,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../../canvas/viewport.ts';
import { dragSelection, isMixed } from '../../../session/move-selection.ts';
import type { Session } from '../../../session/session.ts';
import { pickTerrain, TERRAIN_PX } from '../../../session/terrain-ui.ts';
import { viewDrawing } from '../../../render/drawings.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { applyBoxPick, type BoxOp } from './box-op.ts';
import { boxPick } from './box-pick.ts';

const far = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) > DRAG_PX;

/** Plocha rámečku: výřez a co v něm leží (`crossing` = i protnuté prvky); půdorys nebo okno řezu. */
export interface BoxSurface {
  readonly viewport: Viewport;
  pick(a: Vec2, b: Vec2, crossing: boolean): PickIds;
  /** Klik bez tahu do prázdna (nic se nepřidává ani neubírá): terén pod kurzorem. */
  click?(p: Vec2): void;
}

const planBox = (s: Session): BoxSurface => ({
  viewport: s.viewport,
  pick: (a, b, crossing) => boxPick(s, rectOf(a, b), crossing),
  click: (p) => pickTerrain(s, viewDrawing(s, s.model, s.viewId).primitives, p, s.viewport.px(TERRAIN_PX)),
});

/** Rámeček: zleva doprava jen celé prvky, zprava doleva i protnuté; Shift přidá, Ctrl odebere. */
export class BoxMode implements Mode {
  active = true;
  private b: Vec2;
  private moved = false;

  constructor(
    private readonly s: Session,
    private readonly a: Vec2,
    private readonly op: BoxOp,
    private readonly on: BoxSurface = planBox(s),
  ) {
    this.b = a;
  }

  move(p: PointerInfo) {
    this.b = p.screen;
    if (far(this.a, this.b)) this.moved = true;
  }

  up() {
    this.active = false;
    const s = this.s;
    const v = this.on.viewport;
    if (!this.moved) {
      applyBoxPick(s.selection, null, this.op);
      if (this.op === 'replace') this.on.click?.(v.toWorld(this.a));
      return;
    }
    // Všechny druhy, které vrací jádro; Shift přidá a nic neubere (revize 52-1), Ctrl odebere.
    const got = this.on.pick(v.toWorld(this.a), v.toWorld(this.b), this.b.x < this.a.x);
    applyBoxPick(s.selection, got, this.op);
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    return this.moved ? { box: { a: this.a, b: this.b, crossing: this.b.x < this.a.x } } : {};
  }
}

/** Stisk na stěně: klik vybere, tažení přesune celý výběr (navazující stěny se natáhnou). */
export class PressWallMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };

  constructor(
    private readonly s: Session,
    private readonly wallId: Id,
    private readonly start: PointerInfo,
  ) {}

  move(p: PointerInfo) {
    if (!this.dragging && far(p.screen, this.start.screen)) this.dragging = true;
    if (!this.dragging) return;
    const v = sub(p.world, this.start.world);
    this.vector = p.alt ? v : { x: roundTo(v.x), y: roundTo(v.y) };
  }

  up(p: PointerInfo) {
    this.active = false;
    const s = this.s;
    if (!this.dragging) {
      if (!p.shift) s.selection.only('wallIds', [this.wallId]);
      return;
    }
    if (Math.hypot(this.vector.x, this.vector.y) > 0.5) dragSelection(s, this.vector, this.own);
  }

  private get own(): [string, object] {
    return ['wall.move', { wallIds: this.s.selection.walls, vector: this.vector }];
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    if (!this.dragging) return {};
    const lines: [Vec2, Vec2][] = [[this.start.world, add(this.start.world, this.vector)]];
    if (isMixed(this.s.selection))
      return { previewModel: dragSelection(this.s, this.vector, this.own, true), lines };
    const geoms = allWallGeometry(this.s.model, this.s.storeyId);
    const ghosts = this.s.selection.walls
      .map((id) => (geoms.get(id)?.outlines ?? []).map((loop) => loop.map((q) => add(q, this.vector))))
      .flat();
    return { ghosts, lines };
  }

  tracker() {
    return this.dragging
      ? [
          {
            label: 'Posun',
            value: String(Math.round(Math.hypot(this.vector.x, this.vector.y))),
            active: true,
          },
        ]
      : null;
  }
}
