// Nástroj Střešní okno (návrh střešních oken 3.6; Archicad Střešní okno, Revit okno na střeše): kurzor nad
// šikmou rovinou střechy ukazuje náhled okna (stejný příkaz jako klik), klik vloží okno se středem po okapu
// v bodě a spodní hranou ve výšce z info boxu; okno se přichytí doprostřed pole mezi krokvemi, když se vejde.
import { roofPlaneAt, type Model, type Vec2 } from '@bim-light/core';
import { roofWindowPlaceParams } from '../../session/roof-window-defaults.ts';
import type { Session } from '../../session/session.ts';
import { modelPoint } from '../../session/snap-cache.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class RoofWindowTool implements Tool {
  readonly id = 'roofWindow';
  private at: Vec2 | null = null;
  /** Náhled pro poslední bod a model – overlay i tracker ho čtou ve stejném snímku. */
  private cached: { at: Vec2; model: Model; preview: Model | null } | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni do šikmé roviny střechy, kam má přijít střešní okno (střed okna v bodě kliku). Typ a výška spodní hrany jsou v info boxu. Esc ukončí.';
  }

  private params(at: Vec2) {
    return roofPlaneAt(this.s.model, at, this.s.storeyId) ? roofWindowPlaceParams(this.s, at) : null;
  }

  private preview(): Model | null {
    const at = this.at;
    if (!at) return null;
    const c = this.cached;
    if (c && c.at === at && c.model === this.s.model) return c.preview;
    const p = this.params(at);
    const preview = p ? this.s.editor.preview('roofWindow.place', p) : null;
    this.cached = { at, model: this.s.model, preview };
    return preview;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.at = modelPoint(this.s, p);
    const params = this.params(this.at);
    if (!params) {
      this.s.toast('Klikni do šikmé roviny střechy', 'bad');
      return;
    }
    this.s.run('roofWindow.place', params);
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
    return [{ label: 'Střešní okno', value: ok ? 'klik vloží' : 'sem nejde', active: ok }];
  }
}
