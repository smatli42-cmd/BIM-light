// Tažení značek v půdorysu základů (návrh základů Z4): poznámka prostupu a rámeček spáry (footing.setNoteOffset)
// a sklopený řez podél pasu (footing.updateFoldedSection). Stisk zároveň vybere pas; klik bez tažení jen vybere.
import {
  foldedDrawings,
  footingFacts,
  resolveGraphics,
  isSelectable,
  plannedFootings,
  pointInPolygon,
  roundTo,
  shownFootingNotes,
  stripExtentOf,
  sub,
  type FootingSolved,
  type Id,
  type PlanNote,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import { trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';

type Command = readonly [string, Record<string, unknown>];

abstract class MarkDrag implements Mode {
  active = true;
  protected dragging = false;
  protected delta: Vec2 = { x: 0, y: 0 };
  abstract readonly hint: string;

  constructor(
    protected readonly s: Session,
    private readonly start: PointerInfo,
  ) {}

  protected abstract command(): Command;

  move(p: PointerInfo) {
    if (Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX)
      this.dragging = true;
    if (!this.dragging) return;
    const v = sub(p.world, this.start.world);
    this.delta = p.alt ? v : { x: roundTo(v.x), y: roundTo(v.y) };
  }

  up() {
    this.active = false;
    if (this.dragging && Math.hypot(this.delta.x, this.delta.y) > 0.5) this.s.run(...this.command());
  }

  down = () => false;
  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    return this.dragging ? { previewModel: this.s.editor.preview(...this.command()) } : {};
  }
}

class NoteDrag extends MarkDrag {
  readonly hint = 'Táhni poznámku. Zpátky na místo ji vrátí info box pasu.';

  constructor(
    s: Session,
    start: PointerInfo,
    private readonly n: PlanNote,
  ) {
    super(s, start);
  }

  protected command(): Command {
    const { footingId, openingId, stepId, at, home } = this.n;
    const offset = { x: at.x + this.delta.x - home.x, y: at.y + this.delta.y - home.y };
    return [
      'footing.setNoteOffset',
      { footingId, ...(openingId && { openingId }), ...(stepId && { stepId }), offset },
    ];
  }
}

class FoldDrag extends MarkDrag {
  readonly hint = 'Táhni sklopený řez podél pasu.';
  private readonly tangent: Vec2;
  private readonly length: number;

  constructor(
    s: Session,
    start: PointerInfo,
    private readonly f: FootingSolved,
    private readonly sectionId: Id,
    private readonly was: number,
  ) {
    super(s, start);
    const { start: a, end: b } = f.axis;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.tangent = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    this.length = stripExtentOf(s.model, f)?.length ?? 0;
  }

  private get at(): number {
    const by = this.delta.x * this.tangent.x + this.delta.y * this.tangent.y;
    return Math.min(Math.floor(this.length), Math.max(0, Math.round(this.was + by)));
  }

  protected command(): Command {
    return [
      'footing.updateFoldedSection',
      { footingId: this.f.footing.id, sectionId: this.sectionId, at: this.at },
    ];
  }

  tracker(): TrackerField[] | null {
    return this.dragging ? [{ label: 'Od začátku', value: trackerMm(this.at), active: false }] : null;
  }
}

/** Značka základu pod kurzorem: poznámka leží nad sklopeným řezem. */
function markUnder(s: Session, p: PointerInfo): { id: Id; drag: () => Mode } | null {
  const free = (id: Id) => isSelectable(s.model, s.view, id);
  const note = shownFootingNotes(s.model, s.view).find((n) => pointInPolygon(p.world, n.box));
  if (note && free(note.footingId)) return { id: note.footingId, drag: () => new NoteDrag(s, p, note) };
  for (const f of plannedFootings(s.model, s.view.storeyId)) {
    if (!f.footing.foldedSections || !free(f.footing.id)) continue;
    if (
      !resolveGraphics(s.model.display, s.view, footingFacts(s.model, f.footing)).item('footing.folded')
        ?.stroke
    )
      continue;
    const d = foldedDrawings(s.model, f).find((x) => pointInPolygon(p.world, x.box));
    const at = f.footing.foldedSections.find((x) => x.id === d?.id)?.at;
    if (d && at !== undefined) return { id: f.footing.id, drag: () => new FoldDrag(s, p, f, d.id, at) };
  }
  return null;
}

/** Stisk na poznámce nebo sklopeném řezu; null = nic pod kurzorem. */
export function pressFootingMark(s: Session, p: PointerInfo): Mode | null {
  if (s.view.kind !== 'foundation' || s.screen.isolate || p.shift) return null;
  const hit = markUnder(s, p);
  if (!hit) return null;
  if (s.selection.singleFooting !== hit.id) s.selection.only('footingIds', [hit.id]);
  return hit.drag();
}
