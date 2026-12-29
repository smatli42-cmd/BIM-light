// Umístění hotového ostrůvku s LED nástrojem Podhled: obrys jde s kurzorem, chytá se ke stěnám, na osu místnosti a na osu
// stolu (Alt vypne), Šířka a Hloubka se dají napsat a Tab je přepíná. Klik ostrůvek položí i se světlem.
import {
  boxPoints,
  islandHost,
  keptInside,
  rectTrackerPoint,
  snapLevelBox,
  tablesIn,
  type Id,
  type LevelBox,
  type LevelSnap,
  type Vec2,
} from '@bim-light/core';
import { newIsland, placeIsland, setNewIsland } from '../../session/ceiling-island.ts';
import type { Session } from '../../session/session.ts';
import { refuseFields, WIDTH_DEPTH } from '../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import type { KeyInfo, Overlay, PointerInfo, TrackerField } from '../types.ts';
import { rectFields } from './slab-tool-parts.ts';

const middle = (b: LevelBox): Vec2 => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

export class IslandPlacer {
  readonly hint =
    'Klikněte do místnosti, ostrůvek se položí i s LED. Šířku můžete napsat (Tab = hloubka, Enter = položit).';
  private box: LevelBox | null = null;
  private snapped: LevelSnap | null = null;
  private last: PointerInfo | null = null;
  private room: Id | null = null;

  constructor(private readonly s: Session) {
    clearTyped(s.typed);
  }

  private get size() {
    const { width, depth } = newIsland(this.s);
    const { len, ang } = this.s.typed;
    return rectTrackerPoint({ x: 0, y: 0 }, { x: width, y: depth }, { width: len, depth: ang });
  }

  move(p: PointerInfo, roomId: Id | null) {
    const { s } = this;
    this.last = p;
    this.room = roomId;
    this.snapped = null;
    this.box = null;
    const room = roomId && s.model.rooms[roomId];
    if (!room) return;
    const { plan } = islandHost(s.model, room.storeyId, p.world, room);
    if (!plan.length) return;
    const { width: w, depth: d } = this.size;
    const { x, y } = p.world;
    const box = { x0: x - w / 2, y0: y - d / 2, x1: x + w / 2, y1: y + d / 2 };
    if (!p.alt) this.snapped = snapLevelBox({ plan }, tablesIn(s.model, room.storeyId, plan), box);
    this.box = keptInside(plan, this.snapped?.box ?? box);
  }

  place() {
    const { s, box, room } = this;
    if (!room) return s.toast('Tady není místnost. Nejdřív ji vytvořte nástrojem Místnost (N).', 'bad');
    if (!box) return s.toast('Místnost není uzavřená, ostrůvek v ní nejde založit.', 'bad');
    if (refuseFields(s, WIDTH_DEPTH)) return;
    const { width, depth, typed } = this.size;
    if (typed && !setNewIsland(s, { width, depth })) return;
    clearTyped(s.typed);
    placeIsland(s, room, middle(box));
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter' && this.box) this.place();
    else if (!this.box || k.ctrl || !editTyped(this.s.typed, k.key, true)) return false;
    else if (this.last) this.move(this.last, this.room);
    return true;
  }

  /** První Esc smaže rozepsané číslo, další opustí nástroj. */
  escape(): boolean {
    const { len, ang } = this.s.typed;
    clearTyped(this.s.typed);
    if (this.last) this.move(this.last, this.room);
    return len !== '' || ang !== '';
  }

  tracker(): TrackerField[] | null {
    const b = this.box;
    return b && rectFields('rect', [{ x: b.x0, y: b.y0 }], { x: b.x1, y: b.y1 }, this.s.typed, 0);
  }

  overlay(): Overlay {
    const b = this.box;
    const label = this.snapped?.label;
    return {
      ghosts: b ? [boxPoints(b)] : [],
      guides: this.snapped?.guides ?? [],
      snap: b && label ? { point: middle(b), label } : null,
    };
  }
}
