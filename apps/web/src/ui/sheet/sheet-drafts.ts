// 2D kresba na výkrese (V3 bod 8, za přepínačem v3): text (nástroj T), čáry a obdélníky s vlastníkem výkres,
// stejný motor jako editor razítka (PaperDraft). Má přednost před ovládáním kreseb: aktivní nástroj kreslí,
// klik na text ho vybere, tah úchytu ho posune, Delete smaže, přepis v info boxu vlevo; jinak jde událost dál
// do SheetInput (výběr a tah kreseb pohledů).
import { escapeSelection } from '../../interaction/escape.ts';
import { frameRect, sheetFrame, type Model, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { lockKey } from './nudge.ts';
import { PaperDraft } from './paper-draft.ts';
import { pickDrawing, selectedDrawing } from './sheet-ui.ts';

/** Obrys pro přichycení na výkrese: rámeček výkresu (i s vlastními okraji sheet.setFrame). */
export function sheetOutline(m: Model, sheetId: string) {
  const sh = m.sheets[sheetId];
  return sh ? { ...frameRect(sh.format, sheetFrame(sh)), label: 'roh rámečku' } : null;
}

export class SheetDrafts {
  readonly draft: PaperDraft;

  constructor(
    private readonly s: Session,
    private readonly sheetId: string,
    private readonly v: Viewport,
    /** Leží bod papíru na kresbě pohledu nebo jejím titulku? Tam rámeček výběru nezačíná (táhne se pohled). */
    onDrawing: (p: Vec2) => boolean = () => false,
  ) {
    const outline = () => sheetOutline(this.s.model, this.sheetId);
    this.draft = new PaperDraft(s, { kind: 'sheet', id: sheetId }, v, outline, (p) => !onDrawing(p));
  }

  /** Stisk; true = zpracovala 2D kresba (dál nepouštět). */
  down(screen: Vec2, button: number, shift: boolean, alt: boolean, ctrl = false): boolean {
    if (button === 1) return false;
    const done = this.draft.down(this.v.toWorld(screen), button, shift, alt, ctrl);
    // Okno výběru do prázdna: událost jde dál i do ovládání kreseb pohledů (klik do prázdna je odznačí).
    if (!done || this.draft.boxing) return false;
    // Pracuje se s 2D kresbou: vybraný pohled se odznačí, ať klávesy nejdou jemu.
    if (selectedDrawing(this.s, this.sheetId)) pickDrawing(this.s, this.sheetId, null);
    return true;
  }

  move(screen: Vec2, shift: boolean, alt: boolean): boolean {
    return this.draft.move(this.v.toWorld(screen), shift, alt);
  }

  up() {
    this.draft.up();
  }

  dbl(): boolean {
    // Na textu nebo čáře výkresu se pohled pod nimi neotevře.
    return this.draft.dbl() || !!this.draft.edit.underPointer();
  }

  /** Klávesy kreslení, Escape a Delete vybrané kresby výkresu; true = zpracováno. */
  key(e: KeyboardEvent): boolean {
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    if (this.draft.key(k)) return true;
    if (e.key === 'Escape' && this.s.tool.id !== 'select') return (this.s.setTool('select'), true);
    if (e.key === 'Escape' && escapeSelection(this.s)) return true;
    const mine = new Set(this.draft.items().map((d) => d.id));
    const ids = this.s.selection.drafts.filter((id) => mine.has(id));
    if (lockKey(this.s, ids, e.key, e.shiftKey, e.ctrlKey || e.metaKey)) return true;
    if ((e.key === 'Delete' || e.key === 'Backspace') && ids.length) {
      this.s.run('selection.delete', { draftIds: ids });
      return true;
    }
    return false;
  }

  overlay(r: RenderContext) {
    this.draft.overlay(r, () => undefined);
  }
}
