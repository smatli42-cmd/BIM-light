// 2D kresba na papíře (výkresy V3): editor razítka a text na výkrese kreslí stejným motorem jako půdorys
// a řez (DraftEngine, jako section-draft.ts). Vlastník = razítko nebo výkres, souřadnice mm papíru; přichytí
// se k hranám kresby vlastníka a k obrysu (razítko, rámeček). Výběr klikem (Shift přidá), tah úchytu posune bod.
import {
  alignPoint,
  alignTargets,
  draftEdges,
  draftGrips,
  draftHits,
  drawPaperDraft,
  paperDrafts,
  resolveSectionSnap,
  sheetLook,
  type DraftItem,
  type Id,
  type Model,
  type SectionSnapEdge,
  type SectionSnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { DRAFT_TOOL_KIND, isDraftTool } from '../../interaction/tools/draft/draft-kinds.ts';
import { DraftEngine, type DraftHost } from '../../interaction/tools/draft/draft-engine.ts';
import type { KeyInfo } from '../../interaction/types.ts';
import { AUX, AUX_LIGHT, drawGrips, SELECT } from '../../render/overlay.ts';
import { flag } from '../../flags.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { drawSnapMark, SNAP_PX } from '../section/snap-mark.ts';

export type PaperOwner = { readonly kind: 'sheet' | 'titleBlock'; readonly id: Id };

/** Obrys pro přichycení (obdélník razítka, rámeček listu) jako hrany. */
export function rectEdges(
  r: { x: number; y: number; w: number; h: number },
  label: string,
): SectionSnapEdge[] {
  const p = [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
  return p.map((a, i) => ({ a, b: p[(i + 1) % 4] as Vec2, label, ownerId: '' }));
}

/** Vodítka zarovnání – stejný vzhled jako vodítka v půdorysu (render/overlay.ts: čárkovaně, AUX_LIGHT). */
function drawGuides(r: RenderContext, v: Viewport, guides: readonly (readonly [Vec2, Vec2])[]) {
  const ctx = r.ctx;
  ctx.save();
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = AUX_LIGHT;
  ctx.lineWidth = 1;
  for (const [a, b] of guides) {
    const p = v.toScreen(a);
    const q = v.toScreen(b);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  ctx.restore();
}

export class PaperDraft {
  private engine: DraftEngine | null = null;
  private snapRes: SectionSnapResult | null = null;
  private grip: { id: Id; index: number; at: Vec2 } | null = null;
  /** Vodítka zarovnání (mm papíru) pro překreslení. */
  private guides: (readonly [Vec2, Vec2])[] = [];

  constructor(
    private readonly s: Session,
    private readonly owner: PaperOwner,
    private readonly v: Viewport,
    /** Obrysy navíc pro přichycení (mm papíru). */
    private readonly outline: () => SectionSnapEdge[],
  ) {}

  private get coreOwner() {
    return this.owner.kind === 'sheet'
      ? { kind: 'sheet' as const, sheetId: this.owner.id }
      : { kind: 'titleBlock' as const, titleBlockId: this.owner.id };
  }

  private snap(raw: Vec2, from: Vec2 | null, shift: boolean, alt: boolean, exclude?: Id): SectionSnapResult {
    this.guides = [];
    if (alt) return { point: raw, label: '', snapped: false };
    const edges = [...draftEdges(this.s.model, this.coreOwner), ...this.outline()];
    const o = { from, ortho: shift, ...(exclude ? { exclude } : {}) };
    const res = resolveSectionSnap(edges, raw, this.v.px(SNAP_PX), o);
    return (this.snapRes = res.snapped || !this.aligning() ? res : this.align(raw, exclude));
  }

  /** Vodítka zarovnání textu (V3b): vkládání textu nebo tah vložného bodu textu. */
  private aligning(): boolean {
    if (!flag('v3b')) return false;
    if (this.grip) return this.s.model.drafts[this.grip.id]?.shape.kind === 'text' && this.grip.index === 0;
    return DRAFT_TOOL_KIND[this.s.tool.id] === 'text';
  }

  private align(raw: Vec2, exclude?: Id): SectionSnapResult {
    const outline = this.outline().map((e) => e.a);
    const r = alignPoint(raw, alignTargets(this.items(), outline, exclude), this.v.px(SNAP_PX));
    this.guides = [...r.guides];
    return { point: r.point, label: r.guides.length ? 'zarovnání' : '', snapped: r.guides.length > 0 };
  }

  /** Vodítka k vykreslení: jen při vkládání nebo tahu textu (po přepnutí nástroje ne). */
  visibleGuides(): readonly (readonly [Vec2, Vec2])[] {
    return this.aligning() ? this.guides : [];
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
        toScreen: (p) => this.v.toScreen(p),
        snap: (raw, from, _dir, shift, alt) => {
          const r = this.snap(raw, from, shift, alt);
          return { point: r.point, label: r.snapped ? r.label : null, guides: [] };
        },
      };
      this.engine = new DraftEngine(host, kind);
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
    if (g && !shift) return ((this.grip = { ...g, at: p }), true);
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
      this.grip.at = this.snap(p, null, shift, alt, this.grip.id).point;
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
    this.guides = [];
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
    drawGuides(r, this.v, this.visibleGuides());
    const mark = this.grip?.at ?? t?.cur;
    if (mark && (t || this.grip)) drawSnapMark(r, this.v, mark, this.snapRes);
  }

  get hint(): string | null {
    return this.tool?.hint() ?? null;
  }
}
