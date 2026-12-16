// Přesun (M), Kopie (K) a Pole (P) v okně řezu (pravidla-interakce: Přesun a kopie s pomocnou čarou): stejné
// chování jako v půdorysu – základní bod (přichytí se k rohům, hranám a úchytům prvků, i vybraných), pomocná
// čára po 15°, napsaná vzdálenost (Tab úhel) a Enter. Vektor leží v rovině řezu (core sectionMoveVector:
// po čáře řezu a svisle, kolmo k řezu nic). Kopie zůstane zapnutá, Esc končí. Model jen příkazy selection.*.
import {
  parseNumber,
  resolveSectionSnap,
  sectionMoveVector,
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
import { moveSelectionParams } from '../../session/move-selection.ts';
import type { Session } from '../../session/session.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { drawSnapMark, SNAP_PX } from './section-beam.ts';
import type { SectionTracker } from './section-grips.ts';
import { osnapOption } from '../../session/osnap.ts';

const TOOLS = ['move', 'copy', 'array'] as const;
type TransformTool = (typeof TOOLS)[number];
const LABEL: Record<TransformTool, string> = { move: 'Přesun', copy: 'Kopie', array: 'Pole' };

export class SectionTransform {
  private base: Vec2 | null = null;
  private lastPoint: Vec2 | null = null;
  private cur: Vec2 | null = null;
  private snapRes: SectionSnapResult | null = null;
  private screen: Vec2 = { x: 0, y: 0 };
  private last: { p: Vec2; alt: boolean; shift: boolean } | null = null;
  private copies = 0;
  private toolRef: unknown = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  private get tool(): TransformTool | null {
    const id = this.s.tool.id as TransformTool;
    if (!TOOLS.includes(id)) return null;
    // Nový nástroj (znovu M / K / P) začíná od začátku.
    if (this.toolRef !== this.s.tool) this.reset(this.s.tool);
    return id;
  }

  get active(): boolean {
    return this.tool !== null;
  }

  private reset(ref: unknown) {
    this.toolRef = ref;
    this.base = this.lastPoint = this.cur = null;
    this.copies = 0;
  }

  private from(): Vec2 | null {
    return this.tool === 'copy' && this.s.options.copyFrom === 'last' && this.lastPoint
      ? this.lastPoint
      : this.base;
  }

  private point(p: Vec2, alt: boolean, shift: boolean): Vec2 {
    const sec = this.s.model.sections[this.sectionId];
    const edges = sec ? sectionSnapEdges(this.s.model, sec) : [];
    const from = this.from();
    const r = alt
      ? { point: p, label: '', snapped: false }
      : resolveSectionSnap(edges, p, this.v.px(SNAP_PX), {
          from,
          ortho: shift,
          angleStep: 15,
          ...osnapOption(this.s),
        });
    this.snapRes = r;
    const t = this.s.typed;
    if (!from || (t.len === '' && t.ang === '')) return r.point;
    const dir = Math.atan2(r.point.y - from.y, r.point.x - from.x);
    const num = (x: string) => (x !== '' && Number.isFinite(parseNumber(x)) ? parseNumber(x) : null);
    const a = num(t.ang) !== null ? ((num(t.ang) as number) * Math.PI) / 180 : dir;
    const l = num(t.len) ?? Math.hypot(r.point.x - from.x, r.point.y - from.y);
    this.snapRes = { ...r, snapped: false, label: '' };
    return { x: from.x + Math.cos(a) * l, y: from.y + Math.sin(a) * l };
  }

  /** Parametry příkazu pro cíl `to` (null = nulový posun nebo chybí řez). */
  private params(to: Vec2) {
    const sec = this.s.model.sections[this.sectionId];
    if (!sec || !this.base) return null;
    const vector = sectionMoveVector(this.s.model, sec, this.base, to);
    if (Math.hypot(vector.x, vector.y, vector.z) < 0.5) return null;
    const sel = moveSelectionParams(this.s.selection);
    if (this.tool !== 'array') return { ...sel, vector };
    const count = Math.max(2, Math.round(this.s.options.arrayCount)) - 1;
    return { ...sel, vector, count, mode: this.s.options.arrayMode };
  }

  private command(): string {
    return { move: 'selection.move', copy: 'selection.copy', array: 'selection.copyArray' }[
      this.tool ?? 'move'
    ];
  }

  down(p: Vec2, alt: boolean, shift: boolean): boolean {
    if (!this.tool) return false;
    this.cur = this.point(p, alt, shift);
    this.place();
    return true;
  }

  private place() {
    const q = this.cur;
    if (!q) return;
    if (!this.base) {
      this.base = q;
      return clearTyped(this.s.typed);
    }
    const params = this.params(q);
    if (!params || !this.s.run(this.command(), params).ok) return;
    clearTyped(this.s.typed);
    if (this.tool !== 'copy') return this.s.setTool('select');
    this.copies++;
    this.lastPoint = q;
  }

  move(screen: Vec2, p: Vec2, alt: boolean, shift: boolean): boolean {
    if (!this.tool) return false;
    this.screen = screen;
    this.last = { p, alt, shift };
    this.cur = this.point(p, alt, shift);
    return true;
  }

  key(key: string): boolean {
    if (!this.tool) return false;
    if (key === 'Enter' && this.base) return (this.place(), true);
    if (!this.base || !editTyped(this.s.typed, key, true)) return false;
    if (this.last) this.cur = this.point(this.last.p, this.last.alt, this.last.shift);
    return true;
  }

  /** Esc: zruší základní bod; po kopiích ukončí příkaz. false = nic rozpracovaného. */
  escape(): boolean {
    if (!this.tool) return false;
    clearTyped(this.s.typed);
    if (this.copies || !this.base) return (this.s.setTool('select'), true);
    this.base = null;
    return true;
  }

  /** Model po zkušebním příkazu (náhled v řezu), nebo null. */
  previewModel(): Model | null {
    const params = this.tool && this.base && this.cur ? this.params(this.cur) : null;
    return params ? this.s.editor.preview(this.command(), params) : null;
  }

  tracker(): SectionTracker | null {
    const tool = this.tool;
    if (!tool) return null;
    const from = this.from();
    const c = this.cur;
    if (!from || !c) return { label: LABEL[tool], value: 'klikni základní bod', at: this.screen };
    const t = this.s.typed;
    const len = t.len !== '' ? `${t.len}▏` : String(Math.round(Math.hypot(c.x - from.x, c.y - from.y)));
    const deg = (Math.atan2(c.y - from.y, c.x - from.x) * 180) / Math.PI;
    const ang = t.ang !== '' ? `${t.ang}▏` : `${deg.toFixed(1).replace('.', ',')}°`;
    const field = t.field === 'ang' ? 'úhel (Tab)' : 'vzdálenost (Tab = úhel)';
    return { label: LABEL[tool], value: `${len} mm · ${ang} · píšeš ${field}`, at: this.screen };
  }

  overlay(r: RenderContext) {
    if (!this.tool) return;
    const from = this.from();
    if (from && this.cur) drawPrimitive(r, helper(from, this.cur), AUX);
    if (!this.cur) return;
    drawSnapMark(r, this.v, this.cur, this.snapRes);
    const label = this.snapRes?.label ?? '';
    if (label && !this.snapRes?.snapped) {
      const p = this.v.toScreen(this.cur);
      r.ctx.font = '12px system-ui, sans-serif';
      r.ctx.fillStyle = AUX;
      r.ctx.fillText(label, p.x + 10, p.y - 10);
    }
    r.ctx.canvas.dataset['snap'] = label;
  }
}

function helper(a: Vec2, b: Vec2): Primitive {
  return {
    kind: 'line',
    points: [a, b],
    closed: false,
    stroke: { pen: 1, color: AUX, lineType: 'dashed' },
    source: { role: 'pomocná čára' },
  };
}
