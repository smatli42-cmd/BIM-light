// Nástroj Výběr (pravidla-interakce: Výběr; katalog kreslení 3–5; základ 25).
// Klik vybere, Shift přidá/ubere, tažení z prázdna = rámeček, tažení stěny = přesun výběru,
// uzel a líc vybrané stěny se táhnou hned, kóty se táhnou a čísla se mění kliknutím.
import { pickFace, selectableWallGeometry, type Id, type Vec2 } from '@bim-light/core';
import { rotateFurniture } from './item-ops.ts';
import { drainUnder } from './drain-ops.ts';
import { electroUnder, flipElectro } from './electro-ops.ts';
import { openingsUnderCursor, openingUnder, wallsUnder } from './under.ts';
import { afterPick, selectedIds, withGroupOrigin } from '../../../session/groups.ts';
import { editOnDouble } from '../../../session/group-actions.ts';
import { openPieceOnDouble } from '../../../session/assembly-add.ts';
import type { Session } from '../../../session/session.ts';
import { hitAt, type Hit } from '../../hits.ts';
import { openMarkEdit, planMarkUnder } from '../../label-mark.ts';
import type { Mode } from '../../mode.ts';
import { PlacingMode } from '../../placing.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../../types.ts';
import { itemFromTemp, PermDimDragMode, TempDimDragMode } from './dim-drag.ts';
import { BoxMode, PressWallMode } from './drag-modes.ts';
import { DimTextMode } from './dim-text-mode.ts';
import { dimMenu, edgeMenu, nodeMenu, openingMenu, tempMenu, wallMenu } from './menus.ts';
import { sideGripMode } from './taper-mode.ts';
import { PressOpeningMode } from './opening-modes.ts';
import { NodeMode } from './node-mode.ts';
import { edgePet, nodePet } from './pet.ts';
import { OffsetMode } from './wall-modes.ts';
import {
  isOpenArea,
  outlineUnder,
  pickOutline,
  PressOutlineMode,
  pressRoofLine,
  roofUnder,
} from './slab-modes.ts';
import { outlineGripMode, roomLeaderMenu } from './roof-modes.ts';
import { beamUnder, pressBeam } from './beam-modes.ts';
import { HoldSelectedMode, holdSelected } from './hold-selected.ts';
import { closeLevel, levelPress, nudgeLevel, withOpenLevel } from './level-ops.ts';
import { draftDimEdit, openDimMenu, openDimValueEdit } from '../draft-edit/dim-edit.ts';
import {
  faceOverlay,
  flatUnder,
  deleteFloorPick,
  pressFloorPart,
  pressRoom,
  roomFaceUnder,
  stampUnder,
} from './room-modes.ts';
import { withTileOrigin } from './tile-origin-mode.ts';
import { selectHint } from './select-hint.ts';
import { openSectionAt, sectionUnder, withSectionMarks } from './section-modes.ts';
import { openSelectedSettings } from '../../../session/frame-dialog.ts';
import { allUnder } from './plan-under.ts';
import { mirrorWindows, runWindowFlip } from './window-flip.ts';
import { boxOpOf } from './box-op.ts';
import { PickCycle } from '../../../session/pick-cycle.ts';
import { draftUnder, pressDraft } from './draft-modes.ts';
import { pressAnnotation } from './annotation-press.ts';
import { anyUnder, pressHit } from './press-hit.ts';
import { slabEdgePress } from './slab-edge-ops.ts';
import { pressCutout } from './cutout-mode.ts';

export class SelectTool implements Tool {
  readonly id = 'select';
  private mode: Mode | null = null;
  private hover: Id | null = null;
  /** Značka řezu nebo kóta pod kurzorem: klik ji vezme před prvky pod ní, předvýběr proto ukáže ji. */
  private mark: Id | null = null;
  private onLevel = false;
  /** Kandidáti pod kurzorem a Tab jako v Revitu (pravidla-interakce: Výběr – Tab). */
  private readonly cycle: PickCycle;
  /** Paleta, která se ukáže po kliku (ne tažení) na uzel nebo hranu (koncepce rozhraní 2 I). */
  private petOnClick: (() => void) | null = null;
  /** Spustí krok nástroje i z info boxu (navázat hranu desky na stěnu). */
  readonly setMode = (m: Mode | null) => (this.mode = m);

