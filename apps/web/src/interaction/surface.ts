// Plocha, nad kterou běží služba interakce (základ 20; standard ručního kreslení, část 5): půdorys nebo okno
// řezu. Plocha dodá výřez (převod souřadnic), vlastní kurzor, aktivní nástroj a to, co klávesy znamenají v její
// rovině (Home, Ctrl+A, šipky). Rozvod myši (controller.ts) a kláves (keyboard.ts) je pro všechny plochy jeden.
import { allWallGeometry, boundsOf, pushAll, viewDimensionLayouts, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { drawingPoints, foundationPoints } from '../render/drawing-points.ts';
import type { ChangeKind } from '../session/notify.ts';
import type { Session } from '../session/session.ts';
import { joinMarkerAt, toggleJoin } from './join-markers.ts';
import { boxPick } from './tools/select/box-pick.ts';
import type { PointerInfo, Tool, ToolId } from './types.ts';

export interface SurfaceCursor {
  readonly screen: Vec2;
  readonly world: Vec2;
  readonly inside: boolean;
}

export interface Surface {
  readonly viewport: Viewport;
  cursor: SurfaceCursor;
  /** Nástroj, který na ploše právě pracuje (podle zvoleného nástroje sezení). */
  readonly tool: Tool;
  /** Oznámení změny: stav sezení, nebo jen kurzor a náhled na ploše. */
  changed(kind: ChangeKind): void;
  /** Klik, který vyřídí plocha dřív než nástroj (značky napojení stěn); true = zpracováno. */
  press?(p: PointerInfo): boolean;
  /** Myš plochu opustila. */
  left?(): void;
  /** Začal nebo skončil posun výkresu (kurzor ručička). */
  panned?(): void;
  /** Umí plocha tento nástroj? Jinak ho klávesa nezapne. */
  offers(id: ToolId): boolean;
  /** Home / Z: přiblíží na vše, nebo jen na výběr. */
  zoomTo(onlySelection: boolean): void;
  /** Ctrl+A: vybere vše, co jde na ploše vybrat. */
  selectAll(): void;
  /** Šipky: posun na ploše (mm) jako vektor modelu; null = nejde. */
  nudge(v: Vec2): { x: number; y: number; z?: number } | null;
}

/** Co má být vidět: vybrané prvky (Z), nebo všechny stěny podlaží, bez nich celá kresba (Home). */
function planPoints(s: Session, onlySelection: boolean): Vec2[] {
  const geoms = [...allWallGeometry(s.model, s.storeyId).values()].filter(
    (g) => !onlySelection || s.selection.walls.includes(g.wallId),
  );
  const pts: Vec2[] = geoms.flatMap((g) => g.outlines.flat());
  // Ostatní vybrané prvky; bez výběru jen podlaží, kde žádná stěna není.
  const others = onlySelection ? s.selection.ids().filter((id) => !s.selection.walls.includes(id)) : null;
  if (others?.length || (!others && !pts.length)) pushAll(pts, drawingPoints(s, others && new Set(others)));
  return pts;
}

/** Přiblíží půdorys na celý obsah (Home; základy i s patkami mimo dům), nebo na vybrané prvky (Z); `covered` = pás px vpravo, který zakrývá okno. */
export function zoomPlan(s: Session, onlySelection: boolean, covered = 0) {
  const pts = (!onlySelection && foundationPoints(s)) || planPoints(s, onlySelection);
  zoomPoints(s, pts, covered);
}

/** Po otevření projektu: jako Home, ale vejdou se i řetězce kót kolem domu (zkušební stavby 1). */
export function zoomOpened(s: Session) {
  const view = s.model.views[s.viewId];
  const dims = view ? viewDimensionLayouts(s.model, view).flatMap(({ layout }) => layout.line) : [];
  const pts = foundationPoints(s) ?? planPoints(s, false);
  zoomPoints(s, [...pts, ...dims], 0);
}

function zoomPoints(s: Session, pts: readonly Vec2[], covered: number) {
  if (!pts.length) return;
  const b = boundsOf(pts);
  const free = Math.max(0.3, 1 - covered / s.viewport.width);
  s.viewport.zoomToBox(b.x0, b.y0, b.x0 + (b.x1 - b.x0) / free, b.y1);
}

/** Půdorys aktivního okna: výřez, kurzor i nástroj drží přímo sezení. */
export function planSurface(s: Session): Surface {
  return {
    get viewport() {
      return s.viewport;
    },
    get cursor() {
      return s.cursor;
    },
    set cursor(c) {
      s.cursor = c;
    },
    get tool() {
      return s.tool;
    },
    changed: (kind) => s.changed(kind),
    // Klik na značku napojení v rohu vybrané stěny přepne průběžnou stěnu (join-markers.ts).
    press(p) {
      const jm = p.button === 0 && !p.shift && !p.ctrl ? joinMarkerAt(s, p.screen) : null;
      if (jm) toggleJoin(s, jm);
      return !!jm;
    },
    offers: () => true,
    zoomTo: (onlySelection) => zoomPlan(s, onlySelection),
    // Stejné druhy jako rámeček (revize 50-5).
    selectAll: () => s.selection.setKinds(boxPick(s, null, false)),
    nudge: (v) => v,
  };
}
