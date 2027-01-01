// Šikmá dělicí čára ve výkresu obkladu (návrh dělení ploch D2, Revit Split Face – otevřená čára od okraje
// k okraji): dva body přes společný kreslicí motor `DraftEngine` (standard ručního kreslení 2.2–2.4, 2.12 –
// délka a úhel u kurzoru, číslo + Tab, Enter, Backspace, Esc), přichycení k rohům, otvorům, hranám zón a dílů
// a ke spárám (`snapOnPanel`), úhel po 15° (do 4°). Druhý klik spustí covering.divide { dir: 'free' };
// čáru k hranám dílu protáhne jádro. Shift při druhém kliku = přes celou plochu (jako svislé Dělit).
import {
  divideParams,
  editPanelAt,
  inDirection,
  snapOnPanel,
  toDrawing,
  toPlane,
  type DraftShape,
  type RoomElevationPanel,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { DraftEngine, type DraftHost, type DraftSnap } from '../../interaction/tools/draft/draft-engine.ts';
import type { KeyInfo, TrackerField } from '../../interaction/types.ts';
import { directionReach } from '../../session/direction-reach.ts';
import { divideHint } from './region-hints.ts';
import { actionDone } from '../../session/elevation-tools.ts';
import { undoFloor } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { touchStroke } from '../../session/stroke.ts';

const SNAP_PX = 10;
const STEP = 15;

/** Úhel přitažený ke kroku 15° (standard 2.2; `reach` = dosah směru, direction-reach.ts); jinak bod beze změny. */
export function polarPoint(from: Vec2, p: Vec2, reach?: number): Vec2 {
  const len = Math.hypot(p.x - from.x, p.y - from.y);
  if (len < 1) return p;
  const deg = (Math.atan2(p.y - from.y, p.x - from.x) * 180) / Math.PI;
  const step = Math.round(deg / STEP) * STEP;
  if (!inDirection((Math.abs(deg - step) * Math.PI) / 180, len, reach)) return p;
  const r = (step * Math.PI) / 180;
  return { x: from.x + Math.cos(r) * len, y: from.y + Math.sin(r) * len };
}

export class FreeDivide {
  private engine: DraftEngine;
  /** Panel prvního bodu (druhý bod se drží téže stěny). */
  panel: RoomElevationPanel | null = null;
  shift = false;
  snapLabel: string | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly v: Viewport,
  ) {
    const host: DraftHost = {
      s,
      owner: () => ({ storeyId: '' }),
      px: (n) => n / this.v.s,
      toScreen: (p) => this.v.toScreen(p),
      snap: (raw, from, _dir, _shift, alt) => this.snap(raw, from, alt),
      commit: (shape) => this.commit(shape),
    };
    this.engine = new DraftEngine(host, 'line');
  }

  private room() {
    const roomId = this.s.model.roomElevations[this.id]?.roomId;
    return roomId ? this.s.model.rooms[roomId] : undefined;
  }

  private snap(raw: Vec2, from: Vec2 | null, alt: boolean): DraftSnap {
    const p = this.panel ?? editPanelAt(this.s.model, this.id, raw, true);
    const room = this.room();
    if (!p || !room) return { point: raw, label: null, guides: [] };
    const tol = this.s.elevationEdit.snap && !alt ? SNAP_PX / this.v.s : 0;
    const r = snapOnPanel(room, p, raw, tol);
    const both = !!r.u && !!r.v;
    let point = toDrawing(p, r.point);
    if (from && !both && !alt) point = polarPoint(from, point, directionReach(this.s.typed, 1 / this.v.s));
    const label = [r.u?.label, r.v?.label].filter(Boolean).join(' × ') || null;
    this.snapLabel = label;
    return { point, label, guides: [] };
  }

  /** Rozpracovaná čára (první bod položený). */
  get active(): boolean {
    return this.engine.points.length > 0;
  }

  /** Bod pod kurzorem (výkres) a náhled úsečky. */
  get cur(): Vec2 | null {
    return this.engine.cur;
  }

  get preview(): { a: Vec2; b: Vec2 } | null {
    const sh = this.engine.previewShape();
    return sh?.kind === 'line' ? { a: sh.a, b: sh.b } : null;
  }

  down(world: Vec2, alt: boolean, shift: boolean) {
    touchStroke(this.s, this, () => this, undoFloor(this.s));
    this.shift = shift;
    if (!this.engine.points.length) this.panel = editPanelAt(this.s.model, this.id, world, true);
    if (!this.panel) return;
    this.engine.down(world, 0, false, alt);
  }

  move(world: Vec2, alt: boolean, shift: boolean) {
    this.shift = shift;
    this.engine.move(world, false, alt);
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Escape') return this.cancel();
    return this.engine.key(k);
  }

  drawing = () => this.active;

  cancel(): boolean {
    const was = this.active;
    this.engine.escape();
    if (!this.engine.points.length) this.panel = null;
    return was;
  }

  tracker(): TrackerField[] | null {
    return this.engine.tracker();
  }

  hint(): string {
    return divideHint('free', this.active);
  }

  private commit(shape: DraftShape) {
    const p = this.panel;
    const room = this.room();
    this.panel = null;
    if (shape.kind !== 'line' || !p || !room) return;
    const a = toPlane(p, shape.a);
    const b = toPlane(p, shape.b);
    const base = divideParams(room.id, p, 'v', a, { surface: this.shift });
    const { at: _at, dir: _dir, ...face } = base;
    const pt = (q: Vec2) => ({ u: Math.round(q.x), v: Math.round(q.y) });
    const r = this.s.run('covering.divide', { ...face, dir: 'free', a: pt(a), b: pt(b) });
    if (r.ok) actionDone(this.s.elevationEdit);
  }
}