  /** Rozdělaný krok nástroje (panel podle něj zvýrazní dlaždici). */
  get running(): Mode | null {
    return this.mode?.active ? this.mode : null;
  }

  constructor(private readonly s: Session) {
    this.cycle = new PickCycle(s);
  }

  hint(): string {
    return this.mode?.active && this.mode.hint ? this.mode.hint : selectHint(this.s);
  }

  /** Klik vybere celou skupinu, Ctrl+klik přidá / ubere jako Shift (pravidla-interakce: Skupiny 1, 3). */
  down(p: PointerInfo) {
    const before = selectedIds(this.s);
    const q = p.ctrl && p.button === 0 ? { ...p, shift: true } : p;
    // Po Tabu klik vybere zvýrazněného kandidáta (skupinu nebo jeden prvek), Shift / Ctrl ho přidá.
    if (q.button === 0 && !this.mode?.active && this.cycle.click(q.shift)) {
      // Tah po Tabu táhne právě zvýrazněný (teď vybraný) prvek.
      this.mode = holdSelected(this.s, q, () => undefined);
      return this.s.changed();
    }
    this.press(q);
    afterPick(this.s, before, q.shift);
  }

  private press(p: PointerInfo, hold = true) {
    if (this.mode?.active && this.mode.down(p)) return this.cleanup();
    this.mode = null;
    this.petOnClick = null;
    this.s.pet = null;
    if (slabEdgePress(this.s, p, this.setMode)) return;
    if (p.button === 2) return this.context(p);
    if (p.button !== 0) return;
    const hit = pressHit(this.s, p, hold);
    const onLine = hit?.kind === 'temp-line' || hit?.kind === 'dim-line';
    if (hit && !onLine) return this.onHit(hit, p);
    if ((this.mode = pressAnnotation(this.s, p) ?? pressCutout(this.s, p, onLine) ?? null)) return;
    // Líc vybrané stěny má přednost před čárou kóty, která na něm začíná.
    const onFace = (face: 'ref' | 'opp', id: Id) => {
      this.mode = new OffsetMode(this.s, id, face, p, true);
      this.petOnClick = () => edgePet(this.s, id, face, p, this.setMode);
    };
    if (!p.shift && this.faceOfSelected(p, onFace)) return;
    // Čára míry začíná na hraně souseda (sklo sprchy): tah ji odsune, klik bez tahu vybere, co je pod ní.
    if (hit?.kind === 'temp-line' && anyUnder(this.s, p)) {
      const drag = new TempDimDragMode(this.s, hit.temp, false, p);
      this.mode = new HoldSelectedMode(p, drag, (up) => this.clickAt(p, up));
      return;
    }
    if (hit) return this.onHit(hit, p);
    if (this.pressLevel(p)) return;
    if (hold && (this.mode = holdSelected(this.s, p, (up) => this.clickAt(p, up)))) return;
    if (this.pressMark(p, 'electro', electroUnder) || this.pressMark(p, 'drain', drainUnder)) return;
    const op = openingUnder(this.s, p);
    const roof = pressRoofLine(this.s, p);
    if (roof !== undefined) return void (this.mode = roof);
    if (op && p.shift) return this.s.selection.toggle('openingIds', op);
    if (op) {
      if (!this.s.selection.openings.includes(op)) this.s.selection.only('openingIds', [op]);
      this.mode = new PressOpeningMode(this.s, op, p);
      return;
    }
    const beam = pressBeam(this.s, p);
    if (beam !== undefined) return void (this.mode = beam);
    const id = wallsUnder(this.s, p)[0];
    if (id && p.shift) return this.s.selection.toggle('wallIds', id);
    if (id) {
      if (!this.s.selection.walls.includes(id)) this.s.selection.only('wallIds', [id]);
      this.mode = new PressWallMode(this.s, id, p);
      return;
    }
    if (this.pressSlab(p, hold)) return;
    this.mode = pressDraft(this.s, p, true) ?? new BoxMode(this.s, p.screen, boxOpOf(p.shift, p.ctrl));
  }

