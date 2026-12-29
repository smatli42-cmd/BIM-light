// Trámy v půdorysu (S4a): klik do trámu vybere (Shift přidá / ubere), tažení posune vybrané trámy
// (beam.move, jedno Undo); čtvereček na konci osy jediného vybraného trámu se táhne nebo klikne a klikne
// (beam.moveEnd – pohne se jen uchopený konec, výška konce zůstane; základ 25). Přichytávání, Alt vypne.
import { add, beamsAt, dist, findBeam, roundTo, sub, type Id, type Model, type Vec2 } from '@bim-light/core';
import { dragSelection } from '../../../session/move-selection.ts';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import { deltaFields, trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag, typedText } from './click-or-drag.ts';

/** Trám pod kurzorem (uvnitř obrysu nebo do 3 px od něj). */
export function beamUnder(s: Session, p: PointerInfo): Id | null {
  if (s.screen.isolate) return null;
  return beamsAt(s.model, s.view, p.world, s.viewport.px(3))[0] ?? null;
}

export const selectBeams = (s: Session, ids: readonly Id[]) => s.selection.only('beamIds', ids);

/** Stisk na trám: Shift přidá / ubere hned, jinak výběr a možné tažení. */
export function pressBeam(s: Session, p: PointerInfo): Mode | null | undefined {
  const id = beamUnder(s, p);
  if (!id) return undefined;
  if (p.shift) {
    s.selection.toggle('beamIds', id);
    return null;
  }
  if (!s.selection.beams.includes(id)) selectBeams(s, [id]);
  return new BeamMoveMode(s, p);
}

export class BeamMoveMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };

  constructor(
    private readonly s: Session,
    private readonly start: PointerInfo,
  ) {}

  private get own(): [string, object] {
    return ['beam.move', { beamIds: this.s.selection.beams, vector: this.vector }];
  }

  move(p: PointerInfo) {
    const far = dist(p.screen, this.start.screen) > DRAG_PX;
    if (!this.dragging && far) this.dragging = true;
    if (!this.dragging) return;
    const v = sub(p.world, this.start.world);
    this.vector = p.alt ? v : { x: roundTo(v.x), y: roundTo(v.y) };
  }

  up() {
    this.active = false;
    if (this.dragging && Math.hypot(this.vector.x, this.vector.y) > 0.5)
      dragSelection(this.s, this.vector, this.own);
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    if (!this.dragging) return {};
    return {
      previewModel: dragSelection(this.s, this.vector, this.own, true),
      lines: [[this.start.world, add(this.start.world, this.vector)]],
    };
  }

  tracker(): TrackerField[] | null {
    return this.dragging ? deltaFields(this.start.world, add(this.start.world, this.vector)) : null;
  }
}

/** Úchop konce osy vybraného trámu: nový bod v půdorysu, výška konce zůstane. */
export class BeamEndMode extends ClickOrDrag {
  readonly hint =
    'Klikni nebo pusť konec trámu na nové místo (přichytává se; Alt vypne). Výška konce zůstane.';
  private point: Vec2;
  private readonly other: Vec2;
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly beamId: Id,
    private readonly end: 'start' | 'end',
    start: PointerInfo,
  ) {
    super(s, start, true);
    const b = findBeam(s.model, beamId);
    this.point = b ? b[end] : start.world;
    this.other = b ? b[end === 'start' ? 'end' : 'start'] : start.world;
  }

  private params() {
    return { beamId: this.beamId, end: this.end, point: { x: this.point.x, y: this.point.y } };
  }

  protected override rules() {
    return ['nonzero'] as const;
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const r = this.s.snap(p.world, { from: this.other, alt: p.alt, exclude: new Set([this.beamId]) });
    this.point = this.byNumber(this.other, r.point);
    this.preview = this.s.editor.preview('beam.moveEnd', this.params());
  }

  protected finish() {
    this.done();
    this.preview = null;
    this.s.run('beam.moveEnd', this.params());
  }

  tracker(): TrackerField[] {
    return [
      {
        label: 'Délka v půdorysu',
        value: typedText(this.s, trackerMm(dist(this.other, this.point))),
        active: false,
      },
    ];
  }

  overlay(): Overlay {
    return { previewModel: this.preview, lines: [[this.other, this.point]], markers: [this.point] };
  }
}
