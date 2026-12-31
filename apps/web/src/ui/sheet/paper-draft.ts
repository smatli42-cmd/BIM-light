// 2D kresba na papíře (výkresy V3): editor razítka a text na výkrese kreslí stejným motorem jako půdorys
// a řez (DraftEngine) a stejnou službou přichycení jako půdorys (paper-snap.ts → resolveSnap, základ 20).
// Vlastník = razítko nebo výkres, souřadnice mm papíru. Výběr klikem (Shift přidá), tah úchytu posune bod –
// čára při tom drží směr od druhého konce. Značka přichycení a pomocné čáry jsou stejné jako v půdorysu.
// Stejný hostitel kreslí i blok v okně Editoru 2D (ED2, vlastník blok, mm bloku) – žádná druhá implementace.
import {
  draftGrips,
  dimHeightOf,
  draftHits,
  drawnDraft,
  paperDrafts,
  type DraftItem,
  type DraftOwner,
  type Id,
  type Model,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { DRAFT_TOOL_KIND, isDraftTool } from '../../interaction/tools/draft/draft-kinds.ts';
import { DraftEngine } from '../../interaction/tools/draft/draft-engine.ts';
import { paperDraftHost, paperEditHost } from './paper-draft-hosts.ts';
import type { KeyInfo } from '../../interaction/types.ts';
import { boxOpOf } from '../../interaction/tools/select/box-op.ts';
import type { RenderContext } from '../../render/primitives.ts';
import { undoFloor } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { touchStroke, type Stroke } from '../../session/stroke.ts';
import { drawPaperDraftOverlay } from './paper-draft-overlay.ts';
import {
  gripFrom,
  pressMoved,
  pressUp,
  type WholeMove,
  startBody,
  startBox,
  type PaperPress,
} from './paper-press.ts';
import { SurfaceEdit } from '../../interaction/tools/draft-edit/surface.ts';
import { registerDimSurface } from '../../interaction/tools/draft-edit/dim-surfaces.ts';
import {
  draftDimEdit,
  openDimValueEdit,
  type DraftDimEdit,
} from '../../interaction/tools/draft-edit/dim-edit.ts';
import { paperSnap, screenSnap, gridStepOf, type PaperRect, type PaperSnapRequest } from './paper-snap.ts';

export type PaperOwner = { readonly kind: 'sheet' | 'titleBlock' | 'block'; readonly id: Id };

export class PaperDraft {
  private engine: DraftEngine | null = null;
  snapRes: SnapResult | null = null;
  grip: { id: Id; index: number; at: Vec2; from: Vec2 | null } | null = null;
  /** Tah za tělo výběru nebo rámeček výběru (paper-press.ts). */
  press: PaperPress | null = null;
  /** Úpravy 2D kresby (ED1): stejný motor jako půdorys a řez. */
  readonly edit: SurfaceEdit;

  constructor(
    readonly s: Session,
    private readonly owner: PaperOwner,
    readonly v: Viewport,
    /** Obrys pro přichycení (razítko, rámeček listu; mm papíru). */
    private readonly outline: () => PaperRect | null,
    /** Smí stisk do prázdna táhnout rámeček výběru? (Na výkrese ne nad kresbou pohledu.) */
    private readonly boxAt: (p: Vec2) => boolean = () => true,
    /** Tah celku za zamčenou položku (editor razítka: obrys = celé razítko). */
    private readonly whole: WholeMove | null = null,
  ) {
    this.edit = new SurfaceEdit(s, () => paperEditHost(this));
    // Tlačítko a pole kóty 2D kreslí společná komponenta u této plochy (standard 2.21).
    registerDimSurface(`${owner.kind}:${owner.id}`, (p) => v.toScreen(p));
  }

  /** Vybraná kresba tohoto vlastníka. */
  mine(): Id[] {
    const own = new Set(this.items().map((d) => d.id));
    return this.s.selection.drafts.filter((id) => own.has(id));
  }

  get coreOwner(): DraftOwner {
    const id = this.owner.id;
    if (this.owner.kind === 'sheet') return { kind: 'sheet', sheetId: id };
    if (this.owner.kind === 'block') return { kind: 'block', blockId: id };
    return { kind: 'titleBlock', titleBlockId: id };
  }

  snap(raw: Vec2, q0: PaperSnapRequest, outline = this.outline()): SnapResult {
    const px = (n: number) => this.v.px(n);
    const gone = this.hidden();
    const given = typeof q0.exclude === 'string' ? [q0.exclude] : (q0.exclude ?? []);
    const q = gone.length ? { ...q0, exclude: [...given, ...gone] } : q0;
    const r = paperSnap(
      this.s.model,
      this.coreOwner,
      outline,
      px,
      raw,
      screenSnap(this.s, q, gridStepOf(this.s.model, this.coreOwner)),
    );
    return (this.snapRes = this.s.screen.guides ? r : { ...r, guides: [] });
  }

  /** Pomocné čáry posledního přichycení (jen při kreslení nebo tahu úchytu). */
  visibleGuides(): readonly (readonly [Vec2, Vec2])[] {
    const body = this.press?.kind === 'body' && this.press.moved;
    return (this.grip || this.tool || body) && this.snapRes ? this.snapRes.guides : [];
  }

  /** Táhne se právě okno výběru? */
  get boxing(): boolean {
    return this.press?.kind === 'box';
  }

  /** Motor kreslení aktivního nástroje 2D kresby (nový při změně nástroje). */
  get tool(): DraftEngine | null {
    const kind = DRAFT_TOOL_KIND[this.s.tool.id];
    if (!kind || !isDraftTool(this.s.tool.id)) return (this.engine = null);
    if (this.engine?.kind !== kind) {
      const host = paperDraftHost(this, kind);
      this.engine = new DraftEngine(host, kind);
      this.snapRes = null;
    }
    return this.engine;
  }

  /** Rozkreslený tvar plochy (Zpět z něj ubírá body – session/stroke.ts). */
  get stroke(): Stroke | null {
    return this.tool ?? this.edit.tool;
  }

  /** Které položky jde vybrat a upravit (okno Editoru 2D: hladina skrytá / zamčená, ED2b). */
  keep: (d: DraftItem) => boolean = () => true;
  /** Skryté položky (Editor 2D: skrytá hladina) – kurzor se na ně nepřichytí. */
  hidden: () => Id[] = () => [];

  /** Položky vlastníka (jen ty, které jde vybrat). */
  items(m: Model = this.s.model): DraftItem[] {
    return paperDrafts(m, this.owner.kind, this.owner.id).filter((d) => this.keep(d));
  }

  /** Položka pod bodem (mm papíru). */
  hit(p: Vec2): Id | null {
    const { model } = this.s;
    const items = this.items().map((d) => drawnDraft(model, d));
    return draftHits(items, p, this.v.px(5), 1, dimHeightOf(model))[0]?.id ?? null;
  }

  /**
   * Stisk: kreslení, úchyt vybrané položky, výběr a tah za tělo, rámeček výběru do prázdna; Shift / Ctrl
   * klik přidá / ubere jednu položku. True = zpracováno.
   */
  down(p: Vec2, button: number, shift: boolean, alt: boolean, ctrl = false): boolean {
    touchStroke(this.s, this, () => this.stroke, undoFloor(this.s));
    const t = this.tool;
    if (t) return (t.down(p, button, shift, alt), this.s.changed(), true);
    if (this.edit.down(p, button, shift, alt)) return true;
    if (button !== 0 || this.s.tool.id !== 'select') return false;
    const g = this.gripAt(p);
    if (g && !shift && !ctrl) return ((this.grip = { ...g, at: p, from: gripFrom(this.s.model, g) }), true);
    const id = this.hit(p);
    if (!id) return this.downEmpty(p, shift, ctrl);
    if (shift || ctrl) return (this.s.selection.toggle('draftIds', id), this.s.changed(), true);
    if (!this.s.selection.drafts.includes(id)) this.s.selection.only('draftIds', [id]);
    const mine = new Set(this.items().map((d) => d.id));
    const ids = this.s.selection.drafts.filter((x) => mine.has(x));
    const d = this.s.model.drafts[id];
    const free = ids.every((x) => !this.s.model.drafts[x]?.locked);
    const whole = !free && !!this.whole?.is(ids);
    if (d && (free || whole)) this.press = startBody(d, p, this.v.toScreen(p), ids, whole);
    this.s.changed();
    return true;
  }

  private downEmpty(p: Vec2, shift: boolean, ctrl: boolean): boolean {
    if (this.boxAt(p)) return ((this.press = startBox(this.v.toScreen(p), boxOpOf(shift, ctrl))), true);
    if (!shift && !ctrl && this.s.selection.drafts.length) this.s.selection.only('draftIds', []);
    return false;
  }

  /** Tah za tělo: vložný bod přichycený službou (od výchozí polohy drží směr, Shift 0 / 90°). */
  private moveBody(p: Vec2, shift: boolean, alt: boolean) {
    const pr = this.press;
    if (pr?.kind !== 'body' || !pressMoved(pr, this.v.toScreen(p))) return;
    const raw = { x: p.x + pr.offset.x, y: p.y + pr.offset.y };
    // Celek se nepřichytává sám k sobě: jen k rámečku listu (WholeMove.frame).
    const exclude = pr.whole ? this.items().map((d) => d.id) : pr.ids;
    const q = { from: pr.ref, shift, alt, exclude, ...(pr.textHeight && { textHeight: pr.textHeight }) };
    const at = (pr.whole ? this.snap(raw, q, this.whole?.frame() ?? null) : this.snap(raw, q)).point;
    pr.vector = { x: at.x - pr.ref.x, y: at.y - pr.ref.y };
  }

  private gripAt(p: Vec2) {
    for (const id of this.s.selection.drafts) {
      const d = this.s.model.drafts[id];
      const index =
        d && !d.locked
          ? draftGrips(d).findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) <= this.v.px(7))
          : -1;
      if (d && index >= 0) return { id, index };
    }
    return null;
  }

  move(p: Vec2, shift: boolean, alt: boolean): boolean {
    const pr = this.press;
    if (pr?.kind === 'box') return (pressMoved(pr, this.v.toScreen(p)), true);
    if (pr) return (this.moveBody(p, shift, alt), true);
    if (this.grip) {
      const d = this.s.model.drafts[this.grip.id];
      const textHeight = d?.shape.kind === 'text' ? d.shape.height : undefined;
      const q = {
        from: this.grip.from,
        shift,
        alt,
        exclude: this.grip.id,
        ...(textHeight && { textHeight }),
      };
      this.grip.at = this.snap(p, q).point;
      return true;
    }
    const t = this.tool;
    if (!t) return this.edit.move(p, shift, alt);
    t.move(p, shift, alt);
    return true;
  }

  up() {
    if (this.edit.up()) return;
    const g = this.grip;
    const pr = this.press;
    this.grip = null;
    this.press = null;
    this.snapRes = null;
    const keep = (id: Id) => {
      const d = this.s.model.drafts[id];
      return !!d && this.keep(d);
    };
    if (pr) return pressUp(this.s, pr, (q) => this.v.toWorld(q), this.owner, this.whole, keep);
    if (g) this.s.run('draft.setVertex', { draftId: g.id, index: g.index, point: g.at });
  }

  key(k: KeyInfo): boolean {
    const t = this.tool;
    // Esc během tahu tah zruší, puštění myši už nic nezapíše.
    if (k.key === 'Escape' && (this.press || this.grip)) {
      this.press = this.grip = this.snapRes = null;
      return true;
    }
    // Uprostřed nástroje Backspace ubírá body; výběr maže až nástroj Výběr (stejně jako v půdorysu a řezu).
    const own = k.key === 'Backspace' && this.s.tool.id !== 'select';
    if (!t) return this.edit.key(k) || own;
    if (k.key === 'Escape') return t.escape();
    const done = t.key(k) || own;
    if (done) this.s.changed();
    return done;
  }

  /** Pole čísla kóty po dvojkliku (standard 2.21); okno Editoru 2D a razítko mají vlastní pole. */
  onDimEdit = (e: DraftDimEdit): void =>
    openDimValueEdit(this.s, e, (p) => this.v.toScreen(p), `${this.owner.kind}:${this.owner.id}`);

  /** Dvojklik: dokončí kreslení, ve Výběru na kótě 2D otevře pole s jejím číslem (standard 2.21). */
  dbl(): boolean {
    if (this.tool) return (this.tool.finish(), true);
    const e = draftDimEdit(this.s, this.edit.underPointer());
    return !!e && (this.onDimEdit(e), true);
  }

  /** Náhled kreslení, značka přichycení, zvýraznění a úchyty vybrané kresby (paper-draft-overlay.ts). */
  overlay(r: RenderContext, text: (d: DraftItem) => string | undefined) {
    drawPaperDraftOverlay(this, r, text);
  }

  get hint(): string | null {
    return this.tool?.hint() ?? this.edit.hint;
  }

  /** Tracker kreslení nebo úpravy kresby. */
  tracker() {
    return this.tool?.tracker() ?? this.edit.tracker();
  }
}
