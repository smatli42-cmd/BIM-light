// Nástroj Výběr v okně řezu (pokyn uživatele 2026-11-27; pravidla-interakce → Výběr, Revit / Archicad): klik
// vybere prvek pod kurzorem (řezaný i za rovinou), Shift i Ctrl přidá / ubere, tažení z prázdna = rámeček, Tab
// posouvá předvýběr po kandidátech, klik na prvek skupiny vybere skupinu (Skupiny prvků 1), pravé tlačítko
// nabídku. Úchopy hran, konců trámu a 2D kresby, úrovně podlaží a kóty se táhnou hned (základ 25).
import { sectionLabelAt, type Id, type Vec2 } from '@bim-light/core';
import { afterPick, selectedIds } from '../../../session/groups.ts';
import { PickCycle } from '../../../session/pick-cycle.ts';
import type { Session } from '../../../session/session.ts';
import { pickTerrain, TERRAIN_PX } from '../../../session/terrain-ui.ts';
import { sectionDrawing } from '../../../render/drawings.ts';
import { openMarkEdit, sectionMarkUnder } from '../../label-mark.ts';
import type { Mode } from '../../mode.ts';
import { draftDimEdit, openDimValueEdit } from '../../tools/draft-edit/dim-edit.ts';
import { boxOpOf } from '../../tools/select/box-op.ts';
import { BoxMode } from '../../tools/select/drag-modes.ts';
import { openingMenu, wallMenu } from '../../tools/select/menus.ts';
import { selectHint } from '../../tools/select/select-hint.ts';
import type { KeyInfo, PointerInfo } from '../../types.ts';
import { autoDimAt, autoDimMenu } from '../auto-dims.ts';
import { sectionDimMenu } from '../dim-menu.ts';
import { sectionDimAt } from '../dims.ts';
import type { SectionDrafts } from '../drafts.ts';
import { levelDimAt } from '../level-hit.ts';
import type { SectionOverlay, SectionTool } from '../prims.ts';
import type { SectionSpace } from '../space.ts';
import { tagAt } from '../tags.ts';
import { BeamEndMode, beamEndAt, beamEndMarks } from './beam-end.ts';
import { CUT_HINT, CutMarkMode, cutMarkAt } from './cut-mark.ts';
import { SectionDimMode } from './dim-press.ts';
import { dimNumberAt, SectionDimTextMode } from './dim-text.ts';
import { DraftGripMode } from './draft-grip.ts';
import { EdgeGripMode, edgeGripAt, edgeGripMark, edgeGrips } from './edge-grip.ts';
import { LevelDimMode } from './level-dim-drag.ts';
import { SectionLabelMode } from './own-label-drag.ts';
import { boxIds, clickOwn, clickPick, pickAt } from './pick.ts';
import { levelHeadAt, renameLevelAt, StoreyLevelMode } from './storey-level.ts';
import { TagMode } from './tag-drag.ts';

export class SectionSelectTool implements SectionTool {
  readonly id = 'select';
  private readonly s: Session;
  private mode: Mode | null = null;
  private hover: Id | null = null;
  /** Značka řezu kusu pod kurzorem: co klik udělá. */
  private cut: ReturnType<typeof cutMarkAt> = null;
  /** Automatická kóta výkresu kusu pod kurzorem (klik otevře její nabídku). */
  private auto: string | null = null;
  /** Kandidáti pod kurzorem a Tab (pravidla-interakce: Výběr – Tab). */
  private readonly cycle: PickCycle;

  constructor(
    private readonly sp: SectionSpace,
    private readonly drafts: SectionDrafts,
  ) {
    this.s = sp.s;
    this.cycle = new PickCycle(this.s);
  }

  hint = () => {
    if (this.mode?.active) return this.mode.hint ?? selectHint(this.s);
    return this.cut ? CUT_HINT[this.cut.part] : selectHint(this.s);
  };

