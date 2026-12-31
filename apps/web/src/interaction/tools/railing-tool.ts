// Nástroj Zábradlí (katalog-schodiste S3; Revit Railing – Sketch Path / Pick New Host, Archicad zábradlí
// asociativní). Metody: Volně – kliky body trasy, Enter / dvojklik dokončí (Backspace ubere bod); Na schodiště
// – klik do schodiště přidá zábradlí na bližší stranu (railing.createOnStair); Po hraně desky – klik na první
// hranu, klik na poslední hranu (proti směru hodinových ručiček; Enter = jen první hrana). Náhled = model po
// stejném příkazu. Přichytávání, Shift = pravé úhly.
import {
  dist,
  slabEdgeAt,
  stairSideAt,
  trackerPoint,
  type Model,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { railingDefaults, railingParams } from '../../session/railing-defaults.ts';
import type { Session } from '../../session/session.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { lengthAngleFields } from './slab-tool-parts.ts';
import { snapLabel } from './wall-chain.ts';

type Cmd = { name: string; params: unknown } | null;

export class RailingTool implements Tool {
  readonly id = 'railing';
  private pts: Vec2[] = [];
  private edge: { slabId: string; index: number } | null = null;
  private end: Vec2 | null = null;
  private snapRes: SnapResult | null = null;
  private last: PointerInfo | null = null;
  private length = 0;
  private angle = 0;

  constructor(private readonly s: Session) {}

  private get method() {
    return railingDefaults(this.s).method;
  }

  hint(): string {
    if (this.method === 'stair')
      return 'Klikni do schodiště u strany, kam patří zábradlí (Revit Pick New Host).';
    if (this.method === 'slab')
      return this.edge
        ? 'Klikni poslední hranu desky (trasa vede proti směru hodinových ručiček); Enter = jen jedna hrana.'
        : 'Klikni první hranu desky (balkon, galerie, okraj otvoru).';
    return this.pts.length
      ? 'Klikni další bod trasy, nebo napiš délku (Tab = úhel) a Enter. Enter bez čísla / dvojklik dokončí, Backspace ubere bod, Esc zruší.'
      : 'Klikni začátek trasy zábradlí (výška a typ v info boxu).';
  }

  move(p: PointerInfo) {
    this.last = p;
    const from = this.pts[this.pts.length - 1] ?? null;
    this.snapRes = this.s.snap(p.world, { from, orthoOnly: p.shift, alt: p.alt });
    this.end = this.method === 'free' ? this.typedPoint(from, this.snapRes.point) : p.world;
  }

  /** Napsaná délka a úhel mají přednost před myší i přichycením (katalog kreslení 2.5). */
  private typedPoint(from: Vec2 | null, mouse: Vec2): Vec2 {
    if (!from) return mouse;
    const before = this.pts[this.pts.length - 2];
    const prevDir = before ? Math.atan2(from.y - before.y, from.x - before.x) : null;
    const { len, ang } = this.s.typed;
    const tr = trackerPoint(from, mouse, prevDir, { length: len, angle: ang });
    this.length = tr.length;
    this.angle = tr.angleDeg;
    if (tr.typed && this.snapRes) this.snapRes = { ...this.snapRes, snap: null, guides: [] };
    return tr.point;
  }

  /** Položí bod volné trasy. */
  private place(e: Vec2) {
    const last = this.pts[this.pts.length - 1];
    if (last && dist(last, e) < 10) {
      if (this.s.typed.len !== '') this.s.toast('Úsek zábradlí musí mít aspoň 10 mm.', 'bad');
      return;
    }
    this.pts.push(e);
    clearTyped(this.s.typed);
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    this.move(p);
    const e = this.end;
    if (!e) return;
    if (this.method === 'stair') return this.finish(this.command());
    if (this.method === 'slab') {
      if (!this.edge) this.edge = slabEdgeAt(this.s.model, this.s.view, e, this.s.viewport.px(6));
      else this.finish(this.command());
      return;
    }
    this.place(e);
  }

  private finish(cmd: Cmd) {
    if (!cmd) return;
    const r = this.s.run(cmd.name, cmd.params);
    if (r.ok) this.reset();
  }

  private reset() {
    this.pts = [];
    this.edge = null;
    clearTyped(this.s.typed);
  }

  /** Příkaz podle metody a polohy kurzoru (náhled i dokončení). */
  private command(withCursor = true): Cmd {
    const base = railingParams(this.s);
    const e = this.end;
    if (this.method === 'stair') {
      const hit = e ? stairSideAt(this.s.model, this.s.view, e) : null;
      return hit ? { name: 'railing.createOnStair', params: { ...base, ...hit } } : null;
    }
    if (this.method === 'slab') {
      if (!this.edge) return null;
      const last =
        (withCursor && e && slabEdgeAt(this.s.model, this.s.view, e, this.s.viewport.px(6))) || null;
      const to = last && last.slabId === this.edge.slabId ? last.index + 1 : this.edge.index + 1;
      const segment = { kind: 'slab-edge', slabId: this.edge.slabId, from: this.edge.index, to };
      return { name: 'railing.create', params: { ...base, segments: [segment] } };
    }
    const pts = withCursor && e ? [...this.pts, e] : this.pts;
    if (pts.length < 2) return null;
    const segment = { kind: 'free', points: pts.map((q) => ({ x: q.x, y: q.y })) };
    return { name: 'railing.create', params: { ...base, storeyId: this.s.storeyId, segments: [segment] } };
  }

  private previewModel(): Model | null {
    const cmd = this.command();
    if (!cmd) return null;
    // Stejné parametry nad stejným modelem editor znovu nepočítá (revize 51-1).
    return this.s.editor.preview(cmd.name, cmd.params);
  }

  up() {}

  dblclick() {
    if (this.method === 'free' && this.pts.length >= 2) this.finish(this.command(false));
  }

  typedFields = () => (this.method === 'free' && this.pts.length ? LENGTH_ANGLE : null);

  key(k: KeyInfo): boolean {
    const typed = this.s.typed;
    if (this.typedFields()) {
      if (k.key === 'Enter' && (typed.len !== '' || typed.ang !== '')) {
        if (this.last) this.move(this.last);
        if (this.end) this.place(this.end);
        if (this.last) this.move(this.last);
        return true;
      }
      if (editTyped(typed, k.key, true)) {
        if (this.last) this.move(this.last);
        return true;
      }
    }
    if (k.key === 'Enter') {
      if (this.method === 'free' && this.pts.length >= 2) this.finish(this.command(false));
      else if (this.method === 'slab' && this.edge) this.finish(this.command(false));
      else return false;
      return true;
    }
    if (k.key === 'Backspace' && this.pts.length) {
      this.pts.pop();
      return true;
    }
    return false;
  }

  drawing = () => this.pts.length > 0 || !!this.edge;

  escape(): boolean {
    if (!this.pts.length && !this.edge) return false;
    this.reset();
    return true;
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const free = this.method === 'free';
    const snap = free && r?.snap && this.end ? { point: this.end, label: snapLabel(r) } : null;
    const chain = free && this.end ? [...this.pts, this.end] : this.pts;
    const previewModel = this.previewModel();
    const lines = chain.slice(1).map((q, i) => [chain[i] as Vec2, q] as [Vec2, Vec2]);
    return {
      snap,
      guides: free ? (r?.guides ?? []) : [],
      lines,
      markers: this.pts,
      previewModel,
      tempDims: newElementTempViews(this.s, previewModel),
    };
  }

  tracker(): readonly TrackerField[] | null {
    const from = this.pts[this.pts.length - 1];
    if (!from || !this.end) return null;
    return lengthAngleFields(from, this.end, this.s.typed, this.length, this.angle);
  }
}
