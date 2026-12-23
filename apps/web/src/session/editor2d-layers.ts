// Stav hladin v okně Editoru 2D (ED2b, AutoCAD Layer on/off a lock): skrytá hladina se v okně nekreslí,
// zamčená se kreslí, ale nejde vybrat ani upravit. Je to jen pohled okna (neukládá se) – viditelnost
// a šedou kresby v pohledech dál řídí strom vrstev (Rozhodl Code ED2b). Aktuální hladina nové kresby
// je `draftDefaults(s).layerId`.
import type { DraftItem, Id, Model } from '@bim-light/core';
import { draftDefaults } from './draft-defaults.ts';
import type { Session } from './session.ts';

interface LayerView {
  hidden: Set<Id>;
  locked: Set<Id>;
}

const views = new WeakMap<Session, LayerView>();

/** Zavření okna: další symbol se otevře se všemi hladinami. */
export const resetEditorLayers = (s: Session) => void views.delete(s);

export function editorLayerView(s: Session): LayerView {
  let v = views.get(s);
  if (!v) views.set(s, (v = { hidden: new Set(), locked: new Set() }));
  return v;
}

/** Kreslí se položka v okně (hladina nevypnutá)? */
export const shownInEditor = (s: Session, d: DraftItem): boolean =>
  !editorLayerView(s).hidden.has(d.annotationLayerId);

/** Jde položku vybrat a upravit (hladina viditelná a odemčená)? */
export const pickableInEditor = (s: Session, d: DraftItem): boolean =>
  shownInEditor(s, d) && !editorLayerView(s).locked.has(d.annotationLayerId);

/** Přepne skrytí / zámek hladiny; z výběru odejdou položky, které už vybrat nejdou. */
export function toggleEditorLayer(s: Session, what: 'hidden' | 'locked', id: Id) {
  const set = editorLayerView(s)[what];
  if (set.has(id)) set.delete(id);
  else set.add(id);
  const keep = s.selection.drafts.filter((d) => {
    const it = s.model.drafts[d];
    return it ? pickableInEditor(s, it) : false;
  });
  if (keep.length !== s.selection.drafts.length) s.selection.only('draftIds', keep);
  s.changed();
}

/** Výchozí hladina nové kresby (jako jádro draftLayer: „Kresba 2D“, jinak první skupina anotací). */
export function defaultDraftLayer(m: Model): Id | null {
  const ann = Object.values(m.display.layers).filter((l) => l.kind === 'annotation');
  return (ann.find((l) => l.name === 'Kresba 2D') ?? ann[0])?.id ?? null;
}

/** Aktuální hladina nové kresby (zvolená, jinak výchozí). */
export function currentDraftLayer(s: Session): Id | null {
  const id = draftDefaults(s).layerId;
  return id && s.model.display.layers[id] ? id : defaultDraftLayer(s.model);
}
