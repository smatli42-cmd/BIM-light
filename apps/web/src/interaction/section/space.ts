// Rovina okna řezu nebo pohledu pro službu interakce (základ 20): výřez, řez a jedno přichytávání pro všechny
// nástroje a úchopy – hrany řezaných prvků, osy trámů, úrovně a 2D kresba řezu (jádro resolveSectionSnap).
// Volby platí stejně jako v půdorysu: Alt vypne, F3 body prvků, F8 / Shift ortho, F10 polární kroky 15°, sada
// úchopů. Souřadnice bodu = výkres řezu (x = u po čáře řezu, y = výška z).
import {
  resolveSectionSnap,
  sectionDraftEdges,
  sectionMoveVector,
  sectionSnapEdges,
  type Id,
  type Model,
  type Section,
  type SectionSnapEdge,
  type SectionSnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { objectSnapOn, osnapOption } from '../../session/osnap.ts';
import { directionReach } from '../../session/direction-reach.ts';
import { SNAP_PX, type Session } from '../../session/session.ts';
import type { Overlay } from '../types.ts';

/** Krok polárního sledování (standard ručního kreslení 2.2). */
const POLAR_STEP = 15;

export interface SectionSnapAsk {
  /** Bod, od kterého se drží směr (ortho, polární kroky). */
  readonly from?: Vec2 | null;
  readonly shift?: boolean;
  readonly alt?: boolean;
  /** Prvek, ke kterému se nepřichytává (tažený trám, tažená čára). */
  readonly exclude?: Id;
}

export class SectionSpace {
  private edges: { model: Model; list: SectionSnapEdge[] } | null = null;

  constructor(
    readonly s: Session,
    readonly sectionId: Id,
    readonly v: Viewport,
  ) {}

  /** Řez v modelu; smazaný řez = undefined (okno se zavírá). */
  get sec(): Section | undefined {
    return this.s.model.sections[this.sectionId];
  }

  px(n: number): number {
    return this.v.px(n);
  }

  private snapEdges(sec: Section): SectionSnapEdge[] {
    const model = this.s.model;
    if (this.edges?.model !== model)
      this.edges = {
        model,
        list: [...sectionSnapEdges(model, sec), ...sectionDraftEdges(model, this.sectionId)],
      };
    return this.edges.list;
  }

  /** Přichytí bod výkresu řezu. */
  snap(raw: Vec2, o: SectionSnapAsk = {}): SectionSnapResult {
    const { s, sec } = this;
    if (!sec || o.alt) return { point: raw, label: '', snapped: false };
    return resolveSectionSnap(objectSnapOn(s) ? this.snapEdges(sec) : [], raw, this.px(SNAP_PX), {
      from: o.from ?? null,
      ortho: !!o.shift !== s.screen.ortho,
      ...(o.exclude && { exclude: o.exclude }),
      ...(s.screen.polar && { angleStep: POLAR_STEP }),
      directionReach: directionReach(s.typed, this.px(1)),
      ...osnapOption(s),
    });
  }

  /** Posun na výkrese řezu jako vektor modelu (po čáře řezu a svisle, kolmo k řezu nic). */
  vector(from: Vec2, to: Vec2): { x: number; y: number; z: number } {
    return this.sec ? sectionMoveVector(this.s.model, this.sec, from, to) : { x: 0, y: 0, z: 0 };
  }
}

/** Značka bodu pod kurzorem: přichycení s popisem jako v půdorysu, volný bod křížkem. */
export function snapMark(at: Vec2 | null, r: SectionSnapResult | null): Pick<Overlay, 'snap' | 'markers'> {
  if (!at) return {};
  return r?.label ? { snap: { point: at, label: r.label } } : { markers: [at] };
}
