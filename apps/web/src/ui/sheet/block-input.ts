// Ovládání editoru razítka (návrh výkresových listů 3.6, V3): 2D nástroje kreslí do razítka (PaperDraft),
// nástroj Pole klikem otevře nabídku *Vložit pole*, nástroj Logo tahem nakreslí obdélník loga. Kolečko
// a prostřední tlačítko posouvají a zoomují, Delete smaže vybranou kresbu, Ctrl+Z / Ctrl+Y Zpět a Znovu.
import {
  fillFields,
  keysToLabels,
  titleBlockSize,
  type DraftItem,
  type Sheet,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { PaperDraft, rectEdges } from './paper-draft.ts';
import { PaperViewport } from './sheet-render.ts';

/** Režim editoru navíc k nástrojům 2D kresby: nástroj Pole a nástroj Logo. */
export type BlockMode = 'draft' | 'field' | 'logo';

export class BlockInput {
  readonly v = new PaperViewport();
  readonly draft: PaperDraft;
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
    this.draft = new PaperDraft(s, { kind: 'titleBlock', id: blockId }, this.v, () => {
      const z = this.size();
      return rectEdges({ x: 0, y: 0, w: z.w, h: z.h }, 'razítko');
    });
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
    this.draft.down(p, button, shift, alt);
  }

  move(screen: Vec2, shift: boolean, alt: boolean) {
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return;
    }
    const p = this.v.toWorld(screen);
    if (this.logo) return void (this.logo.to = p);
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

  dbl() {
    this.draft.dbl();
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
    if (e.key === 'Escape' && this.s.tool.id !== 'select') return (this.s.setTool('select'), true);
    const ids = this.s.selection.drafts.filter((id) => this.s.model.drafts[id]?.owner.kind === 'titleBlock');
    if ((e.key === 'Delete' || e.key === 'Backspace') && ids.length) {
      this.s.run('selection.delete', { draftIds: ids });
      this.s.selection.only('draftIds', []);
      return true;
    }
    return false;
  }
}
