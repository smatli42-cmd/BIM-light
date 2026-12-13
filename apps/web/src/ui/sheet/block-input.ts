// Ovládání editoru razítka (návrh výkresových listů 3.6, V3): 2D nástroje kreslí do razítka (PaperDraft),
// nástroj Pole klikem otevře nabídku *Vložit pole*, nástroj Logo tahem nakreslí obdélník loga. Kolečko
// a prostřední tlačítko posouvají a zoomují, Delete smaže vybranou kresbu, Ctrl+Z / Ctrl+Y Zpět a Znovu.
// Nástroj Kóta a výběr kót: block-dims-input.ts; tracker u kurzoru ukazuje souřadnice a délku kreslené čáry.
import { flag } from '../../flags.ts';
import { arrowDir, nudgeDrafts, nudgeStep, NUDGE_SMALL } from './nudge.ts';
import {
  fillFields,
  keysToLabels,
  titleBlockSize,
  type DraftItem,
  type Sheet,
  type SheetFormat,
  type Vec2,
} from '@bim-light/core';
import type { TrackerField } from '../../interaction/types.ts';
import { BlockDims } from './block-dims-input.ts';
import type { Session } from '../../session/session.ts';
import { PaperDraft, rectEdges } from './paper-draft.ts';
import { PaperViewport } from './sheet-render.ts';

/** Režim editoru navíc k nástrojům 2D kresby: nástroj Pole a nástroj Logo. */
export type BlockMode = 'draft' | 'field' | 'logo' | 'dim';

const mm = (n: number) => n.toFixed(1).replace('.', ',');

export class BlockInput {
  readonly v = new PaperViewport();
  readonly draft: PaperDraft;
  readonly dims: BlockDims;
  /** Kurzor (obrazovka a mm razítka); null = mimo plátno. */
  cursor: { screen: Vec2; at: Vec2 } | null = null;
  /** Dvojklik na kótu: pole pro nové číslo. */
  onDimEdit: (screen: Vec2, dimId: string, value: number) => void = () => undefined;
  /** Náhled razítka na listu (V3b, jen zobrazení); refit = přiblížit znovu na list / razítko. */
  preview: SheetFormat | null = null;
  refit = false;
  /** Po každém překreslení (tracker u kurzoru). */
  onPaint: () => void = () => undefined;
  mode: BlockMode = 'draft';
  /** Ukázat názvy polí místo vyplněných hodnot (*ukázat názvy polí*). */
  names = false;
  /** Tažený obdélník loga (mm razítka). */
  logo: { from: Vec2; to: Vec2 } | null = null;
  private pan: Vec2 | null = null;

  constructor(
    readonly s: Session,
    readonly blockId: string,
    /** Výkres, ze kterého se berou hodnoty polí výkresu. */
    private readonly sheet: () => Sheet | null,
    /** Nástroj Pole: klik (obrazovka, mm razítka) otevře nabídku. */
    private readonly onField: (screen: Vec2, at: Vec2) => void,
  ) {
    const outline = () => {
      const z = this.size();
      return rectEdges({ x: 0, y: 0, w: z.w, h: z.h }, 'razítko');
    };
    this.draft = new PaperDraft(s, { kind: 'titleBlock', id: blockId }, this.v, outline);
    this.dims = new BlockDims(s, blockId, this.v, outline);
  }

  /** Tracker u kurzoru: délka / úhel kreslené čáry (číslo z klávesnice), vždy souřadnice x, y v mm. */
  tracker(): TrackerField[] | null {
    if (!this.cursor) return null;
    const p = this.draft.tool?.cur ?? this.cursor.at;
    const xy = [
      { label: 'x', value: mm(p.x), active: false },
      { label: 'y', value: mm(p.y), active: false },
    ];
    return [...(this.draft.tool?.tracker() ?? []), ...xy];
  }

  size() {
    return titleBlockSize(this.s.model, this.blockId);
  }

  /** Text položky na plátně: názvy polí, nebo vyplněné hodnoty. */
  text(d: DraftItem): string | undefined {
    const sh = d.shape;
    if (sh.kind !== 'text' && sh.kind !== 'label') return undefined;
    return this.names
      ? keysToLabels(this.s.model, sh.text)
      : fillFields(this.s.model, this.sheet(), sh.text).text;
  }

