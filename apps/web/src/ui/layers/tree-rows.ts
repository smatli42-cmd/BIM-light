// Řádky panelu Vrstvy bez DOM: co je ve stromu vidět (rozbalení, hledání, oddíl Skupiny anotací), skok na
// vrstvu podle písmene a sousední řádky. Rozbalení si pamatuje rozhraní, ne model (navrh-hladiny-kategorie 4.5).
import {
  HATCH_ROOT,
  layerChildren,
  layerPath,
  layersBelow,
  type DisplaySettings,
  type Id,
  type Layer,
} from '@bim-light/core';

/** Rozbalené vrstvy; drží se i po zavření panelu. */
export const openLayers = new Set<Id>();

/** Synonyma pro hledání (hladina, tag, popiska, značka – 4.5). */
const SYNONYMS: Readonly<Record<string, string>> = { hladina: 'vrstv', tag: 'popis', popiska: 'popis' };

/** Hledaný text tak, jak se porovnává s názvem (malá písmena, synonyma). */
export function searchTerm(query: string): string {
  const q = query.trim().toLowerCase();
  return SYNONYMS[q] ?? q;
}

/** Vrstvy, které hledání ukáže: shody, jejich rodiči i podkategorie (null = bez hledání). */
export function shownBySearch(d: DisplaySettings, term: string): Set<Id> | null {
  if (!term) return null;
  const out = new Set<Id>();
  for (const l of Object.values(d.layers)) {
    if (!l.name.toLowerCase().includes(term)) continue;
    for (const x of layerPath(d, l.id)) out.add(x.id);
    for (const c of layersBelow(d, l.id)) out.add(c.id);
  }
  return out;
}

const isHatch = (l: Layer) => l.key === HATCH_ROOT || l.key?.startsWith(`${HATCH_ROOT}.`) === true;

/** Kořeny stromu: bez Anotací ve 3D (`annotations`), bez Šraf, když je panel neumí (`hatches`). */
export const treeRoots = (d: DisplaySettings, annotations: boolean, hatches = true): Layer[] =>
  layerChildren(d, null).filter(
    (l) => l.kind === 'category' && (annotations || l.key !== 'ann') && (hatches || !isHatch(l)),
  );

/** Skupiny anotací (oddíl pod stromem). */
export const annotationGroups = (d: DisplaySettings): Layer[] =>
  layerChildren(d, null).filter((l) => l.kind === 'annotation');

export interface TreeRow {
  readonly layer: Layer;
  readonly depth: number;
  readonly parentId: Id | null;
  readonly hasKids: boolean;
  readonly expanded: boolean;
  /** Oddíl: strom kategorií, nebo Skupiny anotací. */
  readonly part: 'tree' | 'groups';
  /** Vrstvy téže úrovně (Alt + klik „jen tato“). */
  readonly siblings: readonly Id[];
}

export interface TreeScope {
  /** Anotace a jejich skupiny (ne ve 3D). */
  readonly annotations: boolean;
  /** Co ukazuje hledání (null = bez hledání). */
  readonly shown: ReadonlySet<Id> | null;
  /** Je vrstva rozbalená? */
  isOpen(id: Id): boolean;
}

/** Řádky shora dolů, jak jsou v panelu. */
export function treeRows(d: DisplaySettings, scope: TreeScope): TreeRow[] {
  const out: TreeRow[] = [];
  const walk = (layers: readonly Layer[], depth: number, part: TreeRow['part']) => {
    const siblings = layers.map((l) => l.id);
    for (const layer of layers) {
      if (scope.shown && !scope.shown.has(layer.id)) continue;
      const kids = layerChildren(d, layer.id);
      const expanded = kids.length > 0 && scope.isOpen(layer.id);
      const parentId = layer.parentId ?? null;
      out.push({ layer, depth, parentId, hasKids: kids.length > 0, expanded, part, siblings });
      if (expanded) walk(kids, depth + 1, part);
    }
  };
  walk(treeRoots(d, scope.annotations), 0, 'tree');
  if (scope.annotations) walk(annotationGroups(d), 0, 'groups');
  return out;
}

/** Všechny vrstvy panelu i se sbalenými podkategoriemi (řádek Všechny vrstvy). */
export const allLayerIds = (d: DisplaySettings, annotations: boolean): Id[] =>
  [...treeRoots(d, annotations), ...(annotations ? annotationGroups(d) : [])].flatMap((l) => [
    l.id,
    ...layersBelow(d, l.id).map((c) => c.id),
  ]);

/** Písmeno bez háčku a čárky: „s“ najde i Šrafy (na české klávesnici je š klávesa 3 = Skrytá). */
const fold = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Další řádek, jehož název začíná písmenem (dokola); −1 = žádný. */
export function rowByLetter(rows: readonly TreeRow[], from: number, letter: string): number {
  const c = fold(letter);
  for (let i = 1; i <= rows.length; i++) {
    const k = (from + i) % rows.length;
    if (fold(rows[k]?.layer.name ?? '').startsWith(c)) return k;
  }
  return -1;
}

/** Id řádků od jednoho po druhý včetně, na pořadí nezáleží (Shift + klik, tažení, výběr klávesami). */
export function rowRange(rows: readonly TreeRow[], a: number, b: number): Id[] {
  return rows.slice(Math.min(a, b), Math.max(a, b) + 1).map((r) => r.layer.id);
}

/** Tvar slova vrstva podle počtu: 1 vrstva, 4 vrstvy, 5 vrstev. */
export const layersWord = (n: number): string =>
  `${n} ${n === 1 ? 'vrstva' : n > 1 && n < 5 ? 'vrstvy' : 'vrstev'}`;