  /** Plocha vybraného podhledu: klik otevře úroveň, tah posune otevřenou, jinak táhne rámeček výběru. */
  private pressLevel(p: PointerInfo): boolean {
    const level = levelPress(this.s, p, () => allUnder(this.s, p));
    if (!level) return false;
    const drag = level.drag ?? new BoxMode(this.s, p.screen, boxOpOf(p.shift, p.ctrl));
    this.mode = new HoldSelectedMode(p, drag, level.click);
    return true;
  }

  /** Značka elektra leží nad stěnou, vpusť nad deskou (malý cíl) – zkouší se před otvorem a stěnou (E2a). */
  private pressMark(
    p: PointerInfo,
    kind: 'electro' | 'drain',
    under: (s: Session, p: PointerInfo) => Id | null,
  ): boolean {
    const id = under(this.s, p);
    if (!id) return false;
    pickOutline(this.s, kind, id, p.shift);
    if (!p.shift) this.mode = new PressOutlineMode(this.s, kind, id, p);
    return true;
  }

  /** Puštění bez tahu nad vybraným prvkem: obyčejný klik v místě stisku. */
  private clickAt(start: PointerInfo, up: PointerInfo) {
    this.press(start, false);
    if (this.mode?.active) this.mode.up(up);
  }

  /** Popisek místnosti, deska, otvor, nábytek (až po stěnách): Shift přidá, klik vybere, tažení posune. */
  private pressSlab(p: PointerInfo, hold: boolean): boolean {
    const hit = outlineUnder(this.s, p);
    // Místnost jen za popisku; líc stěny ve vybrané místnosti, když pod kurzorem není jiný prvek.
    const room = stampUnder(this.s, p) ?? (hit ? null : roomFaceUnder(this.s, p));
    if (room) return ((this.mode = pressRoom(this.s, room, p)), true);
    // Díl podlahy vybrané místnosti (D3b) má přednost jen před deskou pod podlahou (nábytek, schodiště ne).
    if ((!hit || hit.kind === 'slab') && pressFloorPart(this.s, p)) return true;
    if (!hit) return false;
    // Plocha nevybrané desky nebo střechy je pro tah prázdné místo (pravidla-interakce, Výběr): táhne rámeček.
    if (hold && isOpenArea(this.s, hit, p)) {
      const box = new BoxMode(this.s, p.screen, boxOpOf(p.shift, p.ctrl));
      this.mode = new HoldSelectedMode(p, box, (up) => this.clickAt(p, up));
      return true;
    }
    pickOutline(this.s, hit.kind, hit.id, p.shift);
    if (!p.shift) this.mode = new PressOutlineMode(this.s, hit.kind, hit.id, p);
    return true;
  }

  private onHit(hit: Hit, p: PointerInfo) {
    const s = this.s;
    if (hit.kind === 'pin') this.mode = new PlacingMode(s, [itemFromTemp(hit.temp)], p.world);
    else if (hit.kind === 'lock')
      s.run('dimension.setLocked', { dimensionId: hit.dim.id, locked: !hit.dim.locked });
    else if (hit.kind === 'len-end') s.lenEnd = s.lenEnd === 'end' ? 'start' : 'end';
    else if (hit.kind === 'slab-vertex') this.mode = outlineGripMode(s, hit.grip, p);
    else if (hit.kind === 'window-flip') runWindowFlip(s, hit.grip);
    else if (hit.kind === 'grip') {
      const { end: e, wallId: id } = hit.grip;
      if (e === 'flip') s.run('wall.flipSide', { wallIds: [id] });
      else if (e === 'mid' || e === 'thick-start' || e === 'thick-end') this.mode = sideGripMode(s, id, e, p);
      else {
        this.mode = new NodeMode(s, id, e, p, true);
        this.petOnClick = () => nodePet(s, id, e, this.setMode);
      }
    } else if (hit.kind === 'temp-text' || hit.kind === 'temp-line')
      this.mode = new TempDimDragMode(s, hit.temp, hit.kind === 'temp-text', p);
    else if (hit.kind === 'dim-text' && s.selection.dims.includes(hit.dim.id))
      this.mode = new DimTextMode(s, hit.dim, p);
    else if (hit.kind === 'dim-text' || hit.kind === 'dim-line')
      this.mode = new PermDimDragMode(s, hit.dim, hit.kind === 'dim-text', p);
  }

