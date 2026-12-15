// Plocha malých 2D tvarů (navrh-atyp-nabytek-2 3.2, Rozhodl Code 5; standard-rucni-kresleni část 2): kreslení
// motorem 2D kresby (DraftEngine – úhly, Shift, tracker délka / úhel, Tab, Enter, Backspace, Esc), výběr tvaru
// klikem a Delete, tah vrcholu vybraného tvaru s přichycením, nástroj Kóta (vrchol, vrchol, umístění) a Bod
// vložení. Esc zruší rozkreslené, druhý Esc vrátí Výběr. Model mění jen příkazy dokumentu (ShapeDoc).
import type { SnapResult, Vec2 } from '@bim-light/core';
import { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { DraftEngine, type DraftHost } from '../tools/draft/draft-engine.ts';
import { snapLabel } from '../tools/wall-chain.ts';
import type { KeyInfo, TrackerField } from '../types.ts';
import { dimPlacement, pickDim, pickShape } from './pick.ts';
import { shapeSnap, vertexNear, type ShapeSnapRequest } from './snap.ts';
import type { ShapeDoc, ShapeTool, ShapeVertex } from './types.ts';

/** Plocha s kladnou osou y nahoru; zoom 0,2–60 px/mm (malé tvary). */
export class ShapeViewport extends Viewport {
  override zoomAt(screen: Vec2, k: number) {
    const w = this.toWorld(screen);
    this.s = Math.max(0.05, Math.min(60, this.s * k));
    this.ox = screen.x - w.x * this.s;
    this.oy = screen.y + w.y * this.s;
  }
  override zoomToBox(x0: number, y0: number, x1: number, y1: number, margin = 40) {
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    const k = Math.min((this.width - 2 * margin) / w, (this.height - 2 * margin) / h);
    this.s = Math.max(0.05, Math.min(60, k));
    this.ox = this.width / 2 - ((x0 + x1) / 2) * this.s;
    this.oy = this.height / 2 + ((y0 + y1) / 2) * this.s;
  }
}

export class ShapeSurface {
  readonly v = new ShapeViewport();
  tool: ShapeTool = 'select';
  selected = -1;
  selectedDim: string | null = null;
  engine: DraftEngine | null = null;
  snapRes: SnapResult | null = null;
  grip: { v: ShapeVertex; at: Vec2 } | null = null;
  dimPicks: (ShapeVertex & { at: Vec2 })[] = [];
  cursor: { screen: Vec2; at: Vec2 } | null = null;
  private pan: Vec2 | null = null;
  private cycle = 0;
  /** Klik na číslo kóty: pole pro nové číslo (obrazovka). */
  onDimEdit: (screen: Vec2, dimId: string, value: number) => void = () => undefined;
  onPaint: () => void = () => undefined;

  constructor(
    readonly s: Session,
    readonly doc: () => ShapeDoc,
  ) {}

  setTool(t: ShapeTool) {
    this.tool = t;
    this.dimPicks = [];
    this.grip = null;
    this.engine = t === 'select' || t === 'dim' || t === 'origin' ? null : new DraftEngine(this.host(), t);
    this.s.changed();
  }

  private host(): DraftHost {
    return {
      s: this.s,
      owner: () => ({ storeyId: '' }),
      px: (n) => this.v.px(n),
      toScreen: (p) => this.v.toScreen(p),
      commit: (shape) => this.doc().commit(shape),
      snap: (raw, from, prevDir, shift, alt, guidePoints) => {
        const r = this.snap(raw, { from, prevDir, shift, alt, guidePoints });
        return { point: r.point, label: r.snap ? snapLabel(r) : null, guides: r.guides };
      },
    };
  }

  snap(raw: Vec2, q: ShapeSnapRequest): SnapResult {
    return (this.snapRes = shapeSnap(this.doc(), (n) => this.v.px(n), raw, { ...q, cycle: this.cycle }));
  }

  down(screen: Vec2, button: number, shift: boolean, alt: boolean) {
    if (button === 1) return void (this.pan = screen);
    const p = this.v.toWorld(screen);
    if (this.engine) return this.engine.down(p, button, shift, alt);
    if (button !== 0) return;
    if (this.tool === 'origin') return this.doc().setOrigin?.(this.snap(p, { alt }).point);
    if (this.tool === 'dim') return this.dimClick(p, alt);
    this.selectAt(screen, p);
  }

  private selectAt(screen: Vec2, p: Vec2) {
    const tol = this.v.px(6);
    const d = pickDim(this.doc(), p, tol);
    if (d) {
      this.selectedDim = d.id;
      this.selected = -1;
      return this.onDimEdit(screen, d.id, d.value);
    }
    this.selectedDim = null;
    const g = this.selected >= 0 && this.doc().setVertex ? vertexNear(this.doc(), p, this.v.px(7)) : null;
    if (g && g.item === this.selected) return void (this.grip = { v: g, at: g.at });
    this.selected = pickShape(this.doc(), p, tol);
  }

  private dimClick(p: Vec2, alt: boolean) {
    if (this.dimPicks.length < 2) {
      const v = vertexNear(this.doc(), this.snap(p, { alt }).point, this.v.px(10));
      if (v) this.dimPicks.push(v);
      return;
    }
    const [a, b] = this.dimPicks;
    this.dimPicks = [];
    if (!a || !b) return;
    const { dir, offset } = dimPlacement(a.at, b.at, p);
    this.doc().addDim?.(a, b, dir, offset);
  }

  move(screen: Vec2, shift: boolean, alt: boolean) {
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return;
    }
    const p = this.v.toWorld(screen);
    this.cursor = { screen, at: p };
    if (this.engine) return this.engine.move(p, shift, alt);
    if (this.grip) return void (this.grip.at = this.snap(p, { shift, alt, from: this.gripFrom() }).point);
    if (this.tool === 'dim' || this.tool === 'origin') this.snap(p, { alt });
    else this.snapRes = null;
  }

  /** Úchop drží směr od předchozího bodu tvaru (Shift 0 / 90°). */
  private gripFrom(): Vec2 | null {
    const g = this.grip;
    const pts = g ? this.doc().items()[g.v.item]?.path.points : null;
    return g && pts && pts.length > 1 ? (pts[(g.v.index - 1 + pts.length) % pts.length] ?? null) : null;
  }

  up() {
    this.pan = null;
    const g = this.grip;
    this.grip = null;
    if (g) this.doc().setVertex?.(g.v, g.at);
  }

  dbl() {
    this.engine?.finish();
  }

  leave() {
    this.cursor = null;
  }

  key(k: KeyInfo): boolean {
    if (k.key.toLowerCase() === 'c' && !k.ctrl && this.snapRes?.snap) return (this.cycle++, true);
    if (this.engine?.key(k)) return true;
    if (k.key === 'Escape') return this.escape();
    if (k.key === 'Delete') return this.deleteSelected();
    return false;
  }

  /** Esc: zruší rozkreslené; druhý Esc vrátí Výběr (standard 2.12). */
  escape(): boolean {
    if (this.engine?.escape() || this.dimPicks.length) return ((this.dimPicks = []), true);
    if (this.tool !== 'select') return (this.setTool('select'), true);
    if (this.selected >= 0 || this.selectedDim)
      return ((this.selected = -1), (this.selectedDim = null), true);
    return false;
  }

  private deleteSelected(): boolean {
    const doc = this.doc();
    if (this.selectedDim && doc.deleteDim) {
      const d = doc.dims?.().find((x) => x.id === this.selectedDim);
      if (d && !d.overall) doc.deleteDim(d.id);
      this.selectedDim = null;
      return true;
    }
    if (this.selected < 0) return false;
    doc.remove(this.selected);
    this.selected = -1;
    return true;
  }

  tracker(): TrackerField[] | null {
    return this.cursor ? (this.engine?.tracker() ?? null) : null;
  }

  hint(): string {
    if (this.engine) return this.engine.hint();
    if (this.tool === 'dim')
      return ['Kóta: klikni na první bod tvaru', 'Klikni na druhý bod', 'Klikni, kam kótu umístit'][
        Math.min(2, this.dimPicks.length)
      ] as string;
    if (this.tool === 'origin') return 'Bod vložení: klikni na bod (osa, po které se profil táhne).';
    return 'Klik vybere tvar nebo kótu (číslo kóty přepíše rozměr), tah bodu vybraného tvaru ho posune, Delete smaže.';
  }
}
