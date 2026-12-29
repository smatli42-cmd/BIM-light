// Tažení úchytů základu v půdorysu základů (maketa N3, N4; návrh základů 3.5): bok pasu a roh patky mění rozměr
// (footing-size-modes.ts), konec pasu pod stěnou přesah a konec samostatného pasu jeho čáru – příkaz footing.update.
import {
  add,
  dist,
  dot,
  mul,
  roundTo,
  solvedFooting,
  sub,
  tangentAt,
  trackerPoint,
  type FootingSolved,
  type Id,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { footingGripPoints, STRIP_GRIPS } from '../../footing-grips.ts';
import type { Mode } from '../../mode.ts';
import { deltaFields } from '../../tracker-fields.ts';
import type { PointerInfo, TrackerField } from '../../types.ts';
import { FootingMode, MIN_SIZE, typedText } from './footing-mode.ts';
import { PadCornerMode, StripWidthMode } from './footing-size-modes.ts';

/** Volný konec pasu pod stěnou: přesah za konec stěny. */
class StripEndMode extends FootingMode {
  readonly hint = 'Táhni konec pro přesah za stěnu, nebo ho napiš a Enter.';
  private readonly was: number;
  private readonly out: Vec2;
  private ext: number;

  constructor(
    s: Session,
    f: FootingSolved,
    private readonly end: 'start' | 'end',
    grip: Vec2,
    start: PointerInfo,
  ) {
    super(s, f, grip, start);
    this.was = f.values.ends[end === 'start' ? 0 : 1] ?? f.type.endExtension;
    this.out = mul(tangentAt(f.axis, end), end === 'start' ? -1 : 1);
    this.ext = this.was;
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const { point, exact } = this.snapped(p);
    const v = this.was + dot(sub(point, this.grip), this.out);
    this.ext = this.typedValue() ?? (exact ? Math.round(v) : roundTo(v, 10));
    this.at = add(this.grip, mul(this.out, this.ext - this.was));
    this.show();
  }

  protected command() {
    if (Math.abs(this.ext - this.was) < 0.5) return null;
    const [a, b] = this.f.values.ends;
    const ends = this.end === 'start' ? [this.ext, b] : [a, this.ext];
    return ['footing.update', { footingIds: [this.id], ends }] as const;
  }

  tracker(): TrackerField[] {
    return [{ label: 'Přesah', value: typedText(this.s.typed.len, this.ext), active: true }];
  }
}

/** Konec samostatného pasu: nový konec jeho čáry, od druhého konce platí úhlové kroky. */
class LineEndMode extends FootingMode {
  readonly hint =
    'Klikni nebo pusť konec pasu na nové místo, nebo napiš délku a Enter. Alt vypne přichytávání.';
  private point: Vec2;

  constructor(
    s: Session,
    f: FootingSolved,
    private readonly end: 'start' | 'end',
    start: PointerInfo,
  ) {
    super(s, f, f.base[end], start);
    this.point = f.base[end];
  }

  private get other(): Vec2 {
    return this.f.base[this.end === 'start' ? 'end' : 'start'];
  }

  protected override rules() {
    return [MIN_SIZE];
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const { point } = this.snapped(p, this.other);
    this.point = trackerPoint(this.other, point, null, { length: this.s.typed.len, angle: '' }).point;
    this.at = this.point;
    this.show();
  }

  protected command() {
    if (dist(this.point, this.f.base[this.end]) < 0.5 || dist(this.point, this.other) < MIN_SIZE) return null;
    return [
      'footing.update',
      { footingIds: [this.id], path: { ...this.f.base, [this.end]: this.point } },
    ] as const;
  }

  tracker(): TrackerField[] {
    const length = dist(this.other, this.point);
    return [
      { label: 'Délka', value: typedText(this.s.typed.len, length), active: true },
      ...deltaFields(this.f.base[this.end], this.point),
    ];
  }
}

/** Úchyt vybraného základu; konec spojený v rohu drží napojení stěn, proto se jen vysvětlí. */
export function footingGripMode(s: Session, id: Id, index: number, p: PointerInfo): Mode | null {
  const f = solvedFooting(s.model, id);
  const grip = footingGripPoints(s.model, id)[index];
  if (!f || !grip) return null;
  if (f.pad) return new PadCornerMode(s, f, grip, p);
  const which = STRIP_GRIPS[index];
  if (which === 'left' || which === 'right') return new StripWidthMode(s, f, index, grip, p);
  if (!which) return null;
  if (f.footing.place.on === 'line') return new LineEndMode(s, f, which, p);
  if (f.ends[which] === 'joined') {
    s.toast('Konec drží napojení stěn, v rohu se pasy spojí samy.');
    return null;
  }
  return new StripEndMode(s, f, which, grip, p);
}
