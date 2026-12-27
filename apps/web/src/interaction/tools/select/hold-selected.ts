// Tah posouvá vybraný prvek (základ 25): leží-li pod stiskem vybraný prvek, táhne se on, i když by nový klik
// vybral jiný (popisek místnosti, stěnu, desku nad ním). Klik bez tahu vybírá dál jako obvykle.
import { findBeam, findRoof, findSlab, findWall, type Id } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, Overlay, PointerInfo } from '../../types.ts';
import { BeamMoveMode } from './beam-modes.ts';
import { PressWallMode } from './drag-modes.ts';
import { PressOpeningMode } from './opening-modes.ts';
import { allUnder } from './plan-under.ts';
import { PressRoomMode } from './room-modes.ts';
import { PressOutlineMode, type OutlineKind } from './slab-modes.ts';

function outlineKind(s: Session, id: Id): OutlineKind | null {
  const m = s.model;
  if (m.cabinets[id]) return 'cabinet';
  if (m.items[id]) return 'item';
  if (m.drains[id]) return 'drain';
  if (m.railings[id]) return 'railing';
  if (m.stairs[id]) return 'stair';
  if (m.slabOpenings[id]) return 'hole';
  if (findSlab(m, id)) return 'slab';
  return findRoof(m, id) ? 'roof' : null;
}

/** Režim tažení vybraného prvku podle jeho druhu. */
function dragMode(s: Session, id: Id, p: PointerInfo): Mode | null {
  if (s.model.openings[id]) return new PressOpeningMode(s, id, p);
  if (s.model.rooms[id]) return new PressRoomMode(s, id, p);
  if (findWall(s.model, id)) return new PressWallMode(s, id, p);
  if (findBeam(s.model, id)) return new BeamMoveMode(s, p);
  const kind = outlineKind(s, id);
  return kind ? new PressOutlineMode(s, kind, id, p) : null;
}

/** Drží stisk nad vybraným prvkem: tah posune jeho, puštění bez tahu provede obyčejný klik. */
export class HoldSelectedMode implements Mode {
  active = true;
  private dragging = false;

  readonly hint: string;

  constructor(
    private readonly start: PointerInfo,
    private readonly drag: Mode,
    private readonly click: (up: PointerInfo) => void,
  ) {
    this.hint = drag.hint ?? '';
  }

  move(p: PointerInfo) {
    if (Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX)
      this.dragging = true;
    if (this.dragging) this.drag.move(p);
  }

  up(p: PointerInfo) {
    this.active = false;
    if (this.dragging) this.drag.up(p);
    else this.click(p);
  }

  down() {
    return false;
  }

  /** Při tahu jde psát číslo, když ho režim bere. */
  key(k: KeyInfo): boolean {
    if (!this.dragging || !this.drag.key?.(k)) return false;
    this.active = this.drag.active;
    return true;
  }

  escape() {
    this.active = false;
    this.drag.escape();
  }

  overlay(): Overlay {
    return this.dragging ? this.drag.overlay() : {};
  }

  tracker() {
    return this.dragging ? (this.drag.tracker?.() ?? null) : null;
  }
}

/** Režim pro stisk nad vybraným prvkem, jinak null. */
export function holdSelected(s: Session, p: PointerInfo, click: (up: PointerInfo) => void): Mode | null {
  if (p.button !== 0 || p.shift) return null;
  const id = allUnder(s, p).find((x) => s.selection.has(x));
  const drag = id ? dragMode(s, id, p) : null;
  return drag ? new HoldSelectedMode(p, drag, click) : null;
}