  /** Je v textu prázdné pole (zvýraznění jen na obrazovce)? */
  empty(d: DraftItem): boolean {
    const sh = d.shape;
    return (
      (sh.kind === 'text' || sh.kind === 'label') && fillFields(this.s.model, this.sheet(), sh.text).empty
    );
  }

  down(screen: Vec2, button: number, shift: boolean, alt: boolean) {
    if (button === 1) return void (this.pan = screen);
    const p = this.v.toWorld(screen);
    if (this.mode === 'logo' && button === 0) return void (this.logo = { from: p, to: p });
    if (this.mode === 'field' && button === 0) return this.onField(screen, p);
    if (this.mode === 'dim') return void (button === 0 ? this.dims.down(p) : this.dims.escape());
    if (this.selectDim(p, button, shift)) return;
    this.draft.down(p, button, shift, alt);
  }

  move(screen: Vec2, shift: boolean, alt: boolean) {
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return;
    }
    const p = this.v.toWorld(screen);
    this.cursor = { screen, at: p };
    if (this.logo) return void (this.logo.to = p);
    if (this.mode === 'dim') return this.dims.move(p);
    this.draft.move(p, shift, alt);
  }

  up() {
    this.pan = null;
    const l = this.logo;
    this.logo = null;
    if (l) return this.commitLogo(l.from, l.to);
    this.draft.up();
  }

  private commitLogo(a: Vec2, b: Vec2) {
    const z = this.size();
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
    const x0 = clamp(Math.min(a.x, b.x), z.w);
    const y0 = clamp(Math.min(a.y, b.y), z.h);
    const x1 = clamp(Math.max(a.x, b.x), z.w);
    const y1 = clamp(Math.max(a.y, b.y), z.h);
    if (x1 - x0 < 2 || y1 - y0 < 2) return;
    const r = (n: number) => Math.round(n * 10) / 10;
    const logo = { x: r(x0), y: r(y0), w: r(x1 - x0), h: r(y1 - y0) };
    this.s.run('titleBlock.update', { titleBlockId: this.blockId, logo });
  }

  /** Výběr: klik na kótu ji vybere (kresba se odznačí); true = kóta. */
  private selectDim(p: Vec2, button: number, shift: boolean): boolean {
    if (button !== 0 || this.s.tool.id !== 'select') return false;
    const d = shift ? null : this.dims.hit(p);
    this.dims.selected = d?.id ?? null;
    if (d) this.s.selection.only('draftIds', []);
    return !!d;
  }

  /** Otevře pole čísla vybrané kóty; false = žádná kóta vybraná. */
  editDim(): boolean {
    const id = this.dims.selected;
    const value = id ? this.dims.value(id) : null;
    const at = id ? this.dims.mid(id) : null;
    if (!id || value === null || !at) return false;
    this.dims.picks = [];
    this.onDimEdit(this.v.toScreen(at), id, value);
    return true;
  }

  dbl() {
    const at = this.cursor?.at;
    if (this.mode === 'dim' && at) this.dims.selectAt(at);
    if (!this.editDim()) this.draft.dbl();
  }

  /** Klávesy editoru; true = zpracováno. */
  key(e: KeyboardEvent): boolean {
    if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) {
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) this.s.undo();
      else this.s.redo();
      return true;
    }
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    if (this.draft.key(k)) return true;
    if (e.key === 'Escape' && this.mode === 'dim') return (this.dims.escape() || (this.mode = 'draft'), true);
    if ((e.key === 'Delete' || e.key === 'Backspace') && this.dims.remove()) return true;
    if (e.key === 'Enter' && this.editDim()) return true;
    if (e.key === 'Escape' && this.s.tool.id !== 'select') return (this.s.setTool('select'), true);
    const ids = this.s.selection.drafts.filter((id) => this.s.model.drafts[id]?.owner.kind === 'titleBlock');
    const dir = flag('v3b') ? arrowDir(e.key) : null;
    if (dir && ids.length)
      return (nudgeDrafts(this.s, ids, dir, e.shiftKey ? nudgeStep() : NUDGE_SMALL), true);
    if ((e.key === 'Delete' || e.key === 'Backspace') && ids.length) {
      this.s.run('selection.delete', { draftIds: ids });
      this.s.selection.only('draftIds', []);
      return true;
    }
    return false;
  }
}
