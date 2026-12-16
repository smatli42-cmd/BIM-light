// Trám v okně řezu (S4a; zaměřený krov se kreslí v příčném řezu, hlášení uživatele 2026-11-28): s nástrojem
// Trám klik = začátek, klik = konec osy v rovině řezu ve skutečné výšce (bod řezu = 3D bod, beam.create);
// pokračuje se od konce, Esc přeruší. Přichytávání z jádra (section/snap.ts) se značkou a popisem jako
// v půdorysu: rohy, středy a hrany řezaných prvků (i vrstev střechy), trámy, úrovně podlaží; Alt vypne,
// Shift vodorovně / svisle. Čísla = délka, Tab = úhel, Enter potvrdí. Mezerník přepne kreslenou čáru
// (spodní líc / osa / horní líc), náhled tělesa ukazuje, kde trám leží. Úchopy konců: beam-grips.ts.
// K3: rovina zadání = okno řezu – tažení (beam.inSection, konce se připojí k prvkům), průřez kliknutím
// (vaznice kolmo k řezu) a pásek klikem na sloupek a vaznici (section-beam-methods.ts).
import {
  beamCut,
  effectiveFrame,
  parseNumber,
  resolveSectionSnap,
  sectionSnapEdges,
  type Id,
  type Model,
  type Primitive,
  type SectionSnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import { cycleVAlign, effectiveVAlign, V_ALIGN_SHORT } from '../../session/beam-defaults.ts';
import { beamMethod } from '../../session/beam-place-defaults.ts';
import { inSectionParams, SectionBracePick } from './section-beam-methods.ts';
import type { Session } from '../../session/session.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { SectionBeamGrips } from './beam-grips.ts';
import { drawSnapMark, SNAP_PX } from './snap-mark.ts';

export { drawSnapMark, SNAP_PX };
import type { SectionTracker } from './section-grips.ts';
import { osnapOption } from '../../session/osnap.ts';

export class SectionBeam {
  private first: Vec2 | null = null;
  private cur: Vec2 | null = null;
  private snapRes: SectionSnapResult | null = null;
  private screen: Vec2 = { x: 0, y: 0 };
  private last: { p: Vec2; alt: boolean; shift: boolean } | null = null;
  /** Pásek klikem: sloupek, vaznice (Tab mezi prvky pod kurzorem). */
  readonly braces: SectionBracePick;
  readonly grips: SectionBeamGrips;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {
    this.grips = new SectionBeamGrips(s, sectionId, v);
    this.braces = new SectionBracePick(s, sectionId, () => v.px(SNAP_PX));
  }

  /** Prvek, na který by klik pásku ukázal (předzvýraznění). */
  get highlighted(): readonly Id[] {
    return this.drawing && this.method === 'brace' ? this.braces.highlighted : [];
  }

  private get sec() {
    return this.s.model.sections[this.sectionId];
  }

  /** Karta prvku po Tabu u pásku (kandidát sloupek / vaznice). */
  get tabCard() {
    return this.drawing && this.method === 'brace' ? this.braces.card : null;
  }

  get drawing(): boolean {
    return this.s.tool.id === 'beam';
  }

  get active(): boolean {
    return this.drawing || this.grips.active;
  }

  /** Bod podle přichycení a napsané délky / úhlu od prvního bodu. */
  private point(p: Vec2, alt: boolean, shift: boolean): Vec2 {
    const sec = this.sec;
    const edges = sec ? sectionSnapEdges(this.s.model, sec) : [];
    const r = alt
      ? { point: p, label: '', snapped: false }
      : resolveSectionSnap(edges, p, this.v.px(SNAP_PX), {
          from: this.first,
          ortho: shift,
          ...osnapOption(this.s),
        });
    this.snapRes = r;
    const from = this.first;
    const t = this.s.typed;
    if (!from || (t.len === '' && t.ang === '')) return r.point;
    const dir = Math.atan2(r.point.y - from.y, r.point.x - from.x);
    const ang =
      t.ang !== '' && Number.isFinite(parseNumber(t.ang)) ? (parseNumber(t.ang) * Math.PI) / 180 : dir;
    const len =
      t.len !== '' && Number.isFinite(parseNumber(t.len))
        ? parseNumber(t.len)
        : Math.hypot(r.point.x - from.x, r.point.y - from.y);
    this.snapRes = { ...r, snapped: false, label: '' };
    return { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len };
  }

  private get method() {
    return beamMethod(this.s, 'section');
  }

  private params(a: Vec2, b?: Vec2) {
    return this.sec ? inSectionParams(this.s, this.sectionId, a, b) : null;
  }

  /** Stisk levého tlačítka; true = zpracováno (kreslení nebo úchop konce). */
  down(p: Vec2, screen: Vec2, alt = false, shift = false): boolean {
    if (!this.drawing) return this.grips.down(p, screen, alt, shift);
    this.cur = this.point(p, alt, shift);
    const m = this.method;
    if (m === 'brace') return (this.braces.click(p), true);
    if (m === 'cross') {
      const params = this.params(this.cur);
      if (params) this.s.run('beam.inSection', params);
      return true;
    }
    this.place();
    return true;
  }

  private place() {
    const q = this.cur;
    if (!q) return;
    if (!this.first) {
      this.first = q;
      clearTyped(this.s.typed);
      return;
    }
    if (Math.hypot(q.x - this.first.x, q.y - this.first.y) < 10) return;
    const params = this.params(this.first, q);
    if (params && this.s.run('beam.inSection', params).ok) this.first = q;
    clearTyped(this.s.typed);
  }

  move(screen: Vec2, p: Vec2, alt = false, shift = false): boolean {
    this.screen = screen;
    if (!this.drawing) return this.grips.move(screen, p, alt, shift);
    this.last = { p, alt, shift };
    this.cur = this.point(p, alt, shift);
    if (this.method === 'brace') this.braces.move(p);
    return true;
  }

  up() {
    this.grips.up();
  }

  /** Klávesy při kreslení: čísla, Tab, Enter, mezerník (kreslená čára); true = zpracováno. */
  key(key: string, shift = false): boolean {
    if (!this.drawing) return this.grips.key(key);
    if (key === 'Tab' && this.method === 'brace') return this.braces.tab(shift);
    if (key === ' ') return (cycleVAlign(this.s), true);
    if (key === 'Enter' && this.first) return (this.place(), true);
    if (!this.first || !editTyped(this.s.typed, key, true)) return false;
    if (this.last) this.cur = this.point(this.last.p, this.last.alt, this.last.shift);
    return true;
  }

  /** Esc: zruší tažení nebo rozkreslený trám; false = nic nebylo rozpracované. */
  escape(): boolean {
    if (this.grips.escape()) return true;
    if (this.braces.escape()) return true;
    if (!this.first) return false;
    this.first = null;
    clearTyped(this.s.typed);
    return true;
  }

  tracker(): SectionTracker | null {
    if (!this.drawing) return this.grips.tracker();
    const osa = `čára = ${V_ALIGN_SHORT[effectiveVAlign(this.s)]} (mezerník)`;
    if (this.method === 'brace')
      return {
        label: 'Pásek',
        value: this.braces.post ? 'klikni na vaznici (Tab další)' : 'klikni na sloupek (Tab další)',
        at: this.screen,
      };
    if (this.method === 'cross') return { label: 'Trám průřezem', value: osa, at: this.screen };
    const from = this.first;
    const c = this.cur;
    if (!from || !c) return { label: 'Trám', value: osa, at: this.screen };
    const t = this.s.typed;
    const len = t.len !== '' ? `${t.len}▏` : String(Math.round(Math.hypot(c.x - from.x, c.y - from.y)));
    const deg = (Math.atan2(c.y - from.y, c.x - from.x) * 180) / Math.PI;
    const ang = t.ang !== '' ? `${t.ang}▏` : `${deg.toFixed(1).replace('.', ',')}°`;
    return { label: 'Trám', value: `${len} mm · ${ang} · ${osa}`, at: this.screen };
  }

  /** Náhled tělesa nového trámu v řezu (z modelu po příkazu beam.create). */
  private ghost(): Primitive[] {
    const sec = this.sec;
    const cross = this.method === 'cross';
    const [a, b] = cross ? [this.cur, undefined] : [this.first, this.cur];
    if (!sec || !a || this.method === 'brace') return [];
    if (!cross && (!b || Math.hypot(b.x - a.x, b.y - a.y) < 10)) return [];
    const params = this.params(a, b ?? undefined);
    if (!params) return [];
    const m: Model | null = this.s.editor.preview('beam.inSection', params);
    if (!m) return [];
    const made = Object.values(m.elements).filter(
      (e) => !this.s.model.elements[e.id] && e.category === 'beam',
    );
    const f = effectiveFrame(m.sectionPresets, sec);
    return made
      .flatMap((beam) => (beam.category === 'beam' ? beamCut(m, beam, f, null) : []))
      .flatMap((pc) =>
        pc.shapes.map((sh): Primitive => ({
          kind: 'line',
          points: sh.outer,
          closed: true,
          stroke: { pen: 1, color: AUX, lineType: 'solid' },
          source: { role: 'náhled trámu' },
        })),
      );
  }

  overlay(r: RenderContext) {
    this.grips.overlay(r);
    if (!this.drawing) return;
    for (const p of this.ghost()) drawPrimitive(r, p, AUX);
    if (this.first && this.cur) drawPrimitive(r, line(this.first, this.cur, true), AUX);
    if (this.cur) drawSnapMark(r, this.v, this.cur, this.snapRes);
    // Popis přichycení pro prohlížečové testy (značka se kreslí do plátna).
    r.ctx.canvas.dataset['snap'] = this.snapRes?.snapped ? this.snapRes.label : '';
  }
}

function line(a: Vec2, b: Vec2, dashed: boolean): Primitive {
  return {
    kind: 'line',
    points: [a, b],
    closed: false,
    stroke: { pen: 1, color: AUX, lineType: dashed ? 'dashed' : 'solid' },
    source: { role: 'náhled trámu' },
  };
}
