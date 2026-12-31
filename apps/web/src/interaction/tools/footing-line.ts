// Pas kreslený čarou (maketa N1 „Volná čára: od bodu k bodu“, návrh základů 3.1) se stejnými pomůckami jako řetěz
// stěn: přichytávání, úhlové kroky, délka a úhel číslem, úsečka / tečný oblouk / oblouk bodem (M), klik na první
// bod uzavře, Backspace vrátí úsek, Enter, dvojklik nebo Esc řetěz ukončí. Každý úsek je jeden pas.
import {
  dist,
  trackerPoint,
  type HistoryMark,
  type Id,
  type Path,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { lineParams, plannedOutlines } from '../../session/footing-state.ts';
import type { Session } from '../../session/session.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { deltaFields } from '../tracker-fields.ts';
import type { KeyInfo, Overlay, PointerInfo, TrackerField } from '../types.ts';
import { arcInfo } from './arc-helpers.ts';
import { rolledBack, snapLabel } from './wall-chain.ts';
import { endDirection, nextSegment, segmentPath, type Segment } from './wall-segment.ts';

interface Step {
  readonly id: Id;
  readonly pt: Vec2;
  readonly prevDir: number | null;
  readonly before: HistoryMark;
  readonly after: HistoryMark;
}

interface Chain {
  pt: Vec2;
  readonly first: Vec2;
  prevDir: number | null;
  readonly steps: Step[];
}

export class FootingLine {
  private chain: Chain | null = null;
  private seg: Segment = 'line';
  private through: Vec2 | null = null;
  private snapRes: SnapResult | null = null;
  private cur: Vec2 | null = null;
  private path: Path | null = null;
  private length = 0;
  private angle = 0;
  private last: PointerInfo | null = null;

  constructor(
    private readonly s: Session,
    /** Úsek je založený (hláška nástroje). */
    private readonly made: () => void,
  ) {}

  get drawing(): boolean {
    return this.chain !== null;
  }

  hint(): string {
    if (this.seg === 'tangent') return 'Klikni konec tečného oblouku. M = druh úseku, Esc končí.';
    if (this.seg === 'arc')
      return this.through ? 'Klikni konec oblouku.' : 'Klikni bod na oblouku, pak konec. M = druh úseku.';
    return 'Klikni konec pasu, nebo napiš délku (Tab = úhel) a Enter. Klik na první bod uzavře, Esc končí.';
  }

  move(p: PointerInfo) {
    this.last = p;
    const { s, chain: c } = this;
    const line = this.seg === 'line';
    const from = line ? (c?.pt ?? null) : null;
    this.snapRes = s.snap(p.world, { from, prevDir: c?.prevDir ?? null, orthoOnly: p.shift, alt: p.alt });
    let end = this.snapRes.point;
    if (c && line) {
      const t = trackerPoint(c.pt, end, c.prevDir, { length: s.typed.len, angle: s.typed.ang });
      end = !t.typed && this.closes(c, t.point) ? c.first : t.point;
      if (t.typed) this.snapRes = { ...this.snapRes, snap: null, guides: [] };
      [this.length, this.angle] = [t.length, t.angleDeg];
    }
    this.cur = end;
    this.path = c && segmentPath(this.seg, c.pt, end, c.prevDir, this.through);
  }

  /** Bod u začátku řetězu ho uzavře. */
  private closes(c: Chain, q: Vec2): boolean {
    return c.steps.length >= 2 && dist(q, c.first) < this.s.viewport.px(10);
  }

  down(p: PointerInfo) {
    this.move(p);
    const at = this.cur;
    if (!at) return;
    if (!this.chain) {
      this.chain = { pt: at, first: at, prevDir: null, steps: [] };
      this.seg = 'line';
      return clearTyped(this.s.typed);
    }
    if (this.seg === 'arc' && !this.through) return void (this.through = at);
    this.add();
  }

  private add() {
    const { s, chain: c, path } = this;
    if (!c || !path || dist(path.start, path.end) < 1) return;
    const closing = c.steps.length >= 2 && dist(path.end, c.first) < 1;
    const before = s.editor.mark();
    const r = s.run('footing.create', lineParams(s, path));
    if (!r.ok) return;
    c.steps.push({ id: r.created[0] ?? '', pt: c.pt, prevDir: c.prevDir, before, after: s.editor.mark() });
    c.prevDir = endDirection(path);
    c.pt = path.end;
    this.through = null;
    this.path = null;
    clearTyped(s.typed);
    if (c.steps.length === 1) this.made();
    if (closing) this.end();
  }

  end() {
    this.chain = null;
    this.path = null;
    this.through = null;
    this.seg = 'line';
    clearTyped(this.s.typed);
  }

  /** Zpět v řetězu: bod oblouku, pak poslední úsek, nakonec první bod (návrhy 12-30 B4). */
  undo(): boolean {
    if (!this.chain) return false;
    if (this.through) this.through = null;
    else if (this.chain.steps.length) this.back();
    else this.end();
    return true;
  }

  /** Vrátí poslední úsek (Backspace, Ctrl+Z). */
  back(): boolean {
    const step = this.chain?.steps.at(-1);
    if (!this.chain || !step) return false;
    const gone = !this.s.model.footings[step.id];
    if (!rolledBack(this.s, step) && !gone && !this.s.run('footing.delete', { footingIds: [step.id] }).ok)
      return false;
    this.chain.steps.pop();
    this.chain.pt = step.pt;
    this.chain.prevDir = step.prevDir;
    this.through = null;
    clearTyped(this.s.typed);
    if (this.last) this.move(this.last);
    return true;
  }

  typedFields = () => (this.chain && this.seg === 'line' ? LENGTH_ANGLE : null);

  key(k: KeyInfo): boolean {
    const { s, chain: c } = this;
    if (!c) return false;
    const typed = s.typed.len !== '' || s.typed.ang !== '';
    if (k.key.toLowerCase() === 'm' && !k.ctrl) this.setSegment(nextSegment(this.seg, c.prevDir !== null));
    else if (k.key === 'Enter' && (typed || !c.steps.length)) this.add();
    else if (k.key === 'Enter') this.end();
    else if (k.key === 'Backspace' && s.typed[s.typed.field] === '') this.back();
    else if (this.seg === 'line' && editTyped(s.typed, k.key, true)) this.refresh();
    else return false;
    return true;
  }

  private refresh() {
    if (this.last) this.move(this.last);
  }

  escape(): boolean {
    if (this.through) this.through = null;
    else if (this.chain) this.end();
    else return false;
    return true;
  }

  menu() {
    const c = this.chain;
    return c && { at: c.pt, seg: this.seg, tangentOk: c.prevDir !== null, dir: c.prevDir };
  }

  setSegment(seg: Segment) {
    this.seg = seg === 'tangent' && this.chain?.prevDir === null ? 'line' : seg;
    this.through = null;
    this.refresh();
    this.s.changed();
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const snap = r?.snap && this.cur ? { point: this.cur, label: snapLabel(r) } : null;
    const guides = r?.guides ?? [];
    if (!this.chain || !this.path) return { snap, guides };
    const { start, end } = this.path;
    const params = dist(start, end) < 100 ? null : lineParams(this.s, this.path);
    return {
      ...{ snap, guides, dashed: plannedOutlines(this.s, 'footing.create', params) },
      ...{ markers: this.through ? [start, this.through] : [start] },
      ...(this.path.kind === 'line' && { lines: [[start, end]] as const }),
    };
  }

  tracker(): TrackerField[] | null {
    if (!this.chain || !this.path) return null;
    if (this.seg !== 'line') {
      const info = arcInfo(this.path);
      return [
        { label: 'Poloměr', value: info.radius, active: false },
        { label: 'Středový úhel', value: info.sweep, active: false },
      ];
    }
    const t = this.s.typed;
    const ang = `${String(Math.round(this.angle * 10) / 10).replace('.', ',')}°`;
    const length = t.len !== '' ? `${t.len}▏` : String(Math.round(this.length));
    return [
      { label: 'Délka', value: length, active: t.field === 'len' },
      { label: 'Úhel', value: t.ang !== '' ? `${t.ang}▏` : ang, active: t.field === 'ang' },
      ...deltaFields(this.path.start, this.path.end),
    ];
  }
}
