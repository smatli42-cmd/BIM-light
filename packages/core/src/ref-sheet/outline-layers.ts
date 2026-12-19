// Výchozí hladiny obrysů (fronta-nalezu-2 PM5-5): má-li oblast hladinu nábytku (role furniture), obrysy se
// skládají jen z ní – židle a zařízení na jiných hladinách by desku rozbily na zlomky a `at` na ní nic
// nenašel. Bez hladiny nábytku platí všechny hladiny kresby (jako dřív). Odpověď nese used / others, ať AI
// vidí, co vynechala, a může zadat layers.
import { layerRole } from './layers.ts';
import { OUTLINE_SKIP_ROLES, outlineGeometry } from './outlines.ts';
import type { RefRegion } from './regions.ts';
import type { RefSheet } from './types.ts';

export interface RefOutlineLayers {
  /** Hladiny, ze kterých se obrysy skládají. */
  readonly used: readonly string[];
  /** Ostatní hladiny kresby v oblasti (bez kót, popisů, šraf, os, elektra a razítka). */
  readonly others: readonly string[];
}

/** Hladiny obrysů oblasti: zadané, jinak nábytek, jinak všechny hladiny kresby. */
export function outlineLayers(
  sheet: RefSheet,
  region: RefRegion | null,
  layers?: readonly string[],
): RefOutlineLayers {
  const present = [...new Set(outlineGeometry(sheet, region).map((it) => it.layer))].filter(
    (l) => !OUTLINE_SKIP_ROLES.includes(layerRole(l)),
  );
  const furniture = present.filter((l) => layerRole(l) === 'furniture');
  const used = layers?.length ? [...layers] : furniture.length ? furniture : present;
  return { used, others: present.filter((l) => !used.includes(l)) };
}
