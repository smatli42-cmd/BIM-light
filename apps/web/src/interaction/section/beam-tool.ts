// Nástroj Trám v okně řezu (S4a; zaměřený krov se kreslí v příčném řezu, hlášení uživatele 2026-11-28): klik =
// začátek, klik = konec osy v rovině řezu ve skutečné výšce; pokračuje se od konce, Esc přeruší. Čísla = délka,
// Tab = úhel, Enter potvrdí. Mezerník přepne kreslenou čáru (spodní líc / osa / horní líc), náhled tělesa
// ukazuje, kde trám leží. K3: tažení v rovině řezu (beam.inSection, konce se připojí k prvkům), průřez
// kliknutím (vaznice kolmo k řezu) a pásek klikem na sloupek a vaznici (beam-methods.ts).
import {
  beamCut,
  effectiveFrame,
  trackerPoint,
  type Primitive,
  type SectionSnapResult,
  type Vec2,
} from '@bim-light/core';
import { cycleVAlign, effectiveVAlign, V_ALIGN_SHORT } from '../../session/beam-defaults.ts';
import { beamMethod } from '../../session/beam-place-defaults.ts';
import { SNAP_PX, type Session } from '../../session/session.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { lengthAngleFields } from '../tools/slab-tool-parts.ts';
import type { KeyInfo, PointerInfo, TrackerField } from '../types.ts';
import { inSectionParams, SectionBracePick } from './beam-methods.ts';
import { lineOf, type SectionOverlay, type SectionTool } from './prims.ts';
import { snapMark, type SectionSpace } from './space.ts';

/** Kratší trám se nevloží (mm). */
const MIN_LENGTH = 10;

const dist = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y);

export class SectionBeamTool implements SectionTool {
  readonly id = 'beam';
  private readonly s: Session;
  private first: Vec2 | null = null;
  /** Model při prvním kliku; po hotovém trámu Zpět vrací trám, ne navázaný začátek. */
  private from: object | null = null;
  private cur: Vec2 | null = null;
  private snap: SectionSnapResult | null = null;
  private last: PointerInfo | null = null;
  private length = 0;
  private angle = 0;
  /** Pásek klikem: sloupek, vaznice (Tab mezi prvky pod kurzorem). */
  private readonly braces: SectionBracePick;

  constructor(private readonly sp: SectionSpace) {
    this.s = sp.s;
    this.braces = new SectionBracePick(sp.s, sp.sectionId, () => sp.px(SNAP_PX));
  }

  private get method() {
    return beamMethod(this.s, 'section');
  }

  hint(): string {
    const line = `Mezerník: čára = ${V_ALIGN_SHORT[effectiveVAlign(this.s)]}.`;
    if (this.method === 'brace')
      return this.braces.post
        ? 'Pásek: klikni na vaznici (Tab = další prvek). Esc zruší.'
        : 'Pásek: klikni na sloupek (Tab = další prvek).';
    if (this.method === 'cross') return `Klikni, kde trám kolmo k řezu leží. ${line}`;
    if (this.first) return `Klikni na konec trámu, nebo napiš délku (Tab = úhel) a Enter. ${line}`;
    return `Klikni na začátek trámu (přichytí se k prvkům řezu). ${line}`;
  }

  /** Bod podle přichycení a napsané délky / úhlu od prvního bodu. */
  move(p: PointerInfo) {
    this.last = p;
    const r = this.sp.snap(p.world, { from: this.first, shift: p.shift, alt: p.alt });
    this.snap = r;
    this.cur = r.point;
    if (this.method === 'brace') this.braces.move(p.world);
    if (!this.first) return;
    const { len, ang } = this.s.typed;
    const tr = trackerPoint(this.first, r.point, null, { length: len, angle: ang });
    [this.length, this.angle] = [tr.length, tr.angleDeg];
    if (!tr.typed) return;
    this.cur = tr.point;
    this.snap = null;
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    this.move(p);
    if (this.method === 'brace') this.braces.click(p.world);
    else if (this.method === 'cross') this.create(this.cur);
    else this.place();
  }

  private create(a: Vec2 | null, b?: Vec2): boolean {
    if (!a || !this.sp.sec) return false;
    return this.s.run('beam.inSection', inSectionParams(this.s, this.sp.sectionId, a, b)).ok;
  }

  private place() {
    const q = this.cur;
    if (!q) return;
    if (!this.first) {
      this.first = q;
      this.from = this.s.model;
      return clearTyped(this.s.typed);
    }
    if (dist(this.first, q) < MIN_LENGTH) return;
    if (this.create(this.first, q)) this.first = q;
    clearTyped(this.s.typed);
  }

  up() {}

  typedFields = () => (this.first ? LENGTH_ANGLE : null);

  /** Čísla, Tab, Enter, mezerník (kreslená čára). */
  key(k: KeyInfo): boolean {
    if (k.key === 'Tab' && this.method === 'brace') return this.braces.tab(k.shift);
    if (k.key === ' ') cycleVAlign(this.s);
    else if (k.key === 'Enter' && this.first) this.place();
    else if (!this.first || !editTyped(this.s.typed, k.key, true)) return false;
    if (this.last) this.move(this.last);
    return true;
  }

  drawing = () => !!this.first && this.from === this.s.model;

  escape(): boolean {
    if (this.braces.escape()) return true;
    if (!this.first) return false;
    this.first = null;
    clearTyped(this.s.typed);
    return true;
  }

  hoverTab = () => (this.method === 'brace' ? this.braces.card : null);

  tracker(): TrackerField[] | null {
    if (!this.first || !this.cur || this.method !== 'line') return null;
    return lengthAngleFields(this.first, this.cur, this.s.typed, this.length, this.angle);
  }

  /** Náhled tělesa nového trámu v řezu (z modelu po zkušebním příkazu). */
  private ghost(): Primitive[] {
    const { s, sec, sectionId } = this.sp;
    const cross = this.method === 'cross';
    const [a, b] = cross ? [this.cur, undefined] : [this.first, this.cur];
    if (!sec || !a || this.method === 'brace') return [];
    if (!cross && (!b || dist(a, b) < MIN_LENGTH)) return [];
    const params = inSectionParams(s, sectionId, a, b ?? undefined);
    const m = s.editor.preview('beam.inSection', params);
    if (!m) return [];
    const f = effectiveFrame(m.sectionPresets, sec);
    return Object.values(m.elements)
      .flatMap((e) => (e.category === 'beam' && !s.model.elements[e.id] ? beamCut(m, e, f, null) : []))
      .flatMap((pc) => pc.shapes.map((sh) => lineOf(sh.outer, 'náhled trámu', false, true)));
  }

  overlay(): SectionOverlay {
    if (this.method === 'brace') return { hover: this.braces.highlighted };
    const line = this.first && this.cur ? ([this.first, this.cur] as const) : null;
    return { prims: this.ghost(), ...(line && { lines: [line] }), ...snapMark(this.cur, this.snap) };
  }
}
