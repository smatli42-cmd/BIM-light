// Nástroj Vikýř (prvky stavby 15; Archicad Dormer, Revit Dormer): kurzor nad rovinou hlavní střechy ukazuje
// náhled celého vikýře (díly z jádra – stejný příkaz jako klik), klik vloží vikýř se středem čela v bodě.
// Nastavení (šířka, výška čela, sklon, přesahy, čelo, okna) je v info boxu nástroje.
import { dormerHostAt, type Model, type Vec2 } from '@bim-light/core';
import { dormerCreateParams } from '../../session/dormer-defaults.ts';
import type { Session } from '../../session/session.ts';
import { modelPoint } from '../../session/snap-cache.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class DormerTool implements Tool {
  readonly id = 'dormer';
  private at: Vec2 | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni do roviny střechy, kam má přijít střed čela vikýře (čelo v líci fasády se posune na okap). Nastavení vikýře je v info boxu. Esc ukončí.';
  }

  private params(at: Vec2) {
    const roofId = dormerHostAt(this.s.model, at, this.s.storeyId);
    return roofId ? dormerCreateParams(this.s, roofId, at) : null;
  }

  /** Model s vikýřem pod kurzorem (náhled), nebo null. */
  private preview(): Model | null {
    if (!this.at) return null;
    const p = this.params(this.at);
    if (!p) return null;
    // Stejné parametry nad stejným modelem editor znovu nepočítá (revize 51-1).
    return this.s.editor.preview('dormer.create', p);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.at = modelPoint(this.s, p);
    const params = this.params(this.at);
    if (!params) {
      this.s.toast('Klikni do roviny střechy s okapem', 'bad');
      return;
    }
    this.s.run('dormer.create', params);
  }

  move(p: PointerInfo) {
    this.at = modelPoint(this.s, p);
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const previewModel = this.preview();
    return { previewModel, tempDims: newElementTempViews(this.s, previewModel) };
  }

  tracker(): readonly TrackerField[] | null {
    if (!this.at) return null;
    const ok = !!this.preview();
    return [{ label: 'Vikýř', value: ok ? 'klik vloží' : 'sem nejde', active: ok }];
  }
}
