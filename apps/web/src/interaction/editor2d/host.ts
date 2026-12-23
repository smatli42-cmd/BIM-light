// Hostitel plochy okna Editoru 2D (ED2, návrh Editor 2D -2): blok se kreslí stejným hostitelem 2D kresby
// na papíře (PaperDraft – DraftEngine + motor úprav ED1, výběr, úchyty) s vlastníkem blok, kóty bloku stejným
// vstupem jako kóty razítka (BlockDims, rám = blok, místo okrajů bod vložení). Navíc jen nástroj Bod vložení
// (klik s přichycením nebo „x;y“ na příkazovém řádku), posun prostředním tlačítkem a příkazový řádek.
import { blockBounds, drawBlockDim, paperDrafts, type Vec2 } from '@bim-light/core';
import { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { pickableInEditor, shownInEditor } from '../../session/editor2d-layers.ts';
import { BlockDims, type FrameRef } from '../../ui/sheet/block-dims-input.ts';
import { PaperDraft } from '../../ui/sheet/paper-draft.ts';
import { gridStepOf, paperSnap, screenSnap } from '../../ui/sheet/paper-snap.ts';
import type { TrackerField } from '../types.ts';
import { snapLabel } from '../tools/wall-chain.ts';
import { CommandLine } from './command-line.ts';
import { editorKey } from './keys.ts';
import { outlineFit } from './paint-outline.ts';
import { outlineRect, outlineUnderlay } from '../../session/part-outline.ts';
import { osnapOnce } from '../../session/osnap.ts';

type Block = NonNullable<Editor2DInput['block']>;

/** Výřez prázdného bloku. */
const EMPTY = { x0: -50, y0: -50, x1: 50, y1: 50 };

/** Body kót bloku (čáry a vložení čísla) – přiblížit na celé je musí ukázat taky. */
function dimPoints(m: Session['model'], b: Block): Vec2[] {
  return Object.values(b.dims ?? {}).flatMap((d) =>
    drawBlockDim(m, b, d).flatMap((p) => (p.kind === 'line' ? p.points : p.kind === 'text' ? [p.at] : [])),
  );
}

/** Režim okna navíc k nástrojům 2D kresby: bod vložení a kóta. */
export type Editor2DMode = 'draft' | 'base' | 'dim';

/** Výřez okna: celek 8 m kresby i detail 1 mm (příklad 5: 0,02–200 px/mm). */
export class Editor2DViewport extends Viewport {
  static readonly MIN = 0.02;
  static readonly MAX = 200;

  override zoomAt(screen: Vec2, k: number) {
    const w = this.toWorld(screen);
    this.s = Math.max(Editor2DViewport.MIN, Math.min(Editor2DViewport.MAX, this.s * k));
    this.ox = screen.x - w.x * this.s;
    this.oy = screen.y + w.y * this.s;
  }

  override zoomToBox(x0: number, y0: number, x1: number, y1: number, margin = 40) {
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    const k = Math.min((this.width - 2 * margin) / w, (this.height - 2 * margin) / h);
    this.s = Math.max(Editor2DViewport.MIN, Math.min(Editor2DViewport.MAX, k));
    this.ox = this.width / 2 - ((x0 + x1) / 2) * this.s;
    this.oy = this.height / 2 + ((y0 + y1) / 2) * this.s;
  }
}

export class Editor2DInput {
  readonly v = new Editor2DViewport();
  readonly draft: PaperDraft;
  readonly dims: BlockDims;
  readonly line = new CommandLine();
  readonly frame: FrameRef;
  mode: Editor2DMode = 'draft';
  /** Kurzor (obrazovka a mm bloku); null = mimo plátno. */
  cursor: { screen: Vec2; at: Vec2 } | null = null;
  /** Přichycený bod nástroje Bod vložení. */
  baseAt: { point: Vec2; label: string | null } | null = null;
  /** Dvojklik / Enter na kótě: pole pro nové číslo. */
  onDimEdit: (screen: Vec2, dimId: string, value: number) => void = () => undefined;
  /** Po každém překreslení (tracker, příkazový řádek). */
  onPaint: () => void = () => undefined;
  refit = true;
  private pan: Vec2 | null = null;

  constructor(
    readonly s: Session,
    readonly blockId: string,
  ) {
    this.frame = { kind: 'block', id: blockId };
    this.draft = new PaperDraft(s, this.frame, this.v, () => outlineRect(s));
    this.draft.keep = (d) => pickableInEditor(s, d);
    this.draft.hidden = () =>
      paperDrafts(s.model, 'block', blockId)
        .filter((d) => !shownInEditor(s, d))
        .map((d) => d.id);
    this.dims = new BlockDims(s, this.frame, this.v, () => null);
  }

  get block() {
    return this.s.model.blocks?.[this.blockId];
  }

  /** Přiblížení na celou kresbu bloku i s kótami a bodem vložení (Home, `Z` Enter; standard 2.16). */
  fit() {
    const b = this.block;
    if (!b) return;
    const r = blockBounds(this.s.model, b) ?? EMPTY;
    const pts = [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y1 }, b.base, ...dimPoints(this.s.model, b)];
    // Obrys dílu šablony: i s rámem dílu a jeho kótami.
    const under = outlineUnderlay(this.s);
    if (under)
      return this.v.zoomToBox(...outlineFit(under, r === EMPTY ? [] : pts, this.v.width, this.v.height));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const pad = Math.max(x1 - x0, y1 - y0, 10) * 0.08;
    this.v.zoomToBox(x0 - pad, y0 - pad, x1 + pad, y1 + pad);
  }

  tracker(): TrackerField[] | null {
    return this.cursor ? this.draft.tracker() : null;
  }

  /** Nápověda aktivního nástroje (výzva příkazového řádku). */
  hint(): string | null {
    if (this.mode === 'base') return 'Klikni bod vložení nebo napiš x;y a Enter.';
    if (this.mode === 'dim') return 'Kóta: klikni bod (i bod vložení), druhý bod, třetí klik umístí.';
    return this.draft.hint;
  }

  private snapBase(raw: Vec2) {
    const owner = { kind: 'block' as const, blockId: this.blockId };
    const r = paperSnap(
      this.s.model,
      owner,
      null,
      (n) => this.v.px(n),
      raw,
      screenSnap(this.s, {}, gridStepOf(this.s.model, owner)),
    );
    this.baseAt = { point: r.point, label: r.snap ? snapLabel(r) : null };
  }

  /** Bod vložení na místo (příkaz block.setBase); kresba stojí, kóty k bodu se přepočítají. */
  setBase(point: Vec2): boolean {
    const r = this.s.run('block.setBase', { blockId: this.blockId, point });
    if (r.ok) this.mode = 'draft';
    return r.ok;
  }

  down(screen: Vec2, button: number, shift: boolean, alt: boolean, ctrl = false) {
    if (button === 1) return void (this.pan = screen);
    const p = this.v.toWorld(screen);
    if (this.mode === 'base') {
      if (button !== 0) return void (this.mode = 'draft');
      this.snapBase(p);
      return void (this.baseAt && this.setBase(this.baseAt.point));
    }
    if (this.mode === 'dim') return void (button === 0 ? this.dims.down(p) : this.dims.escape());
    if (this.selectDim(p, button, shift)) return;
    this.draft.down(p, button, shift, alt, ctrl);
    // Jednorázový úchop (END, MID…) platil pro tento bod (standard 2.19).
    if (button === 0 && this.s.osnap.once) osnapOnce(this.s, null);
  }

  move(screen: Vec2, shift: boolean, alt: boolean) {
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return;
    }
    const p = this.v.toWorld(screen);
    this.cursor = { screen, at: p };
    if (this.mode === 'base') return this.snapBase(p);
    if (this.mode === 'dim') return this.dims.move(p);
    this.draft.move(p, shift, alt);
  }

  up() {
    this.pan = null;
    this.draft.up();
  }

  /** Výběr: klik na kótu ji vybere (kresba se odznačí); true = kóta. */
  private selectDim(p: Vec2, button: number, shift: boolean): boolean {
    if (button !== 0 || this.s.tool.id !== 'select') return false;
    const d = shift ? null : this.dims.hit(p);
    this.dims.selected = d?.id ?? null;
    if (d && !this.s.selection.empty) {
      this.s.selection.only('draftIds', []);
      this.s.changed();
    }
    return !!d;
  }

  /** Otevře pole čísla vybrané kóty; false = žádná kóta vybraná. */
  editDim(): boolean {
    const id = this.dims.selected;
    const value = id ? this.dims.value(id) : null;
    const at = id ? this.dims.mid(id) : null;
    if (!id || value === null || !at) return false;
    this.dims.picks = [];
    this.onDimEdit(this.v.toScreen(at), id, value);
    return true;
  }

  dbl() {
    const at = this.cursor?.at;
    if (this.mode === 'dim' && at) this.dims.selectAt(at);
    if (!this.editDim()) this.draft.dbl();
  }

  /** Klávesy okna (příkazový řádek, nástroje, Delete, šipky); true = zpracováno. */
  key(e: KeyboardEvent): boolean {
    return editorKey(this, e);
  }
}
