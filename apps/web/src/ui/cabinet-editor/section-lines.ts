// Čáry svislého řezu editoru z kresby jádra (připomínka uživatele 2026-12-27: „v řezu není vidět výsuvná tyč“):
// všechno za rovinou řezu ve směru pohledu – tyče, police, zásuvky, kování, nožky, čela – se zakrýváním jako
// v řezu projektu. Obrázek (EditorStage.tsx) přes ně kreslí jen řezané dílce silnou čarou.
import { type Cabinet, type Drawing, type Model, type Vec2 } from '@bim-light/core';
import { drawingOf } from './editor-drawing.ts';
import { picMap } from './pic-map.ts';

export interface SectionLine {
  /** Body v mm soustavy obrázku (hloubka od čela, výška). */
  readonly points: readonly Vec2[];
  readonly closed: boolean;
  /** Zakrytá hrana nebo pomocná čára. */
  readonly dash: boolean;
}

const cache = new WeakMap<Drawing, readonly SectionLine[]>();

/** Čáry skříně v řezu bez kót. */
export function sectionLines(m: Model, c: Cabinet): readonly SectionLine[] {
  const d = drawingOf(m, c.id, 'section');
  if (!d) return [];
  let out = cache.get(d);
  if (!out) {
    const { from } = picMap(m, c, 'section');
    out = d.primitives.flatMap((p) =>
      p.kind === 'line' && p.source.elementId === c.id && !p.source.dimensionId
        ? [{ points: p.points.map(from), closed: p.closed, dash: p.stroke.lineType !== 'solid' }]
        : [],
    );
    cache.set(d, out);
  }
  return out;
}
