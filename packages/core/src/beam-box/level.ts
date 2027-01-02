// Výška dna a čel kaslíku pro kótu v řezu. Kaslík se počítá dlouho: platí, dokud se změnily jen kóty a popisky.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { maxOf, minOf } from '../geometry/index.ts';
import { drawnModel, sectionMemo } from '../section/drawn-model.ts';
import { effectiveFrame } from '../section/frame.ts';
import { sectionElements } from '../section/visible.ts';
import { boxCut } from './section.ts';
import { solvedBox } from './solve.ts';

/** Dno (viditelný líc) a horní konec čel nad ±0,000 (mm); null = kaslík není. */
export function boxLevels(given: Model, id: Id): { readonly bottom: number; readonly top: number } | null {
  if (!given.beamBoxes?.[id]) return null;
  const b = solvedBox(drawnModel(given), id);
  if (!b) return null;
  const tops = b.spans.flatMap((p) => [p.left, p.right].flatMap((e) => (e.face ? [e.top] : [])));
  const r = (v: number) => Math.round(v * 10) / 10;
  return { bottom: r(b.bottom), top: r(Math.max(b.bottom + b.thickness, ...tops)) };
}

/** Kraje dna řezaných kaslíků po výkrese: u šikminy dno končí na ní, skrytá výplň za ní se neměří. */
export const boxSides = sectionMemo(
  (given, s): ReadonlyMap<Id, { readonly u0: number; readonly u1: number }> => {
    const els = sectionElements(given, s);
    const f = effectiveFrame(given.sectionPresets, s);
    return new Map(
      els.boxes.flatMap(({ s: box }) => {
        const face = boxCut(els.model, box, f, s.range).filter((c) => c.layer === 0);
        const pts = face.flatMap((c) => c.shapes.flatMap((x) => x.outer));
        const low = minOf(pts.map((p) => p.y)) + 0.5;
        const us = pts.filter((p) => p.y <= low).map((p) => p.x);
        return us.length ? [[box.box.id, { u0: minOf(us), u1: maxOf(us) }] as const] : [];
      }),
    );
  },
  'sectionContent',
);
