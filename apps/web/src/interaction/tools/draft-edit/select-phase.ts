// Výběr kresby pro úpravu 2D kresby (pokyn uživatele 2026-12-15, standard-rucni-kresleni: výběr klikem):
// klik na položku ji přidá (znovu = ubere) a zvýrazní; klik do prázdna začne okno, druhý klik ho zavře –
// zleva doprava vybere celé položky, zprava doleva i protnuté (AutoCAD, pravidla-interakce: Výběr).
import { draftInRect, drawnDraft, type Id, type Vec2 } from '@bim-light/core';
import type { EditHost } from './engine.ts';

export class SelectPhase {
  /** První roh okna (null = okno neběží). */
  win: Vec2 | null = null;

  constructor(private readonly host: EditHost) {}

  /** Klik ve výběru: položka se přidá / ubere, do prázdna roh okna. */
  click(p: Vec2, id: Id | null): void {
    const s = this.host.s;
    if (id && !this.win) {
      s.selection.toggle('draftIds', id);
      return s.changed();
    }
    if (!this.win) {
      this.win = p;
      return;
    }
    const a = this.win;
    this.win = null;
    const crossing = p.x < a.x;
    const r = {
      x0: Math.min(a.x, p.x),
      y0: Math.min(a.y, p.y),
      x1: Math.max(a.x, p.x),
      y1: Math.max(a.y, p.y),
    };
    const scale = this.host.textScale?.() ?? 1;
    const chosen = new Set(this.host.selected());
    for (const did of this.host.owned()) {
      const d = s.model.drafts[did];
      if (d && !chosen.has(did) && draftInRect(drawnDraft(s.model, d), r, crossing, scale))
        s.selection.toggle('draftIds', did);
    }
    s.changed();
  }

  /** Esc: zruší rozběhnuté okno (true = něco zrušeno). */
  escape(): boolean {
    if (!this.win) return false;
    this.win = null;
    return true;
  }

  /** Čáry okna ke kurzoru. */
  lines(cur: Vec2): [Vec2, Vec2][] {
    return this.win ? rectLines(this.win, cur) : [];
  }
}

/** Obdélník mezi dvěma rohy jako čtyři úsečky. */
export function rectLines(a: Vec2, b: Vec2): [Vec2, Vec2][] {
  const c1 = { x: b.x, y: a.y };
  const c2 = { x: a.x, y: b.y };
  return [
    [a, c1],
    [c1, b],
    [b, c2],
    [c2, a],
  ];
}
