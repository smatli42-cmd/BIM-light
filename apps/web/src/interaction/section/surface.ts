// Okno řezu nebo pohledu jako plocha služby interakce (základ 20, standard ručního kreslení RK3): stejný
// Controller a stejná tabulka kláves jako půdorys, jen s vlastním výřezem, kurzorem a nástroji v rovině řezu.
// Zvolený nástroj sezení (s.tool) je společný všem oknům; tady k němu patří nástroj řezu (tabulka TOOLS).
// Nástroj, který řez neumí, se v něm chová jako Výběr.
import { boundsOf, type Id, type Primitive, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { sectionDrawing } from '../../render/drawings.ts';
import { headWidth } from '../../render/storey-level.ts';
import type { ChangeKind } from '../../session/notify.ts';
import type { Session } from '../../session/session.ts';
import type { Surface, SurfaceCursor } from '../surface.ts';
import { isDraftTool } from '../tools/draft/draft-kinds.ts';
import { isDraftEditTool } from '../tools/draft-edit/toolset.ts';
import { ArrayTool } from '../tools/commands/array-tool.ts';
import { HideLineTool } from '../tools/hide-line-tool.ts';
import { ZoomWindowTool } from '../tools/commands/edit-tools.ts';
import { CopyTool, MoveTool } from '../tools/commands/move-copy-tools.ts';
import type { Tool, ToolId } from '../types.ts';
import { SectionBeamTool } from './beam-tool.ts';
import { sectionCommandSpace } from './command-space.ts';
import { SectionDimensionTool } from './dimension-tool.ts';
import { SectionDraftTool, SectionEditTool } from './draft-tools.ts';
import { SectionDrafts } from './drafts.ts';
import { SectionJoinTool } from './join-tool.ts';
import { SectionLevelDimTool } from './level-dim-tool.ts';
import type { SectionTool } from './prims.ts';
import { allIds } from './select/pick.ts';
import { SectionSelectTool } from './select/select-tool.ts';
import { storeyLevels } from './select/storey-level.ts';
import { SectionSpace } from './space.ts';
import { SectionTagTool } from './tag-tool.ts';

/** Nástroje, které pracují v rovině řezu (2D kresba a její úpravy zvlášť). */
const TOOLS: Readonly<Partial<Record<ToolId, (sp: SectionSpace) => SectionTool>>> = {
  move: (sp) => new MoveTool(sp.s, sectionCommandSpace(sp)),
  copy: (sp) => new CopyTool(sp.s, sectionCommandSpace(sp)),
  zoomwin: (sp) => new ZoomWindowTool(sp.s, sectionCommandSpace(sp), sp.v),
  array: (sp) => new ArrayTool(sp.s, sectionCommandSpace(sp)),
  beam: (sp) => new SectionBeamTool(sp),
  join: (sp) => new SectionJoinTool(sp),
  hideLine: (sp) => new HideLineTool(sp.s, { viewId: () => sp.sectionId, px: (n) => sp.px(n) }),
  dimension: (sp) => new SectionDimensionTool(sp),
  levelDim: (sp) => new SectionLevelDimTool(sp),
  compositionTag: (sp) => new SectionTagTool(sp),
};

/** Nástroje, které okno řezu umí kreslit nebo umisťovat (kurzor kříž). */
export const drawsInSection = (id: ToolId): boolean => id in TOOLS || isDraftTool(id) || isDraftEditTool(id);

const pointsOf = (p: Primitive): readonly Vec2[] =>
  p.kind === 'line' ? p.points : p.kind === 'text' ? [p.at] : p.polygon;

/** Okraj kolem kresby při přiblížení na celý řez (px). */
const MARGIN = 40;

export class SectionSurface implements Surface {
  cursor: SurfaceCursor = { screen: { x: 0, y: 0 }, world: { x: 0, y: 0 }, inside: false };
  readonly space: SectionSpace;
  readonly drafts: SectionDrafts;
  private look: readonly unknown[] = [];
  private zoom = 0;
  private made: { readonly from: Tool; readonly tool: SectionTool } | null = null;

  constructor(
    private readonly s: Session,
    sectionId: Id,
    readonly viewport: Viewport,
    /** Překreslí okno řezu (pohyb kurzoru, výřez a náhled se jiných oken netýkají, revize 58-1). */
    private readonly repaint: () => void,
  ) {
    this.space = new SectionSpace(s, sectionId, viewport);
    this.drafts = new SectionDrafts(this.space);
  }

  /** Nástroj řezu ke zvolenému nástroji sezení; nový výběr nástroje začíná od začátku. */
  get tool(): SectionTool {
    const from = this.s.tool;
    if (this.made?.from !== from) this.made = { from, tool: this.create(from.id) };
    return this.made.tool;
  }

  private create(id: ToolId): SectionTool {
    if (isDraftTool(id)) return new SectionDraftTool(this.drafts, id);
    if (isDraftEditTool(id)) return new SectionEditTool(this.drafts, id);
    return TOOLS[id]?.(this.space) ?? new SectionSelectTool(this.space, this.drafts);
  }

  /** Zpět / Znovu (revize 50-2): rozdělaná operace končí – kliky si drží id prvků. */
  modelChanged() {
    this.made = null;
  }

  changed(kind: ChangeKind) {
    if (kind === 'state') return this.s.changed();
    // Pohyb myši, který na výkrese nic nezměnil (stejný předvýběr), kreslení řezu nestojí.
    const { s, ox, oy } = this.viewport;
    const { tool } = this;
    const look = [tool, s, ox, oy, ...(tool.look?.() ?? [{}])];
    const same = look.length === this.look.length && look.every((x, i) => x === this.look[i]);
    this.look = look;
    this.tellZoom();
    if (!same) this.repaint();
  }

  /** Procento ve spodní liště patří aktivnímu oknu (R1222-2): kolečko i první přiblížení na celý řez. */
  private tellZoom() {
    if (this.viewport.s === this.zoom) return;
    this.zoom = this.viewport.s;
    this.s.changed('cursor');
  }

  panned() {
    this.repaint();
  }

  left() {
    this.drafts.edit.leave();
  }

  offers = (id: ToolId): boolean => id === 'select' || drawsInSection(id);

  /** Celá kresba i s modrými úrovněmi podlaží, nebo jen kresba vybraných prvků. */
  zoomTo(onlySelection: boolean) {
    const { selection } = this.space.s;
    this.zoomToIds(onlySelection ? { has: (id) => selection.has(id) } : null);
  }

  /** Přiblíží na prvky `ids` (null = celá kresba s úrovněmi podlaží); false = v řezu není co ukázat. */
  zoomToIds(ids: { has(id: Id): boolean } | null): boolean {
    const { s, sectionId } = this.space;
    if (!this.space.sec) return false;
    const { primitives } = sectionDrawing(s, s.model, sectionId);
    const chosen = (p: Primitive) => {
      const id = p.source.dimensionId ?? p.source.elementId;
      return !!id && !!ids?.has(id);
    };
    const all = ids ? [] : storeyLevels(this.space);
    const levels = all.flatMap((l) => [
      { x: l.x0, y: l.z },
      { x: l.x1, y: l.z },
    ]);
    const pts = ids
      ? primitives.filter(chosen).flatMap(pointsOf)
      : [...primitives.flatMap(pointsOf), ...levels];
    if (!pts.length) return false;
    const b = boundsOf(pts);
    this.viewport.zoomToBox(
      b.x0,
      b.y0,
      b.x1,
      b.y1,
      MARGIN,
      Math.max(MARGIN, ...all.map((l) => headWidth(l) + 8)),
    );
    this.tellZoom();
    return true;
  }

  selectAll() {
    this.s.selection.setKinds(allIds(this.space));
  }

  nudge(v: Vec2) {
    return this.space.sec ? this.space.vector({ x: 0, y: 0 }, v) : null;
  }
}

const attached = new WeakMap<Session, Map<number, SectionSurface>>();

/** Přihlásí plochu okna `index` (nápověda a přiblížení ve spodní liště); vrací odhlášení. */
export function attachSurface(s: Session, index: number, surface: SectionSurface): () => void {
  const of = attached.get(s) ?? new Map<number, SectionSurface>();
  attached.set(s, of.set(index, surface));
  return () => {
    if (of.get(index) !== surface) return;
    of.delete(index);
    // Lišta ukazuje zase zoom půdorysu.
    s.changed('cursor');
  };
}

/** Plocha řezu v aktivním okně, nebo null (aktivní je půdorys). */
export const activeSection = (s: Session): SectionSurface | null => attached.get(s)?.get(s.active) ?? null;
