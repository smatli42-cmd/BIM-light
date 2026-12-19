// Výběr bodu v rovině plochy (standard-rucni-kresleni 2.3, 2.11; připomínka uživatele k A5d 4): společný kus
// služby interakce pro nástroje, které klikají body mimo půdorys (Kóta v editoru sestavy). Plocha dodá jen
// přichycení (hostitel – co je na ploše); služba drží bod pod myší, Alt = bez přichycení, a dá stejný bod
// pro značku přichycení, živý náhled i klik – co se ukáže, to se klikne. Bez DOM.
import type { Vec2 } from '@bim-light/core';
import type { PlaneDragStep } from './plane-drag.ts';

export interface PlanePickHost {
  /** Bod plochy (mm) přichycený k tomu, co na ploše je; `free` = bez přichycení. */
  snap(at: Vec2, free: boolean): PlaneDragStep;
}

export class PlanePick {
  private cur: PlaneDragStep | null = null;

  constructor(private readonly host: PlanePickHost) {}

  /** Pohyb myši: bod plochy (mm); `alt` = bez přichycení. */
  move(at: Vec2, alt: boolean): PlaneDragStep {
    this.cur = this.host.snap(at, alt);
    return this.cur;
  }

  /** Klik: bod přichycený stejně jako náhled (bez pohybu před klikem se přichytí teď). */
  click(at: Vec2, alt: boolean): Vec2 {
    return this.move(at, alt).at;
  }

  /** Myš opustila plochu. */
  leave() {
    this.cur = null;
  }

  /** Bod pod myší a popisek přichycení pro kresbu; null = myš mimo plochu. */
  view(): PlaneDragStep | null {
    return this.cur;
  }
}
