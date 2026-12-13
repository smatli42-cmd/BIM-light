// Kóty v editoru razítka (pokyn uživatele 2026-12-13, Revit – kóty v rodině razítka): nástroj Kóta = klik na
// bod kresby nebo okraj razítka, klik na druhý, třetí klik umístí kótovací čáru (vodorovná / svislá podle
// polohy bodů, u okraje podle okraje). Ve výběru klik na kótu ji vybere, Delete smaže, dvojklik změní číslo
// (titleBlock.setDimValue posune navázanou kresbu). Kresba kót je z jádra (drawBlockDims).
import {
  blockDimPoints,
  blockDimValue,
  draftGrips,
  edgeFitsAxis,
  paperDrafts,
  type BlockDim,
  type BlockDimRef,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { PaperViewport } from './sheet-render.ts';

type Pick = { ref: BlockDimRef; at: Vec2 };
type Axis = 'x' | 'y';

const distToSeg = (p: Vec2, a: Vec2, b: Vec2) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

export class BlockDims {
  /** Vybrané body nástroje Kóta (0–2) a poloha kurzoru. */
  picks: Pick[] = [];
  cur: Vec2 | null = null;
  /** Vybraná kóta (výběr). */
  selected: string | null = null;

  constructor(
    private readonly s: Session,
    private readonly blockId: string,
    private readonly v: PaperViewport,
  ) {}

  private get block() {
    return this.s.model.titleBlocks[this.blockId];
  }

  /** Bod kresby razítka, nebo okraj razítka pod kurzorem. */
  pickAt(p: Vec2): Pick | null {
    const tol = this.v.px(7);
    for (const d of paperDrafts(this.s.model, 'titleBlock', this.blockId)) {
      const vertex = draftGrips(d).findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) <= tol);
      const at = draftGrips(d)[vertex];
      if (at) return { ref: { kind: 'draft', draftId: d.id, vertex }, at };
    }
    const b = this.block;
    if (!b) return null;
    const near = (v: number, to: number) => Math.abs(v - to) <= tol;
    if (near(p.x, 0)) return { ref: { kind: 'edge', side: 'left' }, at: { x: 0, y: p.y } };
    if (near(p.x, b.width)) return { ref: { kind: 'edge', side: 'right' }, at: { x: b.width, y: p.y } };
    if (near(p.y, 0)) return { ref: { kind: 'edge', side: 'bottom' }, at: { x: p.x, y: 0 } };
    if (near(p.y, b.height)) return { ref: { kind: 'edge', side: 'top' }, at: { x: p.x, y: b.height } };
    return null;
  }

  /** Osa kóty: okraj ji určí, jinak větší rozdíl souřadnic obou bodů. */
  private axis(a: Pick, b: Pick): Axis {
    for (const r of [a.ref, b.ref]) if (r.kind === 'edge') return edgeFitsAxis(r.side, 'x') ? 'x' : 'y';
    return Math.abs(b.at.x - a.at.x) >= Math.abs(b.at.y - a.at.y) ? 'x' : 'y';
  }

  /** Kóta, kterou by umístil další klik (náhled). */
  draft(): Omit<BlockDim, 'id'> | null {
    const [a, b] = this.picks;
    if (!a || !b || !this.cur) return null;
    const axis = this.axis(a, b);
    return {
      orientation: axis === 'x' ? 'horizontal' : 'vertical',
      a: a.ref,
      b: b.ref,
      offset: Math.round((axis === 'x' ? this.cur.y : this.cur.x) * 10) / 10,
    };
  }

  /** Klik nástroje Kóta. */
  down(p: Vec2) {
    const d = this.draft();
    if (d) {
      this.s.run('titleBlock.addDim', { titleBlockId: this.blockId, ...d });
      this.picks = [];
      return;
    }
    const hit = this.pickAt(p);
    if (hit) this.picks.push(hit);
  }

  move(p: Vec2) {
    this.cur = p;
  }

  escape(): boolean {
    if (!this.picks.length) return false;
    this.picks = [];
    return true;
  }

  /** Kóta pod kurzorem (výběr). */
  hit(p: Vec2): BlockDim | null {
    const b = this.block;
    if (!b) return null;
    for (const d of Object.values(b.dims ?? {})) {
      const pts = blockDimPoints(this.s.model, b, d);
      if (pts && distToSeg(p, pts[0], pts[1]) <= this.v.px(6)) return d;
    }
    return null;
  }

  /** Rozměr kóty v mm (číslo pro úpravu). */
  value(id: string): number | null {
    const b = this.block;
    const d = b?.dims?.[id];
    return b && d ? blockDimValue(this.s.model, b, d) : null;
  }

  /** Bod na kótovací čáře pro pole úpravy čísla (mm razítka). */
  mid(id: string): Vec2 | null {
    const b = this.block;
    const d = b?.dims?.[id];
    const pts = b && d ? blockDimPoints(this.s.model, b, d) : null;
    return pts ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : null;
  }

  remove() {
    if (!this.selected) return false;
    this.s.run('titleBlock.deleteDim', { titleBlockId: this.blockId, dimId: this.selected });
    this.selected = null;
    return true;
  }

  /** Existuje ještě vybraná kóta (po Zpět nemusí)? */
  check() {
    const b = this.block;
    if (this.selected && !b?.dims?.[this.selected]) this.selected = null;
  }
}
