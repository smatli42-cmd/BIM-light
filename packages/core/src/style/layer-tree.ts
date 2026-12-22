// Strom vrstev (navrh-hladiny-kategorie 4.1): kategorie → podkategorie. Prvek patří do nejužší vrstvy, která na
// něj sedí (kategorie prvku nebo pravidlo shody `match`); je vidět, když je vidět jeho vrstva i všichni její
// rodiči (zamčený rodič zamkne děti). Anotace navíc jen se svou skupinou anotací (dvě osy, 4.4).
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import type { DisplaySettings, Layer, LayerState, SectionPurpose, Style } from './types.ts';

/** Co se hledá ve stromu: modelový prvek (kategorie, druh) nebo anotace (druh, účel řezu, tvar 2D kresby). */
export interface LayerSubject {
  readonly kind?: string;
  readonly category?: Category | null;
  readonly sectionKind?: 'section' | 'elevation';
  readonly purpose?: SectionPurpose;
  readonly shape?: string;
  /** Popiska prvku: druh popisovaného prvku. */
  readonly label?: string;
}

const VISIBLE: LayerState = { visible: true, locked: false };

interface TreeIndex {
  readonly depth: ReadonlyMap<Id, number>;
  readonly ordered: readonly Layer[];
}

const cache = new WeakMap<Readonly<Record<Id, Layer>>, TreeIndex>();

function index(layers: Readonly<Record<Id, Layer>>): TreeIndex {
  const hit = cache.get(layers);
  if (hit) return hit;
  const depth = new Map<Id, number>();
  const of = (l: Layer, guard = 0): number => {
    const known = depth.get(l.id);
    if (known !== undefined) return known;
    const parent = l.parentId ? layers[l.parentId] : undefined;
    const d = parent && guard < 20 ? of(parent, guard + 1) + 1 : 0;
    depth.set(l.id, d);
    return d;
  };
  const all = Object.values(layers);
  all.forEach((l) => of(l));
  // Nejhlubší a nejpřesnější první: první shoda = nejužší podkategorie (Texty před Čárami a šrafami).
  const score = (l: Layer) => (depth.get(l.id) ?? 0) * 10 + Object.keys(l.match ?? {}).length;
  const ordered = [...all].sort((a, b) => score(b) - score(a));
  const out = { depth, ordered };
  cache.set(layers, out);
  return out;
}

/** Cesta od vrstvy ke kořeni (vrstva první). */
export function layerPath(display: DisplaySettings, layerId: Id): Layer[] {
  const out: Layer[] = [];
  let l: Layer | undefined = display.layers[layerId];
  while (l && out.length < 20) {
    out.push(l);
    l = l.parentId ? display.layers[l.parentId] : undefined;
  }
  return out;
}

/** Hloubka vrstvy ve stromu (kořen 0). */
export const layerDepth = (display: DisplaySettings, layerId: Id): number =>
  index(display.layers).depth.get(layerId) ?? 0;

/** Děti vrstvy v pořadí vzniku; `null` = kořeny. */
export function layerChildren(display: DisplaySettings, parentId: Id | null): Layer[] {
  return Object.values(display.layers).filter((l) => (l.parentId ?? null) === parentId);
}

function matches(l: Layer, s: LayerSubject): boolean {
  if (l.kind !== 'category') return false;
  const m = l.match;
  if (!m) return !!s.category && l.categories.includes(s.category);
  if (l.categories.length && !(s.category && l.categories.includes(s.category))) return false;
  if (m.kinds && !(s.kind && m.kinds.includes(s.kind))) return false;
  if (m.sectionKind && s.sectionKind !== m.sectionKind) return false;
  if (m.purposes && !m.purposes.includes(s.purpose ?? 'building')) return false;
  if (m.labels && !(s.label && m.labels.includes(s.label))) return false;
  if (m.shapes && !(s.shape && m.shapes.includes(s.shape))) return false;
  return true;
}

/** Nejužší vrstva stromu, do které prvek patří; nesedí-li žádná, undefined. */
export function layerForSubject(display: DisplaySettings, subject: LayerSubject): Layer | undefined {
  return index(display.layers).ordered.find((l) => matches(l, subject));
}

const withHalftone = (visible: boolean, locked: boolean, halftone: boolean): LayerState =>
  halftone ? { visible, locked, halftone } : { visible, locked };

/**
 * Stav po cestě stromu: vidět jen, když je vidět celá cesta; zamčený kterýkoli rodič zamkne; šedý kterýkoli
 * rodič zešedne celou větev (Revit: Halftone kategorie platí i pro podkategorie).
 */
export function pathState(display: DisplaySettings, layerId: Id, own: (id: Id) => LayerState): LayerState {
  let visible = true;
  let locked = false;
  let halftone = false;
  for (const l of layerPath(display, layerId)) {
    const st = own(l.id);
    visible &&= st.visible;
    locked ||= st.locked;
    halftone ||= !!st.halftone;
  }
  return withHalftone(visible, locked, halftone);
}

/** Spojí dva stavy (kategorie ∧ skupina anotací); šedá z kterékoli osy. */
export const bothStates = (a: LayerState, b: LayerState): LayerState =>
  withHalftone(a.visible && b.visible, a.locked || b.locked, !!(a.halftone || b.halftone));

export { VISIBLE as VISIBLE_LAYER_STATE };

/** Účel nového řezu nakresleného v pohledu se stylem (sada Nábytek → nábytek), jinak stavební. */
export const purposeForStyle = (style: Style | undefined): SectionPurpose =>
  style?.sectionPurpose ?? 'building';