  /** Ctrl+klik přidá / ubere jako Shift, klik po Tabu vybere zvýrazněného kandidáta (Skupiny 1, 3). */
  down(p: PointerInfo) {
    const before = selectedIds(this.s);
    const q = p.ctrl && p.button === 0 ? { ...p, shift: true } : p;
    if (this.mode?.active && this.mode.down(q)) return this.cleanup();
    this.mode = null;
    this.drafts.edit.down(q.world, q.button, q.shift, q.alt);
    if (q.button === 0 && this.cycle.click(q.shift)) return;
    if (q.button === 2) return this.context(q);
    if (q.button !== 0) return;
    this.mode = this.grip(q) ?? this.annotation(q) ?? this.cutMark(q);
    if (this.mode || this.pressDraft(q)) return;
    const auto = q.shift ? null : autoDimAt(this.sp, q.world);
    if (auto) return autoDimMenu(this.sp, auto, q.screen);
    const id = pickAt(this.sp, q.world)[0];
    if (id) clickPick(this.s, id, q.shift);
    else this.mode = this.box(q);
    afterPick(this.s, before, q.shift);
  }

  /** Úchopy vybraných prvků a značky úrovní podlaží. */
  private grip(p: PointerInfo): Mode | null {
    const { sp } = this;
    const vertex = p.shift ? null : this.drafts.gripAt(p.world);
    if (vertex) return new DraftGripMode(sp, vertex, p);
    // Kresba nakreslená přes úchop prvku má přednost (vybere se, úchop pod ní ne).
    if (this.drafts.pickAt(p.world)) return null;
    const end = beamEndAt(sp, p.world);
    if (end) return new BeamEndMode(sp, end, p);
    const edge = edgeGripAt(sp, p.world);
    if (edge) return new EdgeGripMode(sp, edge, p);
    const level = levelHeadAt(sp, p.screen);
    return level && new StoreyLevelMode(sp, level, p);
  }

  /** Značka řezu, kterou by klik vzal: kresba a kóty nad ní mají přednost. */
  private cutUnder({ world: q }: PointerInfo) {
    const hit = cutMarkAt(this.sp, q);
    return hit && !this.drafts.pickAt(q) && !dimNumberAt(this.sp, q) && !sectionDimAt(this.sp, q)
      ? hit
      : null;
  }

  /** Značka řezu ve výkresu kusu: klik vybere (šipka otočí směr), tažení posune. */
  private cutMark(p: PointerInfo): Mode | null {
    const { s, sp } = this;
    const hit = this.cutUnder(p);
    const cut = hit && s.model.sections[hit.cutId];
    if (!hit || !cut) return null;
    if (p.shift) s.selection.toggle('sectionIds', cut.id);
    else s.selection.only('sectionIds', [cut.id]);
    return new CutMarkMode(sp, cut, p.shift ? 'line' : hit.part, p);
  }

  /** Výšková kóta, délková kóta a popis skladby: klik vybere, tažení posune. */
  private annotation(p: PointerInfo): Mode | null {
    const { s, sp } = this;
    if (this.drafts.pickAt(p.world)) return null;
    const num = p.shift ? null : dimNumberAt(sp, p.world);
    if (num) {
      const hit = { id: num.id, vertical: num.orientation === 'vertical', offset: num.offset };
      return new SectionDimTextMode(sp, num, p, () => new SectionDimMode(sp, hit, p).editValue(true));
    }
    const level = levelDimAt(s.model, sp.sectionId, sp.v, p.world);
    const dim = level ? null : sectionDimAt(sp, p.world);
    const tag = level || dim ? null : tagAt(sp, p.world);
    const id = level?.id ?? dim?.id ?? tag;
    if (!id) return this.ownLabel(p);
    clickOwn(s, 'levelDimIds', id, p.shift);
    if (level) return new LevelDimMode(sp, level, p);
    return dim ? new SectionDimMode(sp, dim, p) : new TagMode(sp, id, p);
  }

  /** Popiska okna, dveří nebo stěny: klik vybere prvek, tažení posune popisku (P5). */
  private ownLabel(p: PointerInfo): Mode | null {
    const { s, sp } = this;
    const l = p.shift ? null : sectionLabelAt(s.model, sp.sectionId, p.world, sp.px(3));
    if (!l || l.locked) return null;
    clickPick(s, l.elementId, false);
    return new SectionLabelMode(sp, l, p);
  }

  private pressDraft(p: PointerInfo): boolean {
    const id = this.drafts.pickAt(p.world);
    if (id) clickOwn(this.s, 'draftIds', id, p.shift);
    const tag = id && !p.shift ? this.drafts.tagGrip(id, p.world) : null;
    if (tag) this.mode = new DraftGripMode(this.sp, tag, p);
    return !!id;
  }

