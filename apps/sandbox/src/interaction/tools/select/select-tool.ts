// Nástroj Výběr (pravidla-interakce: Výběr; katalog kreslení 3–5; základ 25).
// Klik vybere, Shift přidá/ubere, tažení z prázdna = rámeček, tažení stěny = přesun výběru,
// uzel a líc vybrané stěny se táhnou hned, kóty se táhnou a čísla se mění kliknutím.
import { pickFace, selectableWallGeometry, type Id } from '@bim-light/core';
import { openingUnder, wallsUnder } from './under.ts';
import { afterPick, selectedIds, withGroupOrigin } from '../../../session/groups.ts';
import { editOnDouble } from '../../../session/group-actions.ts';
import type { Session } from '../../../session/session.ts';
import { hitAt, type Hit } from '../../hits.ts';
import type { Mode } from '../../mode.ts';
import { PlacingMode } from '../../placing.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../../types.ts';
import { itemFromTemp, PermDimDragMode, TempDimDragMode } from './dim-drag.ts';
import { BoxMode, PressWallMode } from './drag-modes.ts';
import { DimTextMode } from './dim-text-mode.ts';
import { dimMenu, edgeMenu, nodeMenu, openingMenu, tempMenu, wallMenu } from './menus.ts';
import { CurveMode } from './curve-mode.ts';
import { PressOpeningMode } from './opening-modes.ts';
import { NodeMode } from './node-mode.ts';
import { edgePet, nodePet } from './pet.ts';
import { OffsetMode } from './wall-modes.ts';
import { outlineUnder, pickOutline, PressOutlineMode, pressRoofLine, roofUnder } from './slab-modes.ts';
import { outlineGripMode, roomLeaderMenu } from './roof-modes.ts';
import { beamUnder, pressBeam } from './beam-modes.ts';
import { pressWindowTag } from './window-tag-mode.ts';
import { faceOverlay, flatUnder, pressRoom, roomUnder, stampUnder } from './room-modes.ts';
import { pressTileOrigin, withTileOrigin } from './tile-origin-mode.ts';
import { openSectionAt, pressSection, withSectionMarks } from './section-modes.ts';
import { openSelectedSettings } from '../../../session/frame-dialog.ts';
import { allUnder } from './plan-under.ts';
import { PickCycle } from '../../../session/pick-cycle.ts';
import { pressPlanLevel } from './plan-level-modes.ts';

export class SelectTool implements Tool {
  readonly id = 'select';
  private mode: Mode | null = null;
  private hover: Id | null = null;
  /** Kandidáti pod kurzorem a Tab jako v Revitu (pravidla-interakce: Výběr – Tab). */
  private readonly cycle: PickCycle;
  /** Paleta, která se ukáže po kliku (ne tažení) na uzel nebo hranu (koncepce rozhraní 2 I). */
  private petOnClick: (() => void) | null = null;
  private readonly setMode = (m: Mode | null) => (this.mode = m);

  constructor(private readonly s: Session) {
    this.cycle = new PickCycle(s);
  }

  hint(): string {
    if (this.mode?.active && this.mode.hint) return this.mode.hint;
    if (this.s.selection.singleOpening)
      return 'Táhni otvor po stěně nebo na jinou stěnu; klik na číslo kóty ho posune. Del smaže.';
    if (this.s.selection.single)
      return 'Táhni uzel nebo líc; klik na číslo kóty změní hodnotu; kolečko = trvalá kóta. Mezerník přehodí stranu.';
    return 'Klikni na stěnu, Shift přidá. Tažení zleva = celé, zprava = i protnuté. Ctrl+A vše, Del smaže.';
  }

  /** Klik vybere celou skupinu, Ctrl+klik přidá / ubere jako Shift (pravidla-interakce: Skupiny 1, 3). */
  down(p: PointerInfo) {
    const before = selectedIds(this.s);
    const q = p.ctrl && p.button === 0 ? { ...p, shift: true } : p;
    // Po Tabu klik vybere zvýrazněného kandidáta (skupinu nebo jeden prvek), Shift / Ctrl ho přidá.
    if (q.button === 0 && !this.mode?.active && this.cycle.click(q.shift)) return this.s.changed();
    this.press(q);
    afterPick(this.s, before, q.shift);
  }

