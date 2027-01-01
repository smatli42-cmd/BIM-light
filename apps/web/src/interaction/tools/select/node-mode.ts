// Posun uzlu vybrané stěny (katalog kreslení 5): klik nebo tažení, přichytávání od pevného konce,
// náhled a dočasné kóty během tažení, napojení na volný konec jiné stěny.
import {
  allWalls,
  dist,
  endPoint,
  findWall,
  type Id,
  type Model,
  type PathEnd,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { deltaFields, trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag, typedText } from './click-or-drag.ts';

/** Volný konec jiné stěny pod bodem (přitažení uzlu = napojení, katalog kreslení 5). */
function nodeTarget(s: Session, wallId: Id, p: Vec2, tol: number) {
  for (const w of allWalls(s.model)) {
    if (w.id === wallId || w.storeyId !== s.storeyId) continue;
    for (const end of ['start', 'end'] as const) {
      if (dist(endPoint(w.path, end), p) <= tol)
        return { wallId: w.id, at: end === 'start' ? ('ATSTART' as const) : ('ATEND' as const) };
    }
  }
  return null;
}

/** Posun uzlu: pohne se uchopený konec, stěny v rohu jdou s ním (základ 25). */
export class NodeMode extends ClickOrDrag {
  readonly hint = 'Klikni nebo pusť uzel na nové místo (přichytává se). U uzlu jiné stěny se konec napojí.';
  private point: Vec2;
  private readonly origin: Vec2;
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly wallId: Id,
    private readonly end: PathEnd,
    start: PointerInfo,
    drag: boolean,
  ) {
    super(s, start, drag);
    s.lenEnd = end;
    const w = findWall(s.model, wallId);
    this.point = w ? endPoint(w.path, end) : start.world;
    this.origin = this.point;
  }

  protected override rules() {
    return ['nonzero'] as const;
  }

  protected update(p: PointerInfo) {
    this.last = p;
    // Jako při kreslení: od pevného konce platí úhlové kroky a délka se zaokrouhluje na 10 mm.
    const w = findWall(this.s.model, this.wallId);
    const from = w ? endPoint(w.path, this.end === 'start' ? 'end' : 'start') : null;
    const typedFromGrip = w?.path.kind !== 'line';
    const exclude = new Set([this.wallId]);
    const opts = { alt: p.alt, orthoOnly: p.shift, from, exclude, typedFromGrip };
    // Číslo = délka přímé stěny, u oblouku vzdálenost posunu (jako v trackeru).
    this.point = this.byNumber(
      w?.path.kind === 'line' ? from : this.origin,
      this.s.snap(p.world, opts).point,
    );
    // Náhled celé změny (navazující stěny, dočasné kóty – katalog kreslení 5.2), nic se neukládá.
    this.preview =
      this.moved || !this.dragging ? this.s.editor.preview('wall.moveEndpoint', this.params()) : null;
  }

  private params() {
    const target = nodeTarget(this.s, this.wallId, this.point, this.s.viewport.px(14));
    return {
      wallId: this.wallId,
      end: this.end,
      point: this.point,
      ...(target ? { connectTo: target } : {}),
    };
  }

  protected finish() {
    this.done();
    this.preview = null;
    this.s.run('wall.moveEndpoint', this.params());
  }

  /** Délka stěny po posunu (u přímé stěny), vzdálenost posunu a ΔX / ΔY. */
  tracker(): TrackerField[] | null {
    const w = findWall(this.s.model, this.wallId);
    if (!w) return null;
    const other = endPoint(w.path, this.end === 'start' ? 'end' : 'start');
    const fields: TrackerField[] = [];
    const moved = trackerMm(dist(this.origin, this.point));
    const straight = w.path.kind === 'line';
    if (straight)
      fields.push({
        label: 'Délka',
        value: typedText(this.s, trackerMm(dist(other, this.point))),
        active: true,
      });
    fields.push({
      label: 'Vzdálenost',
      value: straight ? moved : typedText(this.s, moved),
      active: false,
    });
    return [...fields, ...deltaFields(this.origin, this.point)];
  }

  overlay(): Overlay {
    const w = findWall(this.s.model, this.wallId);
    if (!w) return {};
    const other = endPoint(w.path, this.end === 'start' ? 'end' : 'start');
    if (this.preview) return { previewModel: this.preview, markers: [this.point] };
    return { lines: [[other, this.point]], markers: [this.point] };
  }
}
