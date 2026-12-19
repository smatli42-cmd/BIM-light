// Myš a klávesy v okně řezu (Revit Spot Elevation): Výšková kóta = klik na hranu / úroveň (do 12 px) nebo do
// plochy prvku (bližší hrana) vloží praporek v místě kliku, jinak hláška. Výběr kóty klikem (Shift přidá), tažení
// ji posune, Del smaže; po Tabu klik vybere zvýrazněného kandidáta. Kóta v řezu: tažení i klik na číslo
// (změna hodnoty posune trám) řeší section-dim-input.ts. Model mění jen příkazy (stejně jako AI).
import {
  levelTargetPick,
  levelTargets,
  type Id,
  type LevelTarget,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import { levelDimDefaults } from '../../session/section-defaults.ts';
import { finishLevelDrag, levelToolClick } from './section-level-actions.ts';
import { SectionDimInput } from './section-dim-input.ts';
import { levelPreview } from './section-level-preview.ts';
import { levelDimAt } from './section-level-hit.ts';
import { SectionGrips } from './section-grips.ts';
import { SectionSelect } from './section-select.ts';
import { SectionTagInput } from './section-tag-input.ts';
import { SectionBeam } from './section-beam.ts';
import { SectionTransform } from './section-transform.ts';
import { SectionStoreyLevel } from './section-storey-level.ts';
import { joinEscape, joinInSection } from '../../interaction/join.ts';
import type { Session } from '../../session/session.ts';
import { sectionDimMenu } from './section-dim-menu.ts';
import { SectionDraft } from './section-draft.ts';
import { sectionShortcut } from './section-tool-key.ts';

/** Přichycení k hraně / úrovni (px); klik do plochy prvku vezme jeho bližší hranu. */
const SNAP_PX = 12;

interface Drag {
  readonly id: Id;
  readonly start: Vec2;
  readonly at0: number;
  readonly z: number;
  /** Šipka: táhne se rameno s hodnotou, hrot stojí (vzor uživatele 2026-11-30). */
  readonly arrow: boolean;
  moved: boolean;
}

export class SectionInput {
  private hover: LevelTarget | null = null;
  private mouse: Vec2 | null = null;
  private drag: Drag | null = null;
  private pan: Vec2 | null = null;
  private cache: { model: Model; targets: LevelTarget[] } | null = null;
  /** Nástroj Kóta v řezu a tažení vybrané kóty (section-dim-input.ts). */
  private readonly dims: SectionDimInput;
  /** Nástroj Popis skladby a tažení textu popisu (section-tag-input.ts). */
  private readonly tags: SectionTagInput;
  /** Výběr stěn, desek a otvorů (section-select.ts). */
  readonly sel: SectionSelect;
  /** Úchopy vybraných prvků (section-grips.ts). */
  readonly grips: SectionGrips;
  /** Kreslení trámu v rovině řezu a úchopy konců trámu (section-beam.ts). */
  readonly beam: SectionBeam;
  /** Přesun, kopie a pole v rovině řezu (section-transform.ts). */
  readonly transform: SectionTransform;
  /** Tažení a přejmenování úrovní podlaží (section-storey-level.ts). */
  readonly levels: SectionStoreyLevel;
  readonly drafts: SectionDraft; // 2D kresba řezu (section-draft.ts)

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {
    this.dims = new SectionDimInput(s, sectionId, v);
    this.tags = new SectionTagInput(s, sectionId, v);
    this.sel = new SectionSelect(s, sectionId, v);
    this.grips = new SectionGrips(s, sectionId, v);
    this.beam = new SectionBeam(s, sectionId, v);
    this.transform = new SectionTransform(s, sectionId, v);
    this.levels = new SectionStoreyLevel(s, sectionId, v);
    this.drafts = new SectionDraft(s, sectionId, v);
  }

  get panning(): boolean {
    return !!this.pan; // posun výkresu prostředním tlačítkem – kurzor ručička
  }
  private get tool() {
    return this.s.tool.id === 'levelDim';
  }

  private targets(): LevelTarget[] {
    if (this.cache?.model !== this.s.model)
      this.cache = { model: this.s.model, targets: levelTargets(this.s.model, this.sectionId) };
    return this.cache.targets;
  }

  down(screen: Vec2, button: number, shift: boolean, alt = false) {
    const p = this.v.toWorld(screen);
    if (button === 1) return void (this.pan = screen);
    if (this.drafts.down(p, button, shift, alt)) return;
    if (button === 0 && !this.tool && !this.dims.active && this.sel.clickTabbed(shift)) return;
    if (button === 2 && this.beam.drawing) return void (this.beam.escape() || this.s.setTool('select'));
    // Přesun / kopie mají přednost před úchyty (základní bod často leží na úchytu vybraného prvku).
    if (button === 0 && this.transform.down(p, alt, shift)) return;
    if (button === 0 && this.beam.down(p, screen, alt, shift)) return;
    if (button === 2 && this.transform.escape()) return;
    if (button === 0 && this.s.tool.id === 'join')
      return joinInSection(this.s, this.sectionId, p, this.v.px(4));
    if (button === 2 && this.tags.finish()) return;
    if (button === 2 && !this.tool && !this.dims.active && !this.tags.active) {
      const dim = this.dims.hit(p);
      if (dim) return sectionDimMenu(this.s, this.sectionId, dim.id, screen);
      return this.sel.context(screen, p);
    }
    if (button !== 0) return;
    if (this.tool) return this.toolClick(p);
    if (this.dims.active) return this.dims.click(p);
    if (this.tags.active) return this.tags.click(p, shift);
    if (this.grips.down()) return;
    const grip = this.grips.hit(p);
    if (grip) return this.grips.press(grip, screen);
    if (this.levels.down(p)) return;
    const hit = levelDimAt(this.s.model, this.sectionId, this.v, p);
    if (!hit) return this.pressSectionDim(p, screen, shift);
    this.select(hit.id, shift);
    this.drag = { id: hit.id, start: p, at0: hit.at, z: hit.z, arrow: hit.marker === 'arrow', moved: false };
    this.s.changed();
  }

  private select(id: Id, shift: boolean) {
    if (shift) this.s.selection.toggle('levelDimIds', id);
    else if (!this.s.selection.levelDims.includes(id)) this.s.selection.only('levelDimIds', [id]);
  }

  /** Stisk na délkové kótě v řezu: výběr a tažení kótovací čáry; jinde posun výkresu. */
  private pressSectionDim(p: Vec2, screen: Vec2, shift: boolean) {
    const hit = this.dims.hit(p);
    // Jinde výběr prvku nebo rámeček (posun výkresu prostředním tlačítkem, jako v půdorysu).
    if (!hit) return void (this.tags.press(p, shift) || this.sel.press(screen, p, shift));
    this.select(hit.id, shift);
    this.dims.press(hit, p, screen);
    this.s.changed();
  }

  /** Jeden klik (pokyn uživatele): značka hrotem na hranu / úroveň pod kurzorem (section-level-actions.ts). */
  private toolClick(p: Vec2) {
    levelToolClick(this.s, this.sectionId, levelTargetPick(this.targets(), p.x, p.y, this.v.px(SNAP_PX)), p);
  }

  /** true = je potřeba překreslit. */
  move(screen: Vec2, alt = false, shift = false): boolean {
    const p = this.v.toWorld(screen);
    this.mouse = p;
    if (this.grips.active) return this.grips.move(screen, p, alt);
    if (this.levels.active) return this.levels.move(p);
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return true;
    }
    if (this.beam.active) return this.beam.move(screen, p, alt, shift);
    if (this.drafts.move(p, shift, alt)) return true;
    if (this.transform.move(screen, p, alt, shift)) return true;
    this.tags.move(p, shift);
    if (this.drag || this.tags.dragging || this.tags.active) {
      if (!this.drag) return true;
      this.drag.moved ||= Math.hypot(p.x - this.drag.start.x, p.y - this.drag.start.y) > this.v.px(3);
      return true;
    }
    if (this.dims.active) {
      this.dims.move(p);
      return true;
    }
    if (this.tool) this.hover = levelTargetPick(this.targets(), p.x, p.y, this.v.px(SNAP_PX));
    return this.tool || this.sel.move(screen, p);
  }

  up() {
    const d = this.drag;
    this.drag = this.pan = null;
    this.grips.up();
    this.levels.up();
    this.drafts.up();
    this.beam.up();
    this.dims.drop(this.mouse);
    this.tags.release();
    if (this.sel.dragging) this.sel.release();
    if (d?.moved && this.mouse) finishLevelDrag(this.s, this.sectionId, d, this.mouse);
  }

  /** Dvojklik: přejmenovat podlaží na praporku úrovně; true = zpracováno. */
  dbl(screen: Vec2): boolean {
    return this.drafts.dbl() || (!this.tool && this.levels.dbl(this.v.toWorld(screen)));
  }

  /** Karta prvku po Tabu: kandidát výběru nebo nástroje Trám (pásek). */
  get tabCard() {
    return this.sel.card ?? this.beam.tabCard;
  }

  /** Zpět / Znovu (revize 50-2): rozdělané operace okna řezu končí – kliky si drží id prvků. */
  modelChanged() {
    while (this.dims.escape() || this.tags.escape() || this.beam.escape()) continue;
    this.drag = null;
  }

  /** Esc a Del v aktivním okně řezu; true = zpracováno. */
  key(key: string, ctrl = false, shift = false): boolean {
    if (this.drafts.key({ key, ctrl, shift, alt: false })) return true;
    if (this.grips.key(key)) return true;
    if (this.beam.key(key, shift)) return true;
    if (key === 'Escape' && this.transform.escape()) return true;
    const busy = !!this.tool || this.dims.active || this.tags.active || this.beam.drawing;
    if (this.transform.key(key) || sectionShortcut(this.s, key, ctrl, busy)) return true;
    if (key === 'Enter' && this.tags.finish()) return true;
    if (key === 'Tab' && !this.tool && !this.dims.active && !this.tags.active) return this.sel.tab(shift);
    if (ctrl && (key === 'a' || key === 'A')) return (this.sel.selectAll(), true);
    if (key === 'Escape' && this.beam.escape()) return true;
    if (key === 'Escape' && this.s.tool.id === 'join' && joinEscape(this.s)) return true;
    if (key === 'Escape' && this.beam.drawing) return (this.s.setTool('select'), true);
    if (key === 'Escape') {
      if ((this.dims.active && this.dims.escape()) || this.tags.escape()) return true;
      else if (this.tool || this.dims.active || this.tags.active) this.s.setTool('select');
      else if (!this.s.selection.empty) this.s.selection.clear();
      else return false;
      this.s.changed();
      return true;
    }
    if ((key === 'Delete' || key === 'Backspace') && !this.s.selection.empty) {
      this.s.run('selection.delete', this.s.selection.byKind());
      return true;
    }
    return false;
  }

  /** Náhled: zvýrazněná hrana pod kurzorem, praporek na myši, tažená kóta. */
  overlay(r: RenderContext) {
    // Modré úrovně podlaží jsou vidět vždy, i před prvním pohybem myši.
    this.levels.overlay(r);
    const sec = this.s.model.sections[this.sectionId];
    const m = this.mouse;
    if (!sec || !m) return;
    const marker = levelDimDefaults(this.s).sectionMarker;
    const hover = this.tool ? this.hover : null;
    const prims = levelPreview(this.s.model, sec, this.v, m, hover, this.drag, marker);
    for (const p of prims) drawPrimitive(r, p, AUX);
    if (this.dims.active) this.dims.overlay(r);
    this.tags.overlay(r);
    this.sel.overlay(r);
    this.grips.overlay(r);
    this.beam.overlay(r);
    this.transform.overlay(r);
    this.drafts.overlay(r);
  }
}
