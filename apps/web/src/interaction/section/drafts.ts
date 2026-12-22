// 2D kresba v okně řezu (základ 22, Revit Detail Lines): kresba patří řezu, kreslí i upravuje se stejnými motory
// jako v půdorysu a na papíře (DraftEngine, SurfaceEdit) a přichytává se společným přichytáváním řezu
// (space.ts). Souřadnice = výkres řezu (u, z).
import {
  boardLabelAt,
  draftGraphics,
  draftGrips,
  draftsAt,
  drawDraft,
  furnitureAtSection,
  isTagShape,
  viewScale,
  type DraftItem,
  type DraftShape,
  type Id,
  type Model,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import { DraftEngine } from '../tools/draft/draft-engine.ts';
import type { DraftToolKind } from '../tools/draft/draft-kinds.ts';
import { registerDimSurface } from '../tools/draft-edit/dim-surfaces.ts';
import { SurfaceEdit } from '../tools/draft-edit/surface.ts';
import type { SectionSpace } from './space.ts';

const PICK_PX = 5;
const GRIP_PX = 7;

export interface DraftGrip {
  readonly id: Id;
  readonly index: number;
  /** Posun úchytu od místa stisku (kolečko chycené mimo střed). */
  readonly offset?: Vec2;
}

export class SectionDrafts {
  /** Úpravy 2D kresby řezu (ED1) a zvýraznění čáry pod kurzorem: stejný motor jako půdorys a papír. */
  readonly edit: SurfaceEdit;

  constructor(private readonly sp: SectionSpace) {
    const { s } = sp;
    registerDimSurface(this.key, (p) => sp.v.toScreen(p));
    this.edit = new SurfaceEdit(s, () => ({
      s,
      owner: () => this.owner,
      px: (n) => sp.px(n),
      snap: (raw, from, shift, alt) => {
        const r = sp.snap(raw, { from, shift, alt });
        return { point: r.point, label: r.label || null };
      },
      pick: (p) => this.pickAt(p),
      owned: () => Object.keys(s.model.drafts).filter((id) => this.mine(s.model.drafts[id])),
      selected: () => this.selected(s.model).map((d) => d.id),
      textScale: () => (sp.sec ? viewScale(sp.sec) : 1),
    }));
  }

  /** Klíč plochy pro pole čísla a nabídku kóty 2D (dim-surfaces.ts). */
  get key(): string {
    return `section:${this.sp.sectionId}`;
  }

  private get owner() {
    return { kind: 'section' as const, sectionId: this.sp.sectionId };
  }

  private mine(d: DraftItem | undefined): boolean {
    return d?.owner.kind === 'section' && d.owner.sectionId === this.sp.sectionId;
  }

  /** Motor kreslení druhu `kind`: vlastník je řez, popiska převezme označení dílce pod hrotem. */
  engine(kind: DraftToolKind): DraftEngine {
    const { sp } = this;
    return new DraftEngine(
      {
        s: sp.s,
        owner: () => ({ sectionId: sp.sectionId }),
        px: (n) => sp.px(n),
        toScreen: (p) => sp.v.toScreen(p),
        // Hrot do volného předmětu = popiska nábytku; do skříně předvyplní text dílce (STAV-interier I1c, bod 4).
        labelLink: (tip) => {
          const id = furnitureAtSection(sp.s.model, sp.sectionId, tip);
          return id && sp.s.model.items[id] ? { elementId: id, fields: ['mark'] } : null;
        },
        labelText: (tip) => boardLabelAt(sp.s.model, sp.sectionId, tip)?.text ?? null,
        snap: (raw, from, _dir, shift, alt) => {
          const r = sp.snap(raw, { from, shift, alt });
          return { point: r.point, label: r.label || null, guides: [] };
        },
      },
      kind,
    );
  }

  /** Kresba řezu pod kurzorem. */
  pickAt(p: Vec2): Id | null {
    const { s, sec } = this.sp;
    return sec ? (draftsAt(s.model, sec, this.owner, p, this.sp.px(PICK_PX))[0]?.id ?? null) : null;
  }

  /** Vybraná kresba tohoto řezu v modelu `m`. */
  selected(m: Model): DraftItem[] {
    return this.sp.s.selection.drafts.flatMap((id) => {
      const d = m.drafts[id];
      return d && this.mine(d) ? [d] : [];
    });
  }

  /** Úchyt vybrané (nezamčené) kresby pod kurzorem. */
  gripAt(p: Vec2): DraftGrip | null {
    const tol = this.sp.px(GRIP_PX);
    for (const d of this.selected(this.sp.s.model)) {
      const near = (q: Vec2) => Math.hypot(q.x - p.x, q.y - p.y) <= tol;
      const index = d.locked ? -1 : draftGrips(d).findIndex(near);
      if (index >= 0) return { id: d.id, index };
    }
    return null;
  }

  /** Kolečko popisky nábytku se táhne rovnou, i chycené mimo střed (jako v půdorysu). */
  tagGrip(id: Id, p: Vec2): DraftGrip | null {
    const d = this.sp.s.model.drafts[id];
    if (!d || d.locked || !isTagShape(d.shape)) return null;
    const { elbow } = d.shape;
    return { id, index: 0, offset: { x: elbow.x - p.x, y: elbow.y - p.y } };
  }

  /** Primitiva kresby (vybraná kresba, náhled úprav). */
  prims(m: Model, d: DraftItem): readonly Primitive[] {
    const { sec } = this.sp;
    return sec ? drawDraft(m, d, draftGraphics(m, sec, d), sec.scale) : [];
  }

  /** Náhled rozkresleného tvaru perem a čarou z nastavení nástroje. */
  shapePrims(shape: DraftShape, look: Pick<DraftItem, 'pen' | 'lineType'>): readonly Primitive[] {
    return this.prims(this.sp.s.model, {
      id: 'náhled',
      owner: this.owner,
      shape,
      pen: look.pen,
      lineType: look.lineType,
      color: null,
      annotationLayerId: '',
      locked: false,
    });
  }
}
