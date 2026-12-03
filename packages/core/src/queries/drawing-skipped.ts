// Dotaz pro AI a testy (revize 34-1): prvky, které se nepodařilo nakreslit. Kresba vadný prvek přeskočí
// a zbytek podlaží nebo řezu nakreslí; tady se AI dozví, co na výkrese chybí a proč. Jen čte.
import { S } from '../commands/schema.ts';
import type { SkippedItem } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { defineQuery } from './types.ts';

export interface SkippedDrawing {
  /** `view` = půdorys podlaží, `section` = řez nebo pohled (fasáda). */
  readonly target: 'view' | 'section';
  readonly id: Id;
  readonly name: string;
  readonly skipped: readonly SkippedItem[];
  /** Kresba spadla celá (chyba mimo kresbu jednotlivých prvků); jinak chybí. */
  readonly error?: string;
}

export interface DrawingSkippedResult {
  /** true = všechny kresby se nakreslily celé. */
  readonly ok: boolean;
  /** Kolik kreseb se zkoušelo. */
  readonly checked: number;
  /** Jen kresby, kde něco chybí. */
  readonly drawings: SkippedDrawing[];
}

function attempt(
  target: 'view' | 'section',
  id: Id,
  name: string,
  draw: () => { skipped?: readonly SkippedItem[] },
) {
  try {
    return { target, id, name, skipped: draw().skipped ?? [] };
  } catch (e) {
    return { target, id, name, skipped: [], error: e instanceof Error ? e.message : String(e) };
  }
}

/** Vykreslí půdorysy a řezy (všechny, nebo jen zadaný) a vrátí, co se nenakreslilo. */
export function skippedDrawings(m: Model, only: { viewId?: Id; sectionId?: Id } = {}): DrawingSkippedResult {
  const all = !only.viewId && !only.sectionId;
  const tried: SkippedDrawing[] = [
    ...Object.values(m.views)
      .filter((v) => all || v.id === only.viewId)
      .map((v) => attempt('view', v.id, v.name, () => drawView(m, v.id))),
    ...Object.values(m.sections ?? {})
      .filter((s) => all || s.id === only.sectionId)
      .map((s) => attempt('section', s.id, s.name, () => drawSection(m, s.id))),
  ];
  const drawings = tried.filter((d) => d.skipped.length || d.error !== undefined);
  return { ok: drawings.length === 0, checked: tried.length, drawings };
}

export const drawingSkipped = defineQuery<{ viewId?: string; sectionId?: string }, DrawingSkippedResult>({
  name: 'drawing.skipped',
  label: 'Nevykreslené prvky',
  description:
    'Vykreslí půdorysy, řezy a pohledy a vrátí prvky, které se nakreslit nepodařilo (kresba je přeskočila, ' +
    'zbytek výkresu je nakreslený): u každé kresby target (view = půdorys, section = řez / pohled), id, název ' +
    'a seznam skipped – druh prvku (kind: wall, opening, dimension…), id prvku (null = nešel nakreslit celý ' +
    'druh) a důvod (reason, např. „Typ stěny … neexistuje“). error = kresba spadla celá. ok = nic nechybí. ' +
    'Bez parametrů projde všechny kresby, s viewId nebo sectionId jen jednu. Vadný prvek jde smazat ' +
    '(selection.delete) nebo opravit; podrobnosti o odkazech do prázdna dá model.integrity. Nic nemění.',
  group: 'Kontrola',
  params: S.object(
    {
      viewId: { type: 'string', description: 'jen tento půdorys' },
      sectionId: { type: 'string', description: 'jen tento řez / pohled' },
    },
    [],
  ),
  run: (m, p) => skippedDrawings(m, p),
});