  private press(p: PointerInfo) {
    if (this.mode?.active && this.mode.down(p)) return this.cleanup();
    this.mode = null;
    this.petOnClick = null;
    this.s.pet = null;
    if (p.button === 2) return this.context(p);
    if (p.button !== 0) return;
    const hit = hitAt(this.s, p.screen);
    const onLine = hit?.kind === 'temp-line' || hit?.kind === 'dim-line';
    if (hit && !onLine) return this.onHit(hit, p);
    const first = pressTileOrigin(this.s, p) ?? pressSection(this.s, p) ?? pressPlanLevel(this.s, p);
    if ((this.mode = first ?? pressWindowTag(this.s, p))) return;
    // Líc vybrané stěny má přednost před čárou kóty, která na něm začíná.
    const onFace = (face: 'ref' | 'opp', id: Id) => {
      this.mode = new OffsetMode(this.s, id, face, p, true);
      this.petOnClick = () => edgePet(this.s, id, face, p, this.setMode);
    };
    if (this.faceOfSelected(p, onFace)) return;
    if (hit) return this.onHit(hit, p);
    const op = openingUnder(this.s, p);
    const roof = pressRoofLine(this.s, p);
    if (roof !== undefined) return void (this.mode = roof);
    if (op && p.shift) return this.s.selection.toggleOpening(op);
    if (op) {
      if (!this.s.selection.openings.includes(op)) this.s.selection.set([], [], [op]);
      this.mode = new PressOpeningMode(this.s, op, p);
      return;
    }
    const beam = pressBeam(this.s, p);
    if (beam !== undefined) return void (this.mode = beam);
    const id = wallsUnder(this.s, p)[0];
    if (id && p.shift) return this.s.selection.toggleWall(id);
    if (id) {
      if (!this.s.selection.walls.includes(id)) this.s.selection.set([id]);
      this.mode = new PressWallMode(this.s, id, p);
      return;
    }
    if (this.pressSlab(p)) return;
    this.mode = new BoxMode(this.s, p.screen, p.shift);
  }

  /** Razítko, otvor v desce, místnost, deska (až po stěnách): Shift přidá, klik vybere, tažení posune. */
  private pressSlab(p: PointerInfo): boolean {
    const hit = outlineUnder(this.s, p);
    const room = stampUnder(this.s, p) ?? (hit?.kind === 'hole' ? null : roomUnder(this.s, p));
    if (room) return ((this.mode = pressRoom(this.s, room, p)), true);
    if (!hit) return false;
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
    else if (hit.kind === 'grip') {
      const { end: e, wallId: id } = hit.grip;
      if (e === 'flip') s.run('wall.flipSide', { wallIds: [id] });
      else if (e === 'mid') this.mode = new CurveMode(s, id, p, true);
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
    if (hit && (hit.kind === 'dim-text' || hit.kind === 'dim-line' || hit.kind === 'lock')) {
      if (!s.selection.dims.includes(hit.dim.id)) s.selection.set([], [hit.dim.id]);
      return dimMenu(s, hit.dim, p.screen);
    }
    if (hit?.kind === 'slab-vertex' && roomLeaderMenu(s, hit.grip, p.screen)) return;
    if (hit?.kind === 'grip' && hit.grip.end !== 'mid' && hit.grip.end !== 'flip')
      return nodeMenu(s, hit.grip.wallId, hit.grip.end, p.screen);
    if (this.faceOfSelected(p, (face, id) => edgeMenu(s, id, face, p, (m) => (this.mode = m)))) return;
    const op = openingUnder(this.s, p);
    if (op) {
      if (!s.selection.openings.includes(op)) s.selection.set([], [], [op]);
      return openingMenu(s, op, p.screen);
    }
    const id = wallsUnder(this.s, p)[0];
    if (!id) return tempMenu(s, p.screen);
    if (!s.selection.walls.includes(id)) s.selection.set([id]);
    wallMenu(s, id, p.screen);
  }

  move(p: PointerInfo) {
    if (this.mode?.active) return this.mode.move(p);
    this.cycle.update(allUnder(this.s, p));
    this.hover =
      openingUnder(this.s, p) ??
      roofUnder(this.s, p, true) ??
      beamUnder(this.s, p) ??
      wallsUnder(this.s, p)[0] ??
      flatUnder(this.s, p);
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
    if (editOnDouble(this.s, this.hover)) return;
    if (!openSectionAt(this.s, p)) openSelectedSettings(this.s);
  }

  hoverId(): Id | null {
    return this.mode?.active ? null : this.hover;
  }
  hoverTab = () => (this.mode?.active ? null : this.cycle.card);

  key(k: KeyInfo): boolean {
    if (this.mode?.active && this.mode.key?.(k)) return true;
    const s = this.s;
    if (k.key === 'Tab') return this.cycle.next(k.shift);
    if (k.key === ' ' && s.selection.walls.length) {
      s.run('wall.flipSide', { wallIds: s.selection.walls });
      return true;
    }
    return false;
  }

  escape(): boolean {
    this.cycle.reset();
    if (this.mode?.active) {
      this.mode.escape();
      this.mode = null;
      this.s.pet = null;
      return true;
    }
    if (!this.s.selection.empty) {
      this.s.selection.clear();
      return true;
    }
    return false;
  }

  overlay(): Overlay {
    if (this.mode?.active) return this.mode.overlay();
    // Předvýběr: kandidát pod kurzorem (prvek ve skupině = celá skupina), po Tabu zvýrazněný kandidát.
    const lit = this.cycle.highlighted;
    const hover = lit.length ? lit : this.hover ? [this.hover] : [];
    const o = withGroupOrigin(this.s, { ...faceOverlay(this.s), ...(hover.length && { hover }) });
    return withSectionMarks(this.s, withTileOrigin(this.s, o));
  }

  tracker(): readonly TrackerField[] | null {
    return this.mode?.active ? (this.mode.tracker?.() ?? null) : null;
  }
}
