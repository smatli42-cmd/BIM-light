// Tažení boku pasu a rohu patky (maketa N3, N4; návrh základů 3.5): šířka nebo rozměr příkazem footing.resize –
// změní typ, s Alt jen tento kus. Číslo jde napsat; výsledek je stejný jako z pole typu a z příkazu.
import {
  add,
  dist,
  dot,
  footingDimEdge,
  mul,
  padDir,
  padExtent,
  parseNumber,
  roundTo,
  sub,
  type FootingSolved,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { editTyped } from '../../../session/ui-state.ts';
import type { KeyInfo, PointerInfo, TrackerField } from '../../types.ts';
import { FootingMode, MIN_SIZE, typedText } from './footing-mode.ts';

interface Size {
  readonly width: number;
  readonly length: number;
}

const numberOf = (typed: string): number | null => {
  const v = parseNumber(typed);
  return typed !== '' && Number.isFinite(v) ? v : null;
};

/** Bok pasu: šířka nejširší části; osa zůstane, u osy na líci zůstane líc. */
export class StripWidthMode extends FootingMode {
  readonly hint = 'Táhni bok pro šířku, nebo ji napiš a Enter. Alt = jen tento pas.';
  private readonly was: number;
  private readonly out: Vec2;
  private width: number;
  private own = false;

  constructor(s: Session, f: FootingSolved, index: number, grip: Vec2, start: PointerInfo) {
    super(s, f, grip, start);
    const [a, b] = [0, 1].map((i) => footingDimEdge(s.model, f.footing.id, i)?.start ?? grip) as [Vec2, Vec2];
    this.was = dist(a, b);
    this.out = mul(index === 0 ? sub(a, b) : sub(b, a), 1 / (this.was || 1));
    this.width = this.was;
  }

  protected override rules() {
    return [MIN_SIZE];
  }

  protected update(p: PointerInfo) {
    this.last = p;
    this.own = p.alt;
    const { point, exact } = this.snapped(p);
    const by = dot(sub(point, this.grip), this.out) * (this.f.values.axis === 'center' ? 2 : 1);
    const width = exact ? Math.round(this.was + by) : roundTo(this.was + by, 10);
    this.width = Math.max(MIN_SIZE, this.typedValue() ?? width);
    this.at = add(
      this.grip,
      mul(this.out, (this.width - this.was) / (this.f.values.axis === 'center' ? 2 : 1)),
    );
    this.show();
  }

  protected command() {
    if (Math.abs(this.width - this.was) < 0.5) return null;
    const own = this.own && { own: true };
    return ['footing.resize', { footingId: this.id, width: this.width, ...own }] as const;
  }

  tracker(): TrackerField[] {
    return [{ label: 'Šířka', value: typedText(this.s.typed.len, this.width), active: true }];
  }
}

/** Roh patky: šířka a délka kolem středu; čtvercová zůstane čtvercová, Shift pustí strany zvlášť. */
export class PadCornerMode extends FootingMode {
  readonly hint =
    'Táhni roh pro rozměr, nebo napiš šířku (Tab = délka) a Enter. Shift = strany zvlášť, Alt = jen tato patka.';
  /** Rozměr hlavní části jako v poli typu; podkladní vrstvy pod ní mají stálý přesah `over`. */
  private readonly was: Size;
  private readonly over: Size;
  private size: Size;
  private own = false;

  constructor(s: Session, f: FootingSolved, grip: Vec2, start: PointerInfo) {
    super(s, f, grip, start);
    this.was = mainSize(f);
    const all = f.pad ? padExtent(f.pad) : this.was;
    this.over = { width: all.width - this.was.width, length: all.length - this.was.length };
    this.size = this.was;
  }

  protected override rules() {
    return [MIN_SIZE, MIN_SIZE];
  }

  protected update(p: PointerInfo) {
    this.last = p;
    this.own = p.alt;
    const pad = this.f.pad;
    if (!pad) return;
    const { point, exact } = this.snapped({ ...p, shift: false });
    const d = padDir(pad.angle);
    const v = sub(point, pad.at);
    const side = (dir: Vec2, over: number) => {
      const x = 2 * Math.abs(dot(v, dir)) - over;
      return Math.max(MIN_SIZE, exact ? Math.round(x) : roundTo(x, 10));
    };
    const free = { width: side(d, this.over.width), length: side({ x: -d.y, y: d.x }, this.over.length) };
    const square = this.was.width === this.was.length && !p.shift;
    const one = Math.max(free.width, free.length);
    this.size = this.typed(square ? { width: one, length: one } : free, square);
    this.at = point;
    this.show();
  }

  /** Napsaná čísla; u čtvercové patky platí šířka pro obě strany, dokud se délka nenapíše. */
  private typed(now: Size, square: boolean): Size {
    const t = this.s.typed;
    const [w, l] = [numberOf(t.len), numberOf(t.ang)];
    const width = Math.max(MIN_SIZE, w ?? (square && l !== null ? this.was.width : now.width));
    return { width, length: Math.max(MIN_SIZE, l ?? (square && w !== null ? width : now.length)) };
  }

  override key(k: KeyInfo): boolean {
    if (k.key !== 'Tab') return super.key(k);
    editTyped(this.s.typed, 'Tab', true);
    return true;
  }

  protected command() {
    const { width, length } = this.size;
    if (width === this.was.width && length === this.was.length) return null;
    const own = this.own && { own: true };
    return ['footing.resize', { footingId: this.id, width, length, ...own }] as const;
  }

  tracker(): TrackerField[] {
    const t = this.s.typed;
    return [
      { label: 'Šířka', value: typedText(t.len, this.size.width), active: t.field === 'len' },
      { label: 'Délka', value: typedText(t.ang, this.size.length), active: t.field === 'ang' },
    ];
  }
}

/** Šířka a délka hlavní (nejvyšší) části patky. */
function mainSize(f: FootingSolved): Size {
  const main = f.parts.reduce((a, b) => (b.z1 - b.z0 > a.z1 - a.z0 ? b : a));
  return f.pad?.sizes[main.part.id] ?? { width: 0, length: 0 };
}