  /** Líc jediné vybrané stěny pod kurzorem (do 7 px). */
  private faceOfSelected(p: PointerInfo, then: (face: 'ref' | 'opp', id: Id) => void): boolean {
    const id = this.s.selection.single;
    if (!id) return false;
    const g = selectableWallGeometry(this.s.model, this.s.view).filter((x) => x.wallId === id);
    const f = pickFace(g, p.world, this.s.viewport.px(7));
    if (!f || (f.face !== 'ref' && f.face !== 'opp')) return false;
    then(f.face, id);
    return true;
  }

  private context(p: PointerInfo) {
    const s = this.s;
    const hit = hitAt(s, p.screen);
    // Kóta 2D: změnit rozměr, přepsat text (vědomá volba), vrátit skutečnou hodnotu (standard 2.21).
    const d2 = draftDimEdit(s, this.hover);
    if (d2) return openDimMenu(s, d2, p.screen);
    if (hit && (hit.kind === 'dim-text' || hit.kind === 'dim-line' || hit.kind === 'lock')) {
      if (!s.selection.dims.includes(hit.dim.id)) s.selection.only('dimensionIds', [hit.dim.id]);
      return dimMenu(s, hit.dim, p.screen);
    }
    if (hit?.kind === 'slab-vertex' && roomLeaderMenu(s, hit.grip, p.screen)) return;
    if (hit?.kind === 'grip' && (hit.grip.end === 'start' || hit.grip.end === 'end'))
      return nodeMenu(s, hit.grip.wallId, hit.grip.end, p.screen);
    if (this.faceOfSelected(p, (face, id) => edgeMenu(s, id, face, p, (m) => (this.mode = m)))) return;
    // Otvor vybraný přes Tab zůstane, i když nad ním leží okno.
    const op = openingsUnderCursor(s, p).find((x) => s.selection.openings.includes(x)) ?? openingUnder(s, p);
    if (op) {
      if (!s.selection.openings.includes(op)) s.selection.only('openingIds', [op]);
      return openingMenu(s, op, p.screen);
    }
    const id = wallsUnder(this.s, p)[0];
    if (!id) return tempMenu(s, p.screen);
    if (!s.selection.walls.includes(id)) s.selection.only('wallIds', [id]);
    wallMenu(s, id, p.screen);
  }

  move(p: PointerInfo) {
    if (this.mode?.active) return this.mode.move(p);
    this.mark = this.s.screen.isolate ? null : sectionUnder(this.s, p);
    // Čáru řezu bere klik první, Tab z ní přejde na prvek pod ní.
    const under = allUnder(this.s, p);
    this.cycle.update([...(this.mark ? [this.mark] : []), ...under]);
    this.mark ??= dimUnder(this.s, p);
    this.hover =
      this.mark ??
      electroUnder(this.s, p) ??
      openingUnder(this.s, p) ??
      roofUnder(this.s, p, true) ??
      beamUnder(this.s, p) ??
      wallsUnder(this.s, p)[0] ??
      draftUnder(this.s, p, true) ??
      flatUnder(this.s, p);
    // Klik patří úrovni vybraného podhledu, deska ani místnost pod ní se nezvýrazní.
    this.onLevel = !!levelPress(this.s, { ...p, button: 0 }, () => under);
    if (this.onLevel) this.hover = null;
  }

