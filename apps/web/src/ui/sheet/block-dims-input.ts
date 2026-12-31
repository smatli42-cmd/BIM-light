// Kóty v editoru razítka (pokyn uživatele 2026-12-13, Revit – kóty v rodině razítka; V3b): nástroj Kóta = klik
// na bod, čáru (kdekoli po délce), text nebo okraj razítka, klik na druhý, třetí klik umístí kótovací čáru (osa
// podle polohy kurzoru, blockDimFromPicks). Přichycení a značka jsou stejná služba jako u 2D kresby na papíře
// (paper-snap.ts → resolveSnap, značka jako v půdorysu – základ 20). Klik na kótu ji vybere, Delete smaže, dvojklik nebo Enter
// otevře pole čísla (titleBlock.setDimValue posune navázanou kresbu) – v nástroji Výběr i Kóta.
// Totéž v okně Editoru 2D pro blok (ED2): „rám kót“ je razítko nebo blok, blok má místo okrajů bod vložení.
import type { Mark } from '../../render/highlight.ts';
import {
  blockDimFromPicks,
  blockDimPoints,
  blockDimValue,
  blockRefPoint,
  frameDimPick,
  frameOwner,
  type BlockDim,
  type BlockDimPick,
  framePreview,
  type DimFrame,
  type FramePreview,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { undoFloor } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { touchStroke } from '../../session/stroke.ts';
import { SNAP_PX } from '../../session/session.ts';
import { snapLabel } from '../../interaction/tools/wall-chain.ts';
import { paperSnap, type PaperRect } from './paper-snap.ts';
import { osnapOption } from '../../session/osnap.ts';
import type { Viewport } from '../../canvas/viewport.ts';

const distToSeg = (p: Vec2, a: Vec2, b: Vec2) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

/** Číslo kóty leží nad čarou: kóta se chytí i za číslo (do ~4 mm od čáry). */
const NUMBER_REACH_MM = 4;

/** Rám kót: vlastní razítko, nebo blok Editoru 2D. */
export interface FrameRef {
  readonly kind: 'titleBlock' | 'block';
  readonly id: string;
}

/** Příkazy kót rámu (stejné parametry u razítka i bloku, jen jiné id). */
const DIM_CMD = {
  titleBlock: { add: 'titleBlock.addDim', set: 'titleBlock.setDimValue', del: 'titleBlock.deleteDim' },
  block: { add: 'block.addDim', set: 'block.setDimValue', del: 'block.deleteDim' },
} as const;

/** Spustí příkaz kóty rámu (add / set / del). */
export function runFrameDim(
  s: Session,
  f: FrameRef,
  verb: 'add' | 'set' | 'del',
  p: Record<string, unknown>,
) {
  const id = f.kind === 'block' ? { blockId: f.id } : { titleBlockId: f.id };
  return s.run(DIM_CMD[f.kind][verb], { ...id, ...p });
}

/** Rám z modelu; undefined = smazaný. */
export const frameOf = (s: Session, f: FrameRef): DimFrame | undefined =>
  f.kind === 'block' ? s.model.blocks?.[f.id] : s.model.titleBlocks?.[f.id];

export class BlockDims {
  /** Vybrané body nástroje Kóta (0–2) a poloha kurzoru. */
  picks: BlockDimPick[] = [];
  cur: Vec2 | null = null;
  /** Bod pod kurzorem, kam by se kóta chytila, a výsledek přichycení (značka). */
  hover: BlockDimPick | null = null;
  snapRes: SnapResult | null = null;
  private picked: string | null = null;

  constructor(
    private readonly s: Session,
    private readonly frame: FrameRef,
    private readonly v: Viewport,
    /** Obrys razítka pro přichycení. */
    private readonly outline: () => PaperRect | null,
  ) {}

  /** Vybraná kóta; kreslicí nástroj výběr kóty ukončí (Delete a dvojklik patří jemu). */
  get selected(): string | null {
    if (this.s.tool.id !== 'select') this.picked = null;
    return this.picked;
  }

  set selected(id: string | null) {
    this.picked = id;
  }

  /** Backspace v nástroji Kóta: ubere poslední bod (standard 2.12). */
  back() {
    this.picks.pop();
  }

  drawing = () => this.picks.length > 0;

  /** Zpět při rozdělané kótě ubere bod (session/stroke.ts). */
  key(k: { readonly key: string }): boolean {
    if (k.key !== 'Backspace' || !this.picks.length) return false;
    this.back();
    return true;
  }

  private get block() {
    return frameOf(this.s, this.frame);
  }

  /** Přichycení (služba 2D kresby na papíře) a co kóta v tom bodě chytí. */
  private pickAt(raw: Vec2): BlockDimPick | null {
    const b = this.block;
    if (!b) return null;
    const px = (n: number) => this.v.px(n);
    // Sada úchopů F3 jako u kreslení (standard 2.19).
    this.snapRes = paperSnap(this.s.model, frameOwner(b), this.outline(), px, raw, osnapOption(this.s));
    // Jen skutečný úchyt (konec, střed, na čáře…); pomocná čára by bod odsunula od čáry či textu pod kurzorem.
    const k = this.snapRes.snap?.kind;
    const p = k && k !== 'guide' && k !== 'angle' && k !== 'grid' ? this.snapRes.point : raw;
    return frameDimPick(this.s.model, b, p, this.v.px(SNAP_PX));
  }

  /** Kóta, kterou by umístil další klik (náhled). */
  draft(): Omit<BlockDim, 'id'> | null {
    const [a, b] = this.picks;
    return a && b && this.cur ? blockDimFromPicks(a, b, this.cur) : null;
  }

  /** Živá kóta od prvního bodu ke kurzoru nebo k bodu pod ním (pokyn uživatele 2026-12-31). */
  live(): FramePreview | null {
    const [a, b] = this.picks;
    if (!a || b || !this.cur) return null;
    const to = this.hover ? this.anchored(this.hover) : { refs: [], at: this.cur };
    return framePreview(this.anchored(a), to, this.cur);
  }

  /** Bod tam, kam se kóta doopravdy naváže (u čáry její bližší konec). */
  private anchored(p: BlockDimPick): BlockDimPick {
    const [b, ref] = [this.block, p.refs[0]];
    return { ...p, at: (b && ref && blockRefPoint(this.s.model, b, ref)) ?? p.at };
  }

  /** Klik nástroje Kóta: na kótě bez rozdělané kóty ji vybere, jinak bod nebo umístění. */
  down(p: Vec2) {
    touchStroke(this.s, this, () => this, undoFloor(this.s));
    const d = this.draft();
    if (d) {
      runFrameDim(this.s, this.frame, 'add', { ...d });
      this.picks = [];
      return;
    }
    // Bod kresby má přednost před starou kótou (jinak by bod u kótovací čáry nešel vybrat).
    const pick = this.pickAt(p);
    if (pick) return void this.picks.push(pick);
    const hit = this.picks.length ? null : this.hit(p);
    this.selected = hit?.id ?? null;
  }

  /** Značka přichycení: na bodě, na který se kóta doopravdy naváže (u čáry její bližší konec). */
  hoverMark(): { point: Vec2; label: string } | null {
    const h = this.hover;
    const b = this.block;
    if (!h || !b) return null;
    const ref = h.refs[0];
    const { at } = this.anchored(h);
    const snap = this.snapRes;
    if (snap?.snap && Math.hypot(snap.point.x - at.x, snap.point.y - at.y) < 1e-6)
      return { point: at, label: snapLabel(snap) };
    const text = ref?.kind === 'draft' && this.s.model.drafts[ref.draftId]?.shape.kind === 'text';
    const label =
      ref?.kind === 'edge'
        ? 'okraj razítka'
        : ref?.kind === 'base'
          ? 'bod vložení'
          : text
            ? 'vložný bod textu'
            : 'konec čáry';
    return { point: at, label };
  }

  move(p: Vec2) {
    this.cur = p;
    this.hover = this.picks.length < 2 ? this.pickAt(p) : null;
    if (this.picks.length >= 2) this.snapRes = null;
  }

  /** Dvojklik v nástroji Kóta na kótě: zahodí rozdělaný bod a kótu vybere (pak pole čísla). */
  selectAt(p: Vec2): boolean {
    const hit = this.hit(p);
    if (!hit) return false;
    this.picks = [];
    this.selected = hit.id;
    return true;
  }

  escape(): boolean {
    if (!this.picks.length && !this.selected) return false;
    this.picks = [];
    this.selected = null;
    return true;
  }

  /** Kóta pod kurzorem: kótovací čára nebo číslo nad ní. */
  /** Zruší výběr pomocné kóty; true = nějaká byla vybraná. */
  unselect(): boolean {
    const had = this.selected !== null;
    this.selected = null;
    return had;
  }

  /** Zvýraznění kót: vybraná, jinak pod kurzorem ve Výběru (standard ručního kreslení 2.14). */
  markOf(d: BlockDim, cursor: Vec2 | null | undefined): Mark | null {
    if (d.id === this.selected) return 'select';
    if (!cursor || this.s.tool.id !== 'select') return null;
    return this.hit(cursor)?.id === d.id ? 'hover' : null;
  }

  hit(p: Vec2): BlockDim | null {
    const b = this.block;
    if (!b) return null;
    const reach = Math.max(this.v.px(6), NUMBER_REACH_MM);
    let best: { d: BlockDim; e: number } | null = null;
    for (const d of Object.values(b.dims ?? {})) {
      const pts = blockDimPoints(this.s.model, b, d);
      const e = pts ? distToSeg(p, pts[0], pts[1]) : Infinity;
      if (e <= reach && (!best || e < best.e)) best = { d, e };
    }
    return best?.d ?? null;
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
    runFrameDim(this.s, this.frame, 'del', { dimId: this.selected });
    this.selected = null;
    return true;
  }

  /** Existuje ještě vybraná kóta (po Zpět nemusí)? */
  check() {
    const b = this.block;
    if (this.selected && !b?.dims?.[this.selected]) this.selected = null;
  }
}
