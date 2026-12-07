// Tažení popisu ramene a čáry zlomu vybraného schodiště v půdorysu (K5b, doplněk E11; Archicad / Revit –
// popis a zlom jde posunout): stisk na popisu posune popis (v osách ramene, jde se schodištěm), stisk na čáře
// zlomu ho přesune na stupeň pod kurzorem. Jen u jednoho vybraného schodiště a nezamčené úpravy; zápis jedním
// příkazem stair.setPlanMark (Undo, totéž umí AI). Natočení a „Obnovit výchozí“ v info boxu.
import {
  dot,
  leftNormal,
  roundTo,
  stairGeometryOf,
  stairMarkHandles,
  sub,
  treadAt,
  type Id,
  type StairLabelHandle,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import { segDist } from '../../screen.ts';
import type { Overlay, PointerInfo } from '../../types.ts';

const PICK_PX = 6;

type Hit = { id: Id; label: StairLabelHandle } | { id: Id; brk: true };

function markUnder(s: Session, p: PointerInfo): Hit | null {
  const id = s.selection.stairs.length === 1 ? s.selection.stairs[0] : undefined;
  const st = id ? s.model.stairs[id] : undefined;
  const h = id && st ? stairMarkHandles(s.model, st, s.view) : null;
  if (!id || !h || h.locked) return null;
  const r = Math.max(s.viewport.px(10), s.model.display.paperSizes.labelText * s.view.scale);
  const label = h.labels.find((l) => Math.hypot(p.world.x - l.at.x, p.world.y - l.at.y) <= r);
  if (label) return { id, label };
  const b = h.brk;
  if (b && segDist(p.screen, s.viewport.toScreen(b.a), s.viewport.toScreen(b.b)) <= PICK_PX)
    return { id, brk: true };
  return null;
}

class StairMarkDrag implements Mode {
  active = true;
  private dragging = false;
  private params: Record<string, unknown> | null = null;
  readonly hint: string;

  constructor(
    private readonly s: Session,
    private readonly hit: Hit,
    private readonly start: PointerInfo,
  ) {
    this.hint =
      'label' in hit
        ? 'Táhni popis ramene; jde se schodištěm. Natočení a Obnovit výchozí v info boxu.'
        : 'Táhni zlom na jiný stupeň. Obnovit výchozí v info boxu.';
  }

  private labelParams(l: StairLabelHandle, p: PointerInfo) {
    const v = sub(p.world, this.start.world);
    const old = this.s.model.stairs[this.hit.id]?.planMark?.labels?.[String(l.run)];
    const along = (old?.along ?? 0) + dot(v, l.dir);
    const across = (old?.across ?? 0) + dot(v, leftNormal(l.dir));
    const r = (x: number) => (p.alt ? x : roundTo(x));
    return { label: { run: l.run, along: r(along), across: r(across) } };
  }

  private breakParams(world: Vec2) {
    const st = this.s.model.stairs[this.hit.id];
    const g = st ? stairGeometryOf(this.s.model, st) : null;
    const step = g && typeof g !== 'string' ? treadAt(g, world) : null;
    return step ? { breakStep: step } : null;
  }

  move(p: PointerInfo) {
    const far = Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX;
    if (!this.dragging && far) this.dragging = true;
    if (!this.dragging) return;
    const next = 'label' in this.hit ? this.labelParams(this.hit.label, p) : this.breakParams(p.world);
    if (next) this.params = { stairId: this.hit.id, ...next };
  }

  up() {
    this.active = false;
    if (this.dragging && this.params) this.s.run('stair.setPlanMark', this.params);
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    if (!this.dragging || !this.params) return { selected: [this.hit.id] };
    return { previewModel: this.s.editor.preview('stair.setPlanMark', this.params), selected: [this.hit.id] };
  }
}

/** Stisk na popisu nebo zlomu vybraného schodiště: režim tažení (nebo null). */
export function pressStairMark(s: Session, p: PointerInfo): Mode | null {
  if (p.shift) return null;
  const hit = markUnder(s, p);
  return hit ? new StairMarkDrag(s, hit, p) : null;
}