  up(p: PointerInfo) {
    const before = selectedIds(this.s);
    if (this.mode?.active) this.mode.up(p);
    afterPick(this.s, before, false);
    this.cleanup();
    // Klik bez tažení: režim běží dál a u uzlu / hrany se ukáže paleta.
    if (this.mode?.active && this.petOnClick) this.petOnClick();
    this.petOnClick = null;
  }

  private cleanup() {
    if (this.mode && !this.mode.active) this.mode = null;
    if (!this.mode) this.s.pet = null;
  }

  /** Dvojklik na značku řezu otevře řez (Revit), na střechu / trám krovu okno nastavení krovu. */
  dblclick(p: PointerInfo) {
    if (this.mode?.active && this.mode.dblclick) {
      this.mode.dblclick();
      return this.cleanup();
    }
    // Kóta 2D: pole s číslem u textu, Enter = Hodnota kóty (standard ručního kreslení 2.21).
    const dim = draftDimEdit(this.s, this.hover);
    const toScreen = (q: Vec2) => this.s.viewport.toScreen(q);
    if (dim) return openDimValueEdit(this.s, dim, toScreen);
    // Označení v popisce prvku se přepíše rovnou (návrh editoru popisek 4, P5).
    if (openMarkEdit(this.s, planMarkUnder(this.s, p), toScreen)) return;
    if (editOnDouble(this.s, this.hover) || openPieceOnDouble(this.s, this.hover)) return;
    if (!openSectionAt(this.s, p)) openSelectedSettings(this.s);
  }

  hoverId(): Id | null {
    return this.mode?.active ? null : this.hover;
  }
  hoverTab = () => (this.mode?.active ? null : this.cycle.card);

  key(k: KeyInfo): boolean {
    if (this.mode?.active && this.mode.key?.(k)) return true;
    // Delete uprostřed posunu: posun končí a prvek se smaže; Backspace patří psanému číslu, prvek nesmaže.
    if (this.mode?.active && k.key === 'Backspace') return true;
    if (this.mode?.active && k.key === 'Delete') this.escape();
    const s = this.s;
    if (k.key === 'Tab') return this.cycle.next(k.shift);
    if (nudgeLevel(s, k)) return true;
    if ((k.key === 'Delete' || k.key === 'Backspace') && deleteFloorPick(s)) return true;
    if (k.key === ' ' && s.selection.walls.length) {
      s.run('wall.flipSide', { wallIds: s.selection.walls });
      return true;
    }
    return k.key === ' ' && (flipElectro(s) || rotateFurniture(s) || mirrorWindows(s));
  }

  escape(): boolean {
    this.cycle.reset();
    if (this.mode?.active) {
      this.mode.escape();
      this.mode = null;
      this.s.pet = null;
      return true;
    }
    if (closeLevel(this.s)) return true;
    if (!this.s.selection.empty) {
      this.s.selection.clear();
      return true;
    }
    return false;
  }

  overlay(): Overlay {
    if (this.mode?.active) return this.mode.overlay();
    // Předvýběr: kandidát pod kurzorem (prvek ve skupině = celá skupina), po Tabu zvýrazněný kandidát.
    const lit = this.cycle.tabbed
      ? this.cycle.highlighted
      : this.mark
        ? [this.mark]
        : this.onLevel
          ? []
          : this.cycle.highlighted;
    const hover = lit.length ? lit : this.hover ? [this.hover] : [];
    const o = withGroupOrigin(this.s, { ...faceOverlay(this.s), ...(hover.length && { hover }) });
    return withSectionMarks(this.s, withTileOrigin(this.s, withOpenLevel(this.s, o)));
  }

  tracker(): readonly TrackerField[] | null {
    return this.mode?.active ? (this.mode.tracker?.() ?? null) : null;
  }
}

/** Kóta pod kurzorem (číslo nebo čára) – zvýrazní se před klikem jako čáry (standard 2.14). */
function dimUnder(s: Session, p: PointerInfo): Id | null {
  const h = hitAt(s, p.screen);
  return h && (h.kind === 'dim-text' || h.kind === 'dim-line') ? h.dim.id : null;
}