  private box(p: PointerInfo): Mode {
    return new BoxMode(this.s, p.screen, boxOpOf(p.shift, p.ctrl), {
      viewport: this.sp.v,
      pick: (a, b, crossing) => boxIds(this.sp, a, b, crossing),
      click: (q) => {
        const { s, sectionId } = this.sp;
        pickTerrain(s, sectionDrawing(s, s.model, sectionId).primitives, q, this.sp.px(TERRAIN_PX));
      },
    });
  }

  /** Pravé tlačítko: nabídka kóty, stěny nebo otvoru jako v půdorysu (nevybraný prvek vybere). */
  private context(p: PointerInfo) {
    const { s, sp } = this;
    const dim = sectionDimAt(sp, p.world);
    if (dim) return sectionDimMenu(s, sp.sectionId, dim.id, p.screen);
    const id = pickAt(sp, p.world)[0];
    if (!id) return;
    clickPick(s, id, false);
    if (s.model.openings[id]) openingMenu(s, id, p.screen);
    else if (s.model.elements[id]?.category === 'wall') wallMenu(s, id, p.screen);
  }

  move(p: PointerInfo) {
    if (this.mode?.active) return this.mode.move(p);
    this.drafts.edit.move(p.world, p.shift, p.alt);
    const ids = pickAt(this.sp, p.world);
    this.cycle.update(ids);
    const part = this.cut?.part;
    this.cut = this.cutUnder(p);
    // Stavový řádek se při pohybu kurzoru nepřekresluje: řekne se mu to, jen když se nápověda změní.
    if (this.cut?.part !== part) this.s.changed();
    this.hover = this.cut?.cutId ?? ids[0] ?? null;
    this.auto = autoDimAt(this.sp, p.world)?.id ?? null;
  }

  up(p: PointerInfo) {
    const before = selectedIds(this.s);
    if (!this.mode?.active) return;
    this.mode.up(p);
    afterPick(this.s, before, false);
    this.cleanup();
  }

  private cleanup() {
    if (!this.mode?.active) this.mode = null;
  }

  /** Dvojklik: číslo kóty 2D (standard 2.21), označení v popisce, název podlaží. */
  dblclick(p: PointerInfo) {
    const dim = draftDimEdit(this.s, this.drafts.edit.underPointer());
    const toScreen = (q: Vec2) => this.sp.v.toScreen(q);
    if (dim) return openDimValueEdit(this.s, dim, toScreen, this.drafts.key);
    const mark = sectionMarkUnder(this.sp, this.drafts, p.world);
    if (!openMarkEdit(this.s, mark, toScreen, this.drafts.key)) renameLevelAt(this.sp, p.screen);
  }

  hoverId = () => (this.mode?.active ? null : this.hover);
  hoverTab = () => (this.mode?.active ? null : this.cycle.card);

  key(k: KeyInfo): boolean {
    if (this.mode?.active) {
      const used = this.mode.key?.(k) ?? false;
      this.cleanup();
      if (used) return true;
    }
    // Delete uprostřed posunu: posun končí a prvek se smaže; Backspace patří psanému číslu, prvek nesmaže.
    if (this.mode?.active && k.key === 'Backspace') return true;
    if (this.mode?.active && k.key === 'Delete') this.escape();
    return k.key === 'Tab' && this.cycle.next(k.shift);
  }

  escape(): boolean {
    this.cycle.reset();
    if (this.mode?.active) {
      this.mode.escape();
      this.mode = null;
      return true;
    }
    if (this.s.selection.empty) return false;
    this.s.selection.clear();
    return true;
  }

  look = () =>
    this.mode?.active
      ? null
      : [this.hover, this.cut?.part, this.auto, this.cycle.highlighted.join(), this.drafts.edit.rollover];

  tracker = () => (this.mode?.active ? (this.mode.tracker?.() ?? null) : null);

  overlay(): SectionOverlay {
    if (this.mode?.active) return this.mode.overlay();
    // Předvýběr: kandidát pod kurzorem (prvek ve skupině = celá skupina), po Tabu zvýrazněný kandidát.
    const lit = this.cycle.highlighted;
    const under = this.auto ?? this.hover;
    const hover = lit.length ? lit : under ? [under] : [];
    const marks = edgeGrips(this.sp).map((g) => edgeGripMark(this.sp, g));
    return { hover, prims: [...marks, ...beamEndMarks(this.sp)] };
  }
}
