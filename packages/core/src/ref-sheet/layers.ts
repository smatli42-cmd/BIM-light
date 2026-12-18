// Hladiny a barvy listu s navrženou rolí (navrh-pdf-podklad 4.4, Rozhodl Code 7): role se odhadne ze
// slovníku kořenů názvu hladiny. Slovník jsou data – rozšíření = nový řádek, ne nový kód.
import type { RefItem, RefSheet } from './types.ts';

export type RefLayerRole =
  | 'title'
  | 'dimension'
  | 'text'
  | 'hatch'
  | 'furniture'
  | 'construction'
  | 'electrical'
  | 'axis'
  | 'view'
  | 'other';

/** Kořeny názvů hladin podle role, v pořadí přednosti (bez diakritiky, malými písmeny). */
export const REF_LAYER_ROLES: readonly { readonly role: RefLayerRole; readonly roots: readonly string[] }[] =
  [
    { role: 'title', roots: ['razit', 'titl', 'ramec', 'frame', 'border'] },
    { role: 'dimension', roots: ['kot', 'dim'] },
    { role: 'text', roots: ['text', 'popis', 'txt', 'anno'] },
    { role: 'hatch', roots: ['sraf', 'hatch'] },
    { role: 'furniture', roots: ['nab', 'furn', 'mob'] },
    { role: 'construction', roots: ['konstr', 'sten', 'zed', 'wall', 'nosn'] },
    { role: 'electrical', roots: ['elek', 'elec'] },
    { role: 'axis', roots: ['osa', 'osy', 'axis', 'grid'] },
    { role: 'view', roots: ['pohled', 'view', 'elev'] },
  ];

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Navržená role hladiny podle názvu. */
export function layerRole(name: string): RefLayerRole {
  const n = plain(name);
  for (const r of REF_LAYER_ROLES) if (r.roots.some((root) => n.includes(root))) return r.role;
  return 'other';
}

export interface RefLayerInfo {
  readonly name: string;
  readonly role: RefLayerRole;
  readonly visible: boolean;
  /** Počty položek podle druhu (jen nenulové). */
  readonly counts: Readonly<Partial<Record<RefItem['kind'], number>>>;
  readonly colors: readonly string[];
}

export interface RefColorInfo {
  readonly color: string;
  readonly count: number;
  readonly layers: readonly string[];
}

/** Přehled hladin s rolí a počty (pro pdf_open). */
export function layerInfo(sheet: RefSheet): RefLayerInfo[] {
  return sheet.layers.map((l) => {
    const counts: Partial<Record<RefItem['kind'], number>> = {};
    const colors = new Set<string>();
    for (const it of sheet.items) {
      if (it.layer !== l.name) continue;
      counts[it.kind] = (counts[it.kind] ?? 0) + 1;
      colors.add(it.color);
    }
    return { name: l.name, role: layerRole(l.name), visible: l.visible, counts, colors: [...colors] };
  });
}

/** Přehled barev s počtem položek a hladinami, nejčastější první. */
export function colorInfo(sheet: RefSheet): RefColorInfo[] {
  const map = new Map<string, { count: number; layers: Set<string> }>();
  for (const it of sheet.items) {
    const c = map.get(it.color) ?? { count: 0, layers: new Set<string>() };
    c.count++;
    c.layers.add(it.layer);
    map.set(it.color, c);
  }
  return [...map.entries()]
    .map(([color, c]) => ({ color, count: c.count, layers: [...c.layers] }))
    .sort((a, b) => b.count - a.count);
}
