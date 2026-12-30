// Výška terénu v místě výkresu řezu nebo pohledu: tatáž čára, jakou kreslí terrain/drawing (kóta „RT“ na čáře).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { drawableModel } from '../../draw-guard/drawable.ts';
import { SkipLog } from '../../draw-guard/skip-log.ts';
import { modelMemo } from '../../memo/model-memo.ts';
import type { Model } from '../../model/types.ts';
import { effectiveFrame } from '../../section/frame.ts';
import { sectionItems } from '../../section/items.ts';
import { sectionElements } from '../../section/visible.ts';
import { elevationLines } from './elevation.ts';
import { partLines, showsTerrain } from './section.ts';

/** Čáry terénu ve výkrese (u, z); bez terénu nebo mimo něj prázdné. Skrytí ve stylu je nemění. */
export const groundLines = modelMemo(
  (sectionId: Id) => sectionId,
  (input: Model, sectionId: Id): readonly (readonly Vec2[])[] => {
    const t = input.site?.terrain;
    const s = input.sections[sectionId];
    if (!t || !s || !showsTerrain(s)) return [];
    const f = effectiveFrame(input.sectionPresets, s);
    if (s.kind === 'section') return f.parts.flatMap((part) => partLines(input, t, f, part));
    const log = new SkipLog();
    const model = drawableModel(input, log);
    const els = sectionElements(model, s);
    const { proj } = sectionItems(els.model, s, els, f, log);
    return elevationLines(model, t, f, proj).flatMap((x) => x.lines);
  },
  6,
);

/** Rezerva na zaokrouhlení u konce čáry (mm). */
const END = 0.01;

/** Výška čáry terénu v poloze u po výkrese (mm k ±0,000); mimo terén null. */
export function groundZ(m: Model, sectionId: Id, u: number): number | null {
  for (const l of groundLines(m, sectionId))
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1] as Vec2, l[i] as Vec2];
      // Konec čáry se od délky řezu liší zaokrouhlením; bez rezervy by poslední bod byl „mimo terén“.
      if (u < a.x - END || u > b.x + END || b.x <= a.x) continue;
      return a.y + ((b.y - a.y) * (u - a.x)) / (b.x - a.x);
    }
  return null;
}
