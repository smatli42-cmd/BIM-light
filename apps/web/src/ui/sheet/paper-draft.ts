// 2D kresba na papíře (výkresy V3): editor razítka a text na výkrese kreslí stejným motorem jako půdorys
// a řez (DraftEngine) a stejnou službou přichycení jako půdorys (paper-snap.ts → resolveSnap, základ 20).
// Vlastník = razítko nebo výkres, souřadnice mm papíru. Výběr klikem (Shift přidá), tah úchytu posune bod –
// čára při tom drží směr od druhého konce. Značka přichycení a pomocné čáry jsou stejné jako v půdorysu.
import {
  draftGrips,
  draftHits,
  drawPaperDraft,
  paperDrafts,
  sheetLook,
  type DraftItem,
  type Id,
  type Model,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { DRAFT_TOOL_KIND, isDraftTool } from '../../interaction/tools/draft/draft-kinds.ts';
import { DraftEngine, type DraftHost } from '../../interaction/tools/draft/draft-engine.ts';
import { snapLabel } from '../../interaction/tools/wall-chain.ts';
import type { KeyInfo } from '../../interaction/types.ts';
import { AUX, drawGrips, drawGuideLines, drawSnapMarker, SELECT } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { NEW_TEXT_HEIGHT, paperSnap, type PaperRect, type PaperSnapRequest } from './paper-snap.ts';

export type PaperOwner = { readonly kind: 'sheet' | 'titleBlock'; readonly id: Id };

export class PaperDraft {
  private engine: DraftEngine | null = null;
  private snapRes: SnapResult | null = null;
  private grip: { id: Id; index: number; at: Vec2; from: Vec2 | null } | null = null;

  constructor(
    private readonly s: Session,
    private readonly owner: PaperOwner,
    private readonly v: Viewport,
    /** Obrys pro přichycení (razítko, rámeček listu; mm papíru). */
    private readonly outline: () => PaperRect | null,
  ) {}

  private get coreOwner() {
    return this.owner.kind === 'sheet'
      ? { kind: 'sheet' as const, sheetId: this.owner.id }
      : { kind: 'titleBlock' as const, titleBlockId: this.owner.id };
  }

  private snap(raw: Vec2, q: PaperSnapRequest): SnapResult {
    const px = (n: number) => this.v.px(n);
    return (this.snapRes = paperSnap(this.s.model, this.coreOwner, this.outline(), px, raw, q));
  }

  /** Pomocné čáry posledního přichycení (jen při kreslení nebo tahu úchytu). */
  visibleGuides(): readonly (readonly [Vec2, Vec2])[] {
    return (this.grip || this.tool) && this.snapRes ? this.snapRes.guides : [];
  }

  /** Motor kreslení aktivního nástroje 2D kresby (nový při změně nástroje). */
  get tool(): DraftEngine | null {
    const kind = DRAFT_TOOL_KIND[this.s.tool.id];
    if (!kind || !isDraftTool(this.s.tool.id)) return (this.engine = null);
    if (this.engine?.kind !== kind) {
      const host: DraftHost = {
        s: this.s,
        owner: () =>
          this.owner.kind === 'sheet' ? { sheetId: this.owner.id } : { titleBlockId: this.owner.id },
        px: (n) => this.v.px(n),
        fine: true,
        toScreen: (p) => this.v.toScreen(p),
        snap: (raw, from, prevDir, shift, alt, guidePoints) => {
          const textHeight = kind === 'text' ? NEW_TEXT_HEIGHT : undefined;
          const r = this.snap(raw, {
            from,
            prevDir,
            shift,
            alt,
            guidePoints,
            ...(textHeight && { textHeight }),
          });
          return { point: r.point, label: r.snap ? snapLabel(r) : null, guides: r.guides };
        },
      };
      this.engine = new DraftEngine(host, kind);
      this.snapRes = null;
    }
    return this.engine;
  }

  /** Položky vlastníka. */
  items(m: Model = this.s.model): DraftItem[] {
    return paperDrafts(m, this.owner.kind, this.owner.id);
  }

  /** Položka pod bodem (mm papíru). */
  hit(p: Vec2): Id | null {
    return draftHits(this.items(), p, this.v.px(5), 1)[0]?.id ?? null;
  }

  /** Stisk: kreslení, úchyt vybrané položky, výběr; true = zpracováno. */
  down(p: Vec2, button: number, shift: boolean, alt: boolean): boolean {
    const t = this.tool;
    if (t) return (t.down(p, button, shift, alt), this.s.changed(), true);
    if (button !== 0 || this.s.tool.id !== 'select') return false;
    const g = this.gripAt(p);
    if (g && !shift) return ((this.grip = { ...g, at: p, from: gripFrom(this.s.model, g) }), true);
    const id = this.hit(p);
    if (!id) {
      if (!shift && this.s.selection.drafts.length) this.s.selection.only('draftIds', []);
      return false;
    }
    if (shift) this.s.selection.toggle('draftIds', id);
    else if (!this.s.selection.drafts.includes(id)) this.s.selection.only('draftIds', [id]);
    this.s.changed();
    return true;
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
    if (!t) return false;
    t.move(p, shift, alt);
    return true;
  }

  up() {
    const g = this.grip;
    this.grip = null;
    this.snapRes = null;
    if (g) this.s.run('draft.setVertex', { draftId: g.id, index: g.index, point: g.at });
  }

  key(k: KeyInfo): boolean {
    const t = this.tool;
    if (!t) return false;
    if (k.key === 'Escape') return t.escape();
    const done = t.key(k);
    if (done) this.s.changed();
    return done;
  }

  dbl(): boolean {
    return !!this.tool && (this.tool.finish(), true);
  }

  /** Náhled kreslení, značka přichycení, zvýraznění a úchyty vybrané kresby. */
  overlay(r: RenderContext, text: (d: DraftItem) => string | undefined) {
    const m = this.s.model;
    const look = sheetLook(m.display);
    const mine = new Set(this.items().map((d) => d.id));
    const sel = this.s.selection.drafts.flatMap((id) => (mine.has(id) && m.drafts[id] ? [m.drafts[id]] : []));
    const at = (d: DraftItem) => {
      const g = this.grip;
      return g && g.id === d.id
        ? this.s.editor.preview('draft.setVertex', { draftId: d.id, index: g.index, point: g.at })
        : null;
    };
    for (const d of sel) {
      const shown = at(d)?.drafts[d.id] ?? d;
      for (const p of drawPaperDraft(m, shown, look, { x: 0, y: 0 }, text(shown)))
        drawPrimitive(r, p, SELECT);
    }
    if (this.s.tool.id === 'select')
      drawGrips(
        r.ctx,
        sel.flatMap((d) => draftGrips(d).map((q) => ({ end: 'vertex', at: this.v.toScreen(q) }))),
      );
    const t = this.tool;
    const shape = t?.previewShape();
    if (t && shape) {
      const item: DraftItem = {
        id: 'náhled',
        owner: this.coreOwner,
        shape,
        pen: t.d.pen,
        lineType: t.d.lineType,
        color: null,
        annotationLayerId: '',
        locked: false,
      };
      for (const p of drawPaperDraft(m, item, look, { x: 0, y: 0 })) drawPrimitive(r, p, AUX);
    }
    drawGuideLines(r.ctx, (p) => this.v.toScreen(p), this.visibleGuides());
    const mark = this.grip?.at ?? t?.cur;
    const sn = this.snapRes;
    if (mark && (t || this.grip) && sn?.snap) drawSnapMarker(r.ctx, this.v.toScreen(mark), snapLabel(sn));
  }

  get hint(): string | null {
    return this.tool?.hint() ?? null;
  }
}

/** Tah úchytu čáry drží směr od sousedního bodu (konec čáry od druhého konce); text a body tvaru volně. */
function gripFrom(m: Model, g: { id: Id; index: number }): Vec2 | null {
  const d = m.drafts[g.id];
  if (!d || (d.shape.kind !== 'line' && d.shape.kind !== 'polyline')) return null;
  const pts = draftGrips(d);
  return pts[g.index - 1] ?? pts[g.index + 1] ?? null;
}
