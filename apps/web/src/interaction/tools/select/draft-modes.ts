// 2D kresba nástrojem Výběr (pravidla-interakce: Výběr; základ 25): klik na čáru (do 5 px) nebo do šrafy
// vybere, Shift přidá / ubere; tažení posune výběr (selection.move); čtvereček úchytu vybrané položky se
// táhne nebo klikne a klikne (draft.setVertex, přichytávání ke kresbě i stěnám, Alt vypne). Jen příkazy.
import { add, dist, draftGrips, draftsAt, roundTo, sub, type Id, type Vec2 } from '@bim-light/core';
import { moveSelectionParams } from '../../../session/move-selection.ts';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import { deltaFields, trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag, typedText } from './click-or-drag.ts';

const owner = (s: Session) => ({ kind: 'storey' as const, storeyId: s.view.storeyId });

/** Kresba pod kurzorem: čára do 5 px, nebo (inside) i plocha šrafy. */
export function draftUnder(s: Session, p: PointerInfo, inside = false): Id | null {
  if (s.screen.isolate) return null;
  const hits = draftsAt(s.model, s.view, owner(s), p.world, s.viewport.px(5));
  return hits.find((h) => inside || !h.inside)?.id ?? null;
}

/** Úchyt vybrané kresby pod kurzorem (do 7 px). */
export function draftGripAt(s: Session, p: PointerInfo): { id: Id; index: number } | null {
  if (s.tool.id !== 'select') return null;
  for (const id of s.selection.drafts) {
    const d = s.model.drafts[id];
    // Zamčená kresba úchyty nemá (nekreslí se).
    const i =
      d && !d.locked
        ? draftGrips(d).findIndex((q) => Math.hypot(q.x - p.world.x, q.y - p.world.y) <= s.viewport.px(7))
        : -1;
    if (i >= 0) return { id, index: i };
  }
  return null;
}

/** Úchyty vybrané kresby v px (kreslí je renderer spolu s úchyty stěn). */
export const draftGripViews = (s: Session) =>
  s.tool.id !== 'select'
    ? []
    : s.selection.drafts.flatMap((id) => {
        const d = s.model.drafts[id];
        return d && !d.locked
          ? draftGrips(d).map((q) => ({ end: 'vertex', at: s.viewport.toScreen(q) }))
          : [];
      });

const DONE: Mode = { active: false, move() {}, up() {}, down: () => false, escape() {}, overlay: () => ({}) };

const selectDraft = (s: Session, id: Id) => s.selection.only('draftIds', [id]);

/** Stisk na kresbu (úchyt, čára; s `inside` i plocha šrafy); undefined = nic pod kurzorem. */
export function pressDraft(s: Session, p: PointerInfo, inside = false): Mode | undefined {
  const grip = draftGripAt(s, p);
  if (grip && !p.shift) return new DraftGripMode(s, grip.id, grip.index, p);
  const id = draftUnder(s, p, inside);
  if (!id) return undefined;
  if (p.shift) return (s.selection.toggle('draftIds', id), DONE);
  if (!s.selection.drafts.includes(id)) selectDraft(s, id);
  return new DraftMoveMode(s, p);
}

/** Tažení vybrané kresby (a všeho dalšího vybraného) – jedno Undo. */
class DraftMoveMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };
  readonly hint = 'Táhni výběr; Del smaže.';

  constructor(
    private readonly s: Session,
    private readonly start: PointerInfo,
  ) {}

  private params() {
    return { ...moveSelectionParams(this.s.selection), vector: this.vector };
  }

  move(p: PointerInfo) {
    if (Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX)
      this.dragging = true;
    if (!this.dragging) return;
    const r = this.s.snap(p.world, {
      from: this.start.world,
      alt: p.alt,
      orthoOnly: p.shift,
      exclude: new Set(this.s.selection.drafts),
    });
    const v = sub(r.point, this.start.world);
    this.vector = p.alt || r.snap ? v : { x: roundTo(v.x), y: roundTo(v.y) };
  }

  up() {
    this.active = false;
    if (this.dragging && Math.hypot(this.vector.x, this.vector.y) > 0.5)
      this.s.run('selection.move', this.params());
  }

  down = () => false;
  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    if (!this.dragging) return {};
    return {
      previewModel: this.s.editor.preview('selection.move', this.params()),
      lines: [[this.start.world, add(this.start.world, this.vector)]],
    };
  }

  tracker(): TrackerField[] | null {
    return this.dragging ? deltaFields(this.start.world, add(this.start.world, this.vector)) : null;
  }
}

/** Úchyt bodu kresby: konec, vrchol, střed nebo poloměr. */
class DraftGripMode extends ClickOrDrag {
  readonly hint = 'Klikni nebo pusť bod na nové místo (přichytává se; Alt vypne).';
  private point: Vec2;
  private readonly origin: Vec2;
  private label: string | null = null;

  constructor(
    s: Session,
    private readonly id: Id,
    private readonly index: number,
    start: PointerInfo,
  ) {
    super(s, start, true);
    const d = s.model.drafts[id];
    this.point = (d && draftGrips(d)[index]) ?? start.world;
    this.origin = this.point;
  }

  private params() {
    return { draftId: this.id, index: this.index, point: { x: this.point.x, y: this.point.y } };
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const r = this.s.snap(p.world, { alt: p.alt, exclude: new Set([this.id]) });
    this.point = this.byNumber(this.origin, r.point);
    this.label = r.snap?.label ?? null;
  }

  protected finish() {
    this.done();
    this.s.run('draft.setVertex', this.params());
  }

  tracker(): TrackerField[] {
    const value = typedText(this.s, trackerMm(dist(this.origin, this.point)));
    return [{ label: 'Vzdálenost', value, active: false }, ...deltaFields(this.origin, this.point)];
  }

  overlay(): Overlay {
    const snap = this.label ? { point: this.point, label: this.label } : null;
    return {
      previewModel: this.s.editor.preview('draft.setVertex', this.params()),
      markers: [this.point],
      snap,
    };
  }
}
