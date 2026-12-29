// Přichycení textu účařím v půdorysu (standard ručního kreslení 2.9, RK7): řádky
// ostatních textů a vodorovných čar, hran a líců stěn. Řádky počítá jádro (snap/text-rows.ts), tady jen zdroje.
import {
  baselineRows,
  outlineEdges,
  textAlignRows,
  viewTextSettings,
  visibleDrafts,
  type DraftItem,
  type Id,
  type Path,
  type SnapOptions,
  type Vec2,
} from '@bim-light/core';
import type { Session } from './session.ts';
import type { SnapData } from './snap-cache.ts';

/** Výška písma nového textu v pohledu (mm papíru) – doplní ji jádro ze stylu. */
export const newTextHeight = (s: Session): number => viewTextSettings(s.model.display, s.view).height;

/** Výška písma textu `id` (mm papíru), když se jeho vložný bod chytá účařím. */
export function textHeightOf(s: Session, id: Id): number | undefined {
  const shape = s.model.drafts[id]?.shape;
  return shape?.kind === 'text' ? shape.height : undefined;
}

interface Sources {
  readonly view: Session['view'];
  readonly texts: readonly DraftItem[];
  readonly lines: readonly Path[];
}
/** Zdroje řádků se při pohybu myši nemění: platí pro data přichytávání (model, vyloučené prvky) a pohled. */
const cache = new WeakMap<SnapData, Sources>();

function sources(s: Session, data: SnapData, exclude?: ReadonlySet<Id>): Sources {
  const hit = cache.get(data);
  if (hit?.view === s.view) return hit;
  const owner = { kind: 'storey', storeyId: s.storeyId } as const;
  const lines = [
    ...data.options.drafts.flatMap((d) => d.segments),
    ...data.options.outlines.flatMap((o) => outlineEdges(o.points)),
    ...data.geoms.flatMap((g) => [g.faces.ref, g.faces.opp]),
  ];
  const made = {
    view: s.view,
    texts: visibleDrafts(s.model, s.view, owner).filter(
      (d) => d.shape.kind === 'text' && !exclude?.has(d.id),
    ),
    lines: lines.filter((l) => l.kind === 'line' && Math.abs(l.start.y - l.end.y) < 0.5),
  };
  cache.set(data, made);
  return made;
}

/** Řádky účaří pro bod kurzoru; `height` = výška vkládaného nebo taženého textu. */
export function planTextRows(
  s: Session,
  data: SnapData,
  raw: Vec2,
  height: number,
  tolerance: number,
  exclude?: ReadonlySet<Id>,
): Pick<SnapOptions, 'rows' | 'rowsFirst'> {
  const { scale } = s.view;
  const { texts, lines } = sources(s, data, exclude);
  return {
    rows: [...textAlignRows(texts, height, scale), ...baselineRows(lines, raw.x, tolerance, height, scale)],
    rowsFirst: true,
  };
}
