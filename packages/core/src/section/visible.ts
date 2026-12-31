// Prvky viditelné v řezu / pohledu: hlavní model, viditelná vrstva kategorie a funkce grafiky (filtr
// rekonstrukce, pravidlo „skrýt“, přepisy). Skryté stěny se nenapojují (jako v půdorysu, visible-walls.ts)
// a otvor skrytý filtrem rekonstrukce stěnu nevyřízne (probourání ve stávajícím stavu). Model se nemění.
import { shownBoxes, type ShownBox } from '../beam-box/facts.ts';
import { shownCeilings, type ShownCeiling } from '../ceiling/shown.ts';
import { sectionFootings, type SectionFooting } from '../footing/section.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { removeElements, removeOpenings, removeRelations } from '../model/update.ts';
import { modelForReveals, revealLooks } from '../reveal/style.ts';
import { openingFacts } from '../opening/draw.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { allBeams } from '../beam/queries.ts';
import type { Beam } from '../beam/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { scopeShows } from '../layered/scope.ts';
import { viewShows } from '../view/hidden.ts';
import type { Section } from './types.ts';

export interface SectionElements {
  /** Model bez skrytých stěn, jejich napojení a skrytých otvorů (pro geometrii). */
  readonly model: Model;
  readonly walls: readonly { readonly wall: Wall; readonly g: ElementGraphics }[];
  readonly slabs: readonly { readonly slab: Slab; readonly g: ElementGraphics }[];
  readonly roofs: readonly { readonly roof: Roof; readonly g: ElementGraphics }[];
  readonly beams: readonly { readonly beam: Beam; readonly g: ElementGraphics }[];
  readonly footings: readonly SectionFooting[];
  readonly ceilings: readonly ShownCeiling[];
  readonly boxes: readonly ShownBox[];
}

function shown<T extends Wall | Slab | Roof | Beam>(model: Model, s: Section, items: readonly T[]) {
  const out: { el: T; g: ElementGraphics }[] = [];
  const hidden = new Set<Id>();
  for (const el of items) {
    if (el.variant.kind !== 'main') continue;
    // Skrytý (i dočasně) prvek se nekreslí, ale v modelu zůstane (napojení a ořezy ostatních se nemění).
    if (!viewShows(model, s, el.id)) continue;
    const g = resolveGraphics(model.display, s, elementFacts(model, el));
    if (categoryState(model.display, s, el.category).visible && g.effect.visible) {
      // Jen jádro nosných: nenosná stěna a deska se nekreslí, napojení ostatních se nemění.
      if (el.category === 'beam' || scopeShows(model, el, g)) out.push({ el, g });
    } else hidden.add(el.id);
  }
  return { out, hidden };
}

const known = modelMemo(
  () => '',
  () => new WeakMap<Section, SectionElements>(),
);

/**
 * Prvky řezu; jednou pro model a řez (fronta 32-1). Kresba, výběr i přichytávání tak dostanou týž model bez
 * skrytých prvků a mezipaměti podle modelu platí pro všechny tři.
 */
export function sectionElements(model: Model, s: Section): SectionElements {
  const ofModel = known(model);
  const hit = ofModel.get(s);
  if (hit) return hit;
  const out = findElements(model, s);
  ofModel.set(s, out);
  return out;
}

function findElements(model: Model, s: Section): SectionElements {
  countWork('sectionElements');
  const w = shown(model, s, allWalls(model));
  const sl = shown(model, s, allSlabs(model));
  const rf = shown(model, s, allRoofs(model));
  const bm = shown(model, s, allBeams(model));
  const gone = Object.values(model.relations).filter(
    (r) =>
      r.kind === 'wall-connection' && (w.hidden.has(r.relating.wallId) || w.hidden.has(r.related.wallId)),
  );
  let m = w.hidden.size
    ? removeRelations(
        removeElements(model, w.hidden),
        gone.map((r) => r.id),
      )
    : model;
  const hiddenOpenings = Object.values(m.openings).filter(
    (o) => !resolveGraphics(model.display, s, openingFacts(model, o)).effect.visible,
  );
  if (hiddenOpenings.length)
    m = removeOpenings(
      m,
      hiddenOpenings.map((o) => o.id),
    );
  return {
    // Omítka a zateplení v ostění skryté stylem (reveal/style.ts).
    model: modelForReveals(m, revealLooks(m, s)),
    walls: w.out.map(({ el, g }) => ({ wall: el, g })),
    slabs: sl.out.map(({ el, g }) => ({ slab: el, g })),
    roofs: rf.out.map(({ el, g }) => ({ roof: el, g })),
    beams: bm.out.map(({ el, g }) => ({ beam: el, g })),
    footings: sectionFootings(model, s),
    ceilings: shownCeilings(model, s),
    boxes: shownBoxes(model, s),
  };
}
