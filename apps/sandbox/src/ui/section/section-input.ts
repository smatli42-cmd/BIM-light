// Myš a klávesy v okně řezu (Revit Spot Elevation): Výšková kóta = klik na hranu / úroveň (do 12 px) nebo do
// plochy prvku (bližší hrana) vloží praporek v místě kliku, jinak hláška. Výběr kóty klikem (Shift přidá), tažení
// ji posune, Del smaže; po Tabu klik vybere zvýrazněného kandidáta. Kóta v řezu: tažení i klik na číslo
// (změna hodnoty posune trám) řeší section-dim-input.ts. Model mění jen příkazy (stejně jako AI).
import {
  arrowDrag,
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
import { SectionDimInput } from './section-dim-input.ts';
import { levelPreview } from './section-level-preview.ts';
import { levelDimAt } from './section-level-hit.ts';
import { SectionGrips } from './section-grips.ts';
import { SectionSelect } from './section-select.ts';
import { SectionTagInput } from './section-tag-input.ts';
import { SectionBeam } from './section-beam.ts';
import { SectionTransform } from './section-transform.ts';
import { joinEscape, joinInSection } from '../../interaction/join.ts';
import type { Session } from '../../session/session.ts';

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
    if (button === 0 && !this.tool && !this.dims.active && this.sel.clickTabbed(shift)) return;
    if (button === 2 && this.beam.drawing) return void (this.beam.escape() || this.s.setTool('select'));
    // Přesun / kopie mají přednost před úchyty (základní bod často leží na úchytu vybraného prvku).
    if (button === 0 && this.transform.down(p, alt, shift)) return;
    if (button === 0 && this.beam.down(p, screen, alt, shift)) return;
    if (button === 2 && this.transform.escape()) return;
    if (button === 0 && this.s.tool.id === 'join')
      return joinInSection(this.s, this.sectionId, p, this.v.px(4));
    if (button === 2 && this.tags.finish()) return;
    if (button === 2 && !this.tool && !this.dims.active && !this.tags.active)
      return this.sel.context(screen, p);
    if (button !== 0) return;
    if (this.tool) return this.toolClick(p);
    if (this.dims.active) return this.dims.click(p);
    if (this.tags.active) return this.tags.click(p, shift);
    if (this.grips.down()) return;
    const grip = this.grips.hit(p);
    if (grip) return this.grips.press(grip, screen);
    const hit = levelDimAt(this.s.model, this.sectionId, this.v, p);
    if (!hit) return this.pressSectionDim(p, screen, shift);
    this.select(hit.id, shift);
    this.drag = { id: hit.id, start: p, at0: hit.at, z: hit.z, arrow: hit.marker === 'arrow', moved: false };
    this.s.changed();
  }

  private select(id: Id, shift: boolean) {
    if (shift) this.s.selection.toggleLevelDim(id);
    else if (!this.s.selection.levelDims.includes(id)) this.s.selection.set([], [], [], [], [], [], [], [id]);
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

  /** Jeden klik (pokyn uživatele): praporek hrotem na hranu / úroveň pod kurzorem, vodorovně v místě kliku. */
  private toolClick(p: Vec2) {
    const t = levelTargetPick(this.targets(), p.x, p.y, this.v.px(SNAP_PX));
    if (!t)
      return this.s.toast(
        'Klikni na hranu stěny, desky nebo střechy (i hranici vrstev), do jejich plochy, nebo na úroveň podlaží.',
        'bad',
      );
    this.s.run('levelDim.create', {
      sectionId: this.sectionId,
      ref: t.ref,
      at: p.x,
      absolute: levelDimDefaults(this.s).absolute,
      marker: levelDimDefaults(this.s).sectionMarker,
    });
  }

  /** true = je potřeba překreslit. */
  move(screen: Vec2, alt = false, shift = false): boolean {
    const p = this.v.toWorld(screen);
    this.mouse = p;
    if (this.grips.active) return this.grips.move(screen, p, alt);
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return true;
    }
    if (this.beam.active) return this.beam.move(screen, p, alt, shift);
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
    this.beam.up();
    this.dims.drop(this.mouse);
    this.tags.release();
    if (this.sel.dragging) this.sel.release();
    if (d?.moved && this.mouse && d.arrow) {
      const scale = this.s.model.sections[this.sectionId]?.scale ?? 100;
      this.s.run('levelDim.move', {
        levelDimId: d.id,
        ...arrowDrag({ x: d.at0, z: d.z }, this.mouse, scale),
      });
    } else if (d?.moved && this.mouse) {
      const at = d.at0 + this.mouse.x - d.start.x;
      this.s.run('levelDim.move', { levelDimId: d.id, at, below: this.mouse.y < d.z });
    }
  }

  /** Karta prvku po Tabu: kandidát výběru nebo nástroje Trám (pásek). */
  get tabCard() {
    return this.sel.card ?? this.beam.tabCard;
  }

  /** Esc a Del v aktivním okně řezu; true = zpracováno. */
  key(key: string, ctrl = false, shift = false): boolean {
    if (this.grips.key(key)) return true;
    if (this.beam.key(key, shift)) return true;
    if (key === 'Escape' && this.transform.escape()) return true;
    if (this.transform.key(key) || (!ctrl && this.toolKey(key))) return true;
    // Undo / Redo i v okně řezu (jedno Undo vrátí celé tažení úchopu).
    if (ctrl && /^[zy]$/i.test(key))
      return (
        key.toLowerCase() === 'z' ? this.s.editor.undo() : this.s.editor.redo(),
        this.s.changed(),
        true
      );
    if (key === 'Enter' && this.tags.finish()) return true;
    if (key === 'Tab' && !this.tool && !this.dims.active && !this.tags.active) return this.sel.tab(shift);
    if (ctrl && (key === 'a' || key === 'A')) return (this.sel.selectAll(), true);
    if (key === 'Escape' && this.beam.escape()) return true;
    if (key === 'Escape' && this.s.tool.id === 'join' && joinEscape(this.s)) return true;
    if (key === 'Escape' && this.beam.drawing) return (this.s.setTool('select'), true);
    if (key === 'Escape') {
      if ((this.dims.active && this.dims.escape()) || this.tags.escape()) return true;
      else if (this.tool || this.dims.active || this.tags.active) this.s.setTool('select');
      else if (!this.s.selection.empty) this.s.selection.set([]);
      else return false;
      this.s.changed();
      return true;
    }
    if ((key === 'Delete' || key === 'Backspace') && !this.s.selection.empty) {
      this.s.run('selection.delete', this.s.selection.deleteParams());
      return true;
    }
    return false;
  }

  /** Náhled: zvýrazněná hrana pod kurzorem, praporek na myši, tažená kóta. */
  overlay(r: RenderContext) {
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
  }

  /** M / K / P v okně řezu spustí přesun, kopii a pole výběru (jako v půdorysu). */
  private toolKey(key: string): boolean {
    const id = ({ m: 'move', k: 'copy', p: 'array' } as const)[key.toLowerCase() as 'm' | 'k' | 'p'];
    if (!id || this.tool || this.dims.active || this.tags.active || this.beam.drawing) return false;
    this.s.setTool(id);
    return true;
  }
}
