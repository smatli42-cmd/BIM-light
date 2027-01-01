// Vlastní vzhled prvku pro info box: co má prvek jinak než styl (všude a v tomto pohledu), slovy, nabídka šraf
// a návrat ke stylu.
import { HATCH_LIBRARY, isModelHatch, type GraphicEffect, type Id } from '@bim-light/core';
import { oneStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import type { PreviewOption } from '../line-pick/PreviewSelect.tsx';
import { slovo } from '../../session/sada-okna.ts';

/** Pero čar vlastní šrafy: nejtenčí z tabulky per, jako u materiálů. */
export const HATCH_PEN = 1;

/** Přepis prvku: všude, nebo jen v tomto pohledu; null = prvek ho nemá. */
export function ownLook(s: Session, id: Id, view: boolean): GraphicEffect | null {
  if (view) return s.view.elementOverrides[id] ?? null;
  const el = s.model.rooms[id] ?? s.model.elements[id];
  return (el && 'graphicOverride' in el && el.graphicOverride) || null;
}

const NAMES: Readonly<Partial<Record<keyof GraphicEffect, string>>> = {
  lineColor: 'barva čar',
  lineType: 'typ čáry',
  cutPen: 'tloušťka obrysu',
  projectionPen: 'tloušťka v pohledu',
  layerPen: 'tloušťka hranic vrstev',
  fillColor: 'výplň',
  hatch: 'šrafa',
  transparency: 'průhlednost',
  surfaceColor: 'barva ve 3D',
  visible: 'viditelnost',
};

function names(s: Session, ids: readonly Id[], view: boolean): string {
  const keys = new Set(
    ids.flatMap((id) => Object.keys(ownLook(s, id, view) ?? {}) as (keyof GraphicEffect)[]),
  );
  return [...new Set([...keys].map((k) => NAMES[k] ?? 'podrobnosti kresby'))].join(', ');
}

/** „všude: barva čar, šrafa; v tomto pohledu: výplň“, prázdné = všechno podle stylu. */
export function lookText(s: Session, ids: readonly Id[]): string {
  const [all, view] = [names(s, ids, false), names(s, ids, true)];
  return [all && `všude: ${all}`, view && `v tomto pohledu: ${view}`].filter(Boolean).join('; ');
}

/** Vrátit podle stylu: zruší přepis všude i v tomto pohledu jedním krokem. */
export function withoutLook(s: Session, ids: readonly Id[]) {
  const all = ids.filter((id) => ownLook(s, id, false));
  const view = ids.filter((id) => ownLook(s, id, true));
  oneStep(s, slovo('Vrátit vzhled podle stylu', 'Vrátit vzhled podle sady'), () => {
    if (all.length) s.run('element.setGraphicOverride', { elementIds: all, effect: null });
    if (view.length)
      s.run('element.setGraphicOverride', { elementIds: view, effect: null, viewId: s.viewId });
  });
}

/** Šrafy řezu z projektu a z knihovny podle názvu; null = podle stylu. */
export function hatchOptions(s: Session, byStyle: string): PreviewOption<string | null>[] {
  const all = new Map([...HATCH_LIBRARY, ...Object.values(s.model.display.hatches)].map((h) => [h.id, h]));
  const list = [...all.values()]
    .filter((h) => !isModelHatch(h))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  return [
    { value: null, label: byStyle },
    ...list.map((h) => ({ value: h.id as string | null, label: h.name })),
  ];
}
