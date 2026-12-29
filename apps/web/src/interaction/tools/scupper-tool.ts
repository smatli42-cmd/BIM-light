// Nástroj Přepad (plocha-strecha P3, akceptační list 2): klik k atice ploché střechy na aktivním podlaží →
// scupper.place {wallId, point}: pojistný přepad (otvor s chrličem) v místě kliku, spodní hrana 50 mm nad
// povrchem. Bez kliku (AI) jde přepad do nejnižšího místa. Nástroj zůstane aktivní, Esc ukončí.
import { allSlabs, nearestOnPath, parapetEdges, type ParapetEdge, type Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { modelPoint } from '../../session/snap-cache.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

/** Atika do této vzdálenosti od kliku (mm). */
const REACH = 800;

export class ScupperTool implements Tool {
  readonly id = 'scupper';
  private hit: ParapetEdge | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni k atice ploché střechy, kam má přijít pojistný přepad (chrlič). Esc ukončí.';
  }

  /** Nejbližší hrana střechy u atiky na aktivním podlaží. */
  private edgeAt(p: Vec2): ParapetEdge | null {
    let best: { e: ParapetEdge; d: number } | null = null;
    for (const slab of allSlabs(this.s.model))
      if (slab.storeyId === this.s.storeyId)
        for (const e of parapetEdges(this.s.model, slab)) {
          const d = nearestOnPath({ kind: 'line', start: e.a, end: e.b }, p).distance;
          if (d <= REACH && (!best || d < best.d)) best = { e, d };
        }
    return best?.e ?? null;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const e = this.edgeAt(p.world);
    if (!e) {
      this.s.toast('Klikni k atice ploché střechy', 'bad');
      return;
    }
    this.s.run('scupper.place', { wallId: e.wall.id, point: modelPoint(this.s, p) });
  }

  move(p: PointerInfo) {
    this.hit = this.edgeAt(p.world);
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    return this.hit ? { hover: [this.hit.wall.id] } : {};
  }

  tracker(): readonly TrackerField[] | null {
    return [{ label: 'Přepad', value: this.hit ? 'klik osadí' : 'mimo atiku', active: !!this.hit }];
  }
}
