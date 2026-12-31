// Nástroje 2D kresby v okně řezu: kreslení (Čára … Popiska) a úpravy (Posunout, Oříznout, kóty 2D…) – jen
// spojení událostí služby s motory kresby řezu (drafts.ts).
import type { KeyInfo, PointerInfo, ToolId } from '../types.ts';
import type { DraftEngine } from '../tools/draft/draft-engine.ts';
import { DRAFT_TOOL_KIND } from '../tools/draft/draft-kinds.ts';
import type { SectionDrafts } from './drafts.ts';
import type { SectionOverlay, SectionTool } from './prims.ts';

export class SectionDraftTool implements SectionTool {
  private readonly engine: DraftEngine;

  constructor(
    private readonly drafts: SectionDrafts,
    readonly id: ToolId,
  ) {
    this.engine = drafts.engine(DRAFT_TOOL_KIND[id] ?? 'line');
  }

  hint = () => this.engine.hint();
  move = (p: PointerInfo) => this.engine.move(p.world, p.shift, p.alt);
  down = (p: PointerInfo) => this.engine.down(p.world, p.button, p.shift, p.alt);
  up() {}
  dblclick = () => this.engine.finish();
  key = (k: KeyInfo) => this.engine.key(k);
  escape = () => this.engine.escape();
  drawing = () => this.engine.drawing();
  tracker = () => this.engine.tracker();

  overlay(): SectionOverlay {
    const e = this.engine;
    const shape = e.previewShape();
    const markers = [...e.points, ...(e.through ? [e.through] : [])];
    return {
      snap: e.cur && e.label ? { point: e.cur, label: e.label } : null,
      markers: e.cur && !e.label ? [...markers, e.cur] : markers,
      ...(shape && { prims: this.drafts.shapePrims(shape, e.d) }),
    };
  }
}

/** Úprava 2D kresby: náhled kreslí společné drawEditPreview (render/draft-edit-overlay.ts). */
export class SectionEditTool implements SectionTool {
  constructor(
    private readonly drafts: SectionDrafts,
    readonly id: ToolId,
  ) {}

  private get edit() {
    return this.drafts.edit;
  }

  hint = () => this.edit.hint ?? '';
  move = (p: PointerInfo) => void this.edit.move(p.world, p.shift, p.alt);
  down = (p: PointerInfo) => void this.edit.down(p.world, p.button, p.shift, p.alt);
  up = () => void this.edit.up();
  key = (k: KeyInfo) => this.edit.key(k);
  escape = () => this.edit.tool?.escape() ?? false;
  drawing = () => this.edit.tool?.drawing() ?? false;
  tracker = () => this.edit.tracker();
  overlay = (): SectionOverlay => ({});
}
