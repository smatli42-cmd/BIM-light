// Okno Situace jako plocha služby interakce (základ 20): vlastní výřez v souřadnicích situace (sever nahoře), výběr
// s tažením čísel a kreslení přípojek. Kreslicí nástroje půdorysu tu nepracují.
import {
  numberSizes,
  siteFrame,
  siteGraphics,
  siteHouse,
  planFrame,
  type Id,
  type PlanBox,
  type View,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { ChangeKind } from '../../session/notify.ts';
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import type { Surface, SurfaceCursor } from '../surface.ts';
import type { ToolId } from '../types.ts';
import { SiteTool } from './tool.ts';
import { UtilityTool } from './utility-tool.ts';

/** Přiblížení širších vztahů C.1 (780 m) na běžnou obrazovku. */
const MIN_ZOOM = 0.0002;
/** Nejmenší výška čísla parcely na obrazovce (px); na papíře platí mm ze stylu. */
const READABLE_PX = 7.5;
/** Zvětšení textů roste po krocích, ať se kresba při přiblížení nesestavuje pořád znovu. */
const STEP = 1.15;

export class SiteSurface implements Surface {
  cursor: SurfaceCursor = { screen: { x: 0, y: 0 }, world: { x: 0, y: 0 }, inside: false };
  readonly select: SiteTool;
  readonly draw: UtilityTool;

  constructor(
    readonly s: Session,
    readonly viewId: Id,
    readonly viewport: Viewport,
    private readonly repaint: () => void,
  ) {
    viewport.min = MIN_ZOOM;
    this.select = new SiteTool(
      s,
      () => this.view,
      () => this.textScale,
      viewport,
    );
    this.draw = new UtilityTool(s, () => this.view, viewport);
  }

  get tool(): SiteTool | UtilityTool {
    return siteUi(this.s).drawIn === this.viewId ? this.draw.current(siteUi(this.s).drawNo) : this.select;
  }

  get view(): View | null {
    return this.s.model.views[this.viewId] ?? null;
  }

  /** Kolikrát zvětšit čísla a popis stavby, aby šly z tohoto přiblížení přečíst (1 = jako na papíře). */
  get textScale(): number {
    const v = this.view;
    if (!v) return 1;
    const px = numberSizes(siteGraphics(this.s.model, v)).normal * v.scale * this.viewport.s;
    return px >= READABLE_PX ? 1 : STEP ** Math.ceil(Math.log(READABLE_PX / px) / Math.log(STEP));
  }

  changed(kind: ChangeKind) {
    if (kind === 'state') this.s.changed();
    else this.repaint();
  }

  panned() {
    this.repaint();
  }

  offers = (id: ToolId): boolean => id === 'select';

  /** Celý výřez situace, nebo jen stavba. */
  zoomTo(onlyHouse: boolean) {
    const v = this.view;
    const house = siteHouse(this.s.model, planFrame(this.s.model.project.georef, v?.sitePlan))?.box;
    const b = (onlyHouse && house) || (v && siteFrame(this.s.model, v));
    if (b) this.fit(b, onlyHouse ? 80 : 0);
  }

  private fit({ min, max }: PlanBox, margin: number) {
    this.viewport.zoomToBox(min.x, min.y, max.x, max.y, margin);
  }

  selectAll() {}
  nudge = () => null;
}

const attached = new WeakMap<Session, Map<number, SiteSurface>>();

/** Přihlásí plochu okna `index` (nápověda a přiblížení ve spodní liště); vrací odhlášení. */
export function attachSite(s: Session, index: number, surface: SiteSurface): () => void {
  const of = attached.get(s) ?? new Map<number, SiteSurface>();
  attached.set(s, of.set(index, surface));
  return () => void (of.get(index) === surface && of.delete(index));
}

/** Plocha situace v aktivním okně, nebo null. */
export const activeSite = (s: Session): SiteSurface | null => attached.get(s)?.get(s.active) ?? null;
