// Přepnutí stylu odloží místní úpravy zobrazení a návrat je vrátí (view/by-style.ts): program řekne, které to byly,
// ať vzhled nezmizí potichu (nález z praxe 2026-12-30).
import type { Model } from '../../model/types.ts';
import { viewDiff } from '../../view/diff.ts';
import type { GraphicView } from '../../view/types.ts';

/** Kolik úprav se vyjmenuje. */
const SHOWN = 3;

/** Názvy místních úprav pohledu; filtr rekonstrukce při přepnutí stylu zůstává. */
function localNames(m: Model, v: GraphicView): string | null {
  // Filtr rekonstrukce zůstává a kombinaci vrstev přepnutí neodkládá (má vlastní větu).
  const all = viewDiff(m.display, v).filter((e) => e.part !== 'phase' && e.part !== 'layerCombination');
  if (!all.length) return null;
  const more = all.length > SHOWN ? ` a další (${all.length - SHOWN})` : '';
  return `${all
    .slice(0, SHOWN)
    .map((e) => e.label)
    .join(', ')}${more}`;
}

/** Co se s úpravami stalo při přepnutí stylu pohledu `was` → `now`. */
export function styleNotes(m: Model, was: GraphicView, now: GraphicView): string[] {
  if (was.styleId === now.styleId) return [];
  const style = (id: string) => m.display.styles[id]?.name ?? '?';
  // Jen skutečně ztracená kombinace: 3D pohled si ji při přepnutí nechává.
  const combo =
    !now.layerCombinationId && viewDiff(m.display, was).find((e) => e.part === 'layerCombination');
  const [left, back] = [localNames(m, was), localNames(m, now)];
  return [
    ...(left
      ? [
          `${was.name}: místní úpravy zobrazení (${left}) zůstaly u stylu ${style(was.styleId)}, s ním se vrátí.`,
        ]
      : []),
    ...(back
      ? [`${was.name}: se stylem ${style(now.styleId)} se vrátily jeho místní úpravy (${back}).`]
      : []),
    ...(combo
      ? [`${was.name}: ${combo.label} se zrušila, vrstvy jsou podle stylu ${style(now.styleId)}.`]
      : []),
  ];
}
