// Skryté čáry rozdělené a sloučené stěny (rozhodl Code 18): úsek zůstane skrytý, kde byl, jen ho kreslí jiná stěna.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawsPart, fullEdgesOf } from './drawing.ts';
import type { HiddenLine, HiddenLinePart } from './types.ts';

type Lines = readonly HiddenLine[];

/** Model s upravenými záznamy výkresů, které mají skrytou čáru prvku `id`. */
function withLines(m: Model, id: Id, change: (viewId: Id, lines: Lines) => Lines): Model {
  const each = <T extends { readonly id: Id; readonly hiddenLines?: Lines }>(
    rec: Readonly<Record<Id, T>>,
  ) => {
    const hit = Object.values(rec).filter((v) =>
      v.hiddenLines?.some((l) => l.parts.some((p) => p.elementId === id)),
    );
    if (!hit.length) return rec;
    const next = hit.map((v): T => ({ ...v, hiddenLines: change(v.id, v.hiddenLines ?? []) }));
    return { ...rec, ...Object.fromEntries(next.map((v) => [v.id, v])) };
  };
  const [views, sections] = [each(m.views), each(m.sections)];
  return views === m.views && sections === m.sections ? m : { ...m, views, sections };
}

const mapParts = (lines: Lines, f: (p: HiddenLinePart) => HiddenLinePart[]): Lines =>
  lines.map((l) => ({ ...l, parts: l.parts.flatMap(f) }));

/** Stěna `id` se rozdělila a zbytek nese `next`: díl dostane ta část, která v jeho místě čáru kreslí, třeba obě. */
export function splitHiddenLines(m: Model, id: Id, next: Id): Model {
  return withLines(m, id, (viewId, lines) => {
    const edges = fullEdgesOf(m, viewId);
    return mapParts(lines, (p) => {
      if (p.elementId !== id) return [p];
      const both = [p, { ...p, elementId: next }];
      const drawn = both.filter((q) => drawsPart(q, edges));
      // Nekreslí-li ji teď žádná (skrytý prvek, vypnutá vrstva), počká záznam u obou.
      return drawn.length ? drawn : both;
    });
  });
}

/** Stěna `id` se sloučila do stěny `into`. */
export const mergeHiddenLines = (m: Model, id: Id, into: Id): Model =>
  withLines(m, id, (_viewId, lines) =>
    mapParts(lines, (p) => [p.elementId === id ? { ...p, elementId: into } : p]),
  );
