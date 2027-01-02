// Nástroj Výšková kóta v okně řezu (Revit Spot Elevation): klik na hranu nebo úroveň (do 12 px) nebo do plochy
// prvku (bližší hrana) vloží značku v místě kliku, jinak hláška (level-actions.ts). Pod kurzorem čárkovaná
// úroveň se značkou na myši.
import { levelTargetPick, levelTargets, type LevelTarget, type Model, type Vec2 } from '@bim-light/core';
import { levelDimDefaults } from '../../session/section-defaults.ts';
import type { PointerInfo } from '../types.ts';
import { offered } from './fresh.ts';
import { levelToolClick } from './level-actions.ts';
import { levelPreview } from './level-preview.ts';
import type { SectionOverlay, SectionTool } from './prims.ts';
import type { SectionSpace } from './space.ts';

/** Přichycení k hraně / úrovni (px); klik do plochy prvku vezme jeho bližší hranu. */
const SNAP_PX = 12;

export class SectionLevelDimTool implements SectionTool {
  readonly id = 'levelDim';
  private hover: LevelTarget | null = null;
  private mouse: Vec2 | null = null;
  private cache: { model: Model; targets: LevelTarget[] } | null = null;

  constructor(private readonly sp: SectionSpace) {}

  hint = () => 'Klikni na hranu nebo do plochy stěny, desky či střechy, nebo na úroveň – kóta se vloží hned.';

  private targetAt(p: Vec2): LevelTarget | null {
    const { s, sectionId } = this.sp;
    if (this.cache?.model !== s.model)
      this.cache = { model: s.model, targets: levelTargets(s.model, sectionId).filter(offered) };
    return levelTargetPick(this.cache.targets, p.x, p.y, this.sp.px(SNAP_PX));
  }

  move(p: PointerInfo) {
    this.mouse = p.world;
    this.hover = this.targetAt(p.world);
  }

  down(p: PointerInfo) {
    const { s, sectionId } = this.sp;
    if (p.button === 0) levelToolClick(s, sectionId, this.targetAt(p.world), p.world);
  }

  up() {}
  key = () => false;
  escape = () => false;
  tracker = () => null;

  overlay(): SectionOverlay {
    const { s, sec, v } = this.sp;
    const m = this.mouse;
    if (!sec || !m) return {};
    const marker = levelDimDefaults(s).sectionMarker;
    return { prims: levelPreview(s.model, sec, v, m, this.hover, null, marker) };
  }
}
