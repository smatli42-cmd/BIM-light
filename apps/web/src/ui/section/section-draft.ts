// 2D kresba v okně řezu (Rozhodl Code 1: kresba patří řezu, Revit Detail Lines): s nástrojem Čára, Řetězová
// čára, Oblouk, Kružnice, Obdélník nebo Šrafa se kreslí stejně jako v půdorysu (DraftEngine), přichytává se
// k hranám řezaných prvků, úrovním a ke kresbě řezu. Výběrem klik na čáru vybere (Shift přidá), tažení
// úchytu vybrané položky posune bod (draft.setVertex). Souřadnice = výkres řezu (u, z).
import { drawMarked } from '../../render/highlight.ts';
import {
  boardLabelAt,
  draftGraphics,
  draftGrips,
  drawDraft,
  draftsAt,
  resolveSectionSnap,
  sectionDraftEdges,
  sectionSnapEdges,
  type Id,
  type SectionSnapResult,
  type Vec2,
  type Model,
  viewScale,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { DRAFT_TOOL_KIND, isDraftTool } from '../../interaction/tools/draft/draft-kinds.ts';
import { DraftEngine, type DraftHost } from '../../interaction/tools/draft/draft-engine.ts';
import type { KeyInfo } from '../../interaction/types.ts';
import { AUX, drawGrips } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { drawSnapMark, SNAP_PX } from './snap-mark.ts';
import { SurfaceEdit } from '../../interaction/tools/draft-edit/surface.ts';
import { drawEditPreview } from '../../render/draft-edit-overlay.ts';
import { objectSnapOn, osnapOption } from '../../session/osnap.ts';
import { draftDimEdit, openDimValueEdit } from '../../interaction/tools/draft-edit/dim-edit.ts';
import { registerDimSurface } from '../../interaction/tools/draft-edit/dim-surfaces.ts';

export class SectionDraft {
  private engine: DraftEngine | null = null;
  private snapRes: SectionSnapResult | null = null;
  private grip: { id: Id; index: number; at: Vec2 } | null = null;
  private gripCache: { at: Vec2; base: Model; model: Model | null } | null = null;
  /** Úpravy 2D kresby řezu (ED1): stejný motor jako půdorys a papír. */
  readonly edit: SurfaceEdit;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {
    const mine = (id: Id) => {
      const o = this.s.model.drafts[id]?.owner;
      return o?.kind === 'section' && o.sectionId === this.sectionId;
    };
    registerDimSurface(`section:${sectionId}`, (p) => v.toScreen(p));
    this.edit = new SurfaceEdit(s, () => ({
      s,
      owner: () => this.owner,
      px: (n) => this.v.px(n),
      snap: (raw, from, shift, alt) => {
        const r = this.snap(raw, from, shift, alt);
        return { point: r.point, label: r.snapped ? r.label : null };
      },
      pick: (p) => draftsAt(this.s.model, this.sec, this.owner, p, this.v.px(5))[0]?.id ?? null,
      owned: () => Object.keys(this.s.model.drafts).filter(mine),
      selected: () => this.s.selection.drafts.filter(mine),
      textScale: () => viewScale(this.sec),
    }));
  }

  private get owner() {
    return { kind: 'section' as const, sectionId: this.sectionId };
  }

  private snap(raw: Vec2, from: Vec2 | null, shift: boolean, alt: boolean, exclude?: Id): SectionSnapResult {
    const sec = this.s.model.sections[this.sectionId];
    // F3 přichytávání, F8 ortho obrací Shift (ED2; polární úhly řez nemá – kreslí po 15° jako dřív).
    if (!sec || alt || !objectSnapOn(this.s)) return { point: raw, label: '', snapped: false };
    const edges = [
      ...sectionSnapEdges(this.s.model, sec),
      ...sectionDraftEdges(this.s.model, this.sectionId),
    ];
    const o = {
      from,
      ortho: shift !== this.s.screen.ortho,
      ...(exclude ? { exclude } : {}),
      ...osnapOption(this.s),
    };
    return (this.snapRes = resolveSectionSnap(edges, raw, this.v.px(SNAP_PX), o));
  }

  /** Motor kreslení pro aktivní nástroj 2D kresby (nový při změně nástroje). */
  private get tool(): DraftEngine | null {
    const kind = DRAFT_TOOL_KIND[this.s.tool.id];
    if (!kind || !isDraftTool(this.s.tool.id)) return (this.engine = null);
    if (this.engine?.kind !== kind) {
      const host: DraftHost = {
        s: this.s,
        owner: () => ({ sectionId: this.sectionId }),
        px: (n) => this.v.px(n),
        toScreen: (p) => this.v.toScreen(p),
        labelText: (tip) => boardLabelAt(this.s.model, this.sectionId, tip)?.text ?? null,
        snap: (raw, from, _dir, shift, alt) => {
          const r = this.snap(raw, from, shift, alt);
          return { point: r.point, label: r.snapped ? r.label : null, guides: [] };
        },
      };
      this.engine = new DraftEngine(host, kind);
    }
    return this.engine;
  }

  get active(): boolean {
    return !!this.tool || !!this.grip || !!this.edit.tool;
  }

  /** Stisk: kreslení, úchyt vybrané kresby, nebo výběr čáry; true = zpracováno. */
  down(p: Vec2, button: number, shift: boolean, alt: boolean): boolean {
    const t = this.tool;
    if (t) return (t.down(p, button, shift, alt), this.s.changed(), true);
    if (this.edit.down(p, button, shift, alt)) return true;
    if (button !== 0) return false;
    const g = this.gripAt(p);
    if (g && !shift) return ((this.grip = { ...g, at: p }), true);
    const hit = draftsAt(this.s.model, this.sec, this.owner, p, this.v.px(5))[0];
    if (!hit || this.s.tool.id !== 'select') return false;
    if (shift) this.s.selection.toggle('draftIds', hit.id);
    else if (!this.s.selection.drafts.includes(hit.id)) this.s.selection.only('draftIds', [hit.id]);
    this.s.changed();
    return true;
  }

  private get sec() {
    return this.s.model.sections[this.sectionId] ?? (undefined as never);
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
    if (!t) return this.edit.move(p, shift, alt);
    t.move(p, shift, alt);
    return true;
  }

  up() {
    if (this.edit.up()) return;
    const g = this.grip;
    this.grip = null;
    if (g) this.s.run('draft.setVertex', { draftId: g.id, index: g.index, point: g.at });
  }

  key(k: KeyInfo): boolean {
    const t = this.tool;
    if (!t) return this.edit.key(k);
    if (k.key === 'Escape') return t.escape();
    const done = t.key(k);
    if (done) this.s.changed();
    return done;
  }

  /** Dvojklik: dokončí kreslení, ve Výběru na kótě 2D otevře pole s jejím číslem (standard 2.21). */
  dbl(): boolean {
    if (this.tool) return (this.tool.finish(), true);
    const e = draftDimEdit(this.s, this.edit.underPointer());
    return !!e && (openDimValueEdit(this.s, e, (p) => this.v.toScreen(p), `section:${this.sectionId}`), true);
  }

  /** Model po tažení úchytu (počítá se jen, když se úchyt pohne). */
  private gripModel() {
    const g = this.grip;
    if (!g) return (this.gripCache = null);
    const c = this.gripCache;
    if (c && c.at === g.at && c.base === this.s.model) return c.model;
    const model = this.s.editor.preview('draft.setVertex', { draftId: g.id, index: g.index, point: g.at });
    this.gripCache = { at: g.at, base: this.s.model, model };
    return model;
  }

  /** Náhled kreslení, značka přichycení, zvýraznění a úchyty vybrané kresby řezu. */
  overlay(r: RenderContext) {
    // Tažení úchytu: vybraná kresba (i text a popiska) se kreslí v nové poloze (připomínka uživatele 2026-12-12).
    const m = this.gripModel() ?? this.s.model;
    const sel = this.s.selection.drafts
      .map((id) => m.drafts[id])
      .filter((d) => d && d.owner.kind === 'section');
    for (const d of sel)
      if (d)
        for (const p of drawDraft(m, d, draftGraphics(m, this.sec, d), this.sec.scale))
          drawMarked(r, p, 'select');
    if (this.s.tool.id === 'select')
      drawGrips(
        r.ctx,
        sel.flatMap((d) => (d ? draftGrips(d).map((q) => ({ end: 'vertex', at: this.v.toScreen(q) })) : [])),
      );
    const t = this.tool;
    const shape = t?.previewShape();
    if (t && shape) {
      const item = {
        id: 'náhled',
        owner: this.owner,
        shape,
        pen: t.d.pen,
        lineType: t.d.lineType,
        color: null,
        annotationLayerId: '',
        locked: false,
      };
      for (const p of drawDraft(m, item, draftGraphics(m, this.sec, item), this.sec.scale))
        drawPrimitive(r, p, AUX);
    }
    drawEditPreview(
      r,
      this.edit,
      (q) => this.v.toScreen(q),
      (d) => drawDraft(m, d, draftGraphics(m, this.sec, d), this.sec.scale),
    );
    const at = this.grip?.at ?? t?.cur;
    if (at && (t || this.grip)) drawSnapMark(r, this.v, at, this.snapRes);
  }

  /** Nápověda a tracker aktivního kreslení (stavový řádek okna řezu). */
  get engineHint(): string | null {
    return this.tool?.hint() ?? this.edit.hint;
  }
}
