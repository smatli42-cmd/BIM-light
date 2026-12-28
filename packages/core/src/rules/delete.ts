// Mazání podle průřezových pravidel (základ 7): co se smaže s prvkem, říká tabulka.
import { detachWallsFromRoofs } from '../wall-roof/attach.ts';
import { dimensionOpeningIds, dimensionWallIds } from '../dimension/measure.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { dropWallCoverings } from '../covering/face-keys.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import {
  putSlabOpenings,
  removeDimensions,
  removeDrains,
  removeElements,
  removeOpenings,
  removeRelations,
  removeSlabOpenings,
} from '../model/update.ts';
import { rulesFor } from './cross-rules.ts';
import { unjoinFromRoofs } from './roof-links.ts';
import { allConnections } from '../wall/queries.ts';
import { detachWallsFrom } from '../wall-height/attach.ts';
import { pruneOutlineDimensions } from '../dimension/outline-ref.ts';
import { settleAnchors } from '../level-dim/anchor.ts';
import type { LevelRef } from '../level-dim/types.ts';

/** Délkové kóty v řezu, jejichž některý cíl `hit` označí, zaniknou. */
function withoutSectionDims(m: Model, hit: (r: SectionDimRef) => boolean): Model {
  const rest = Object.entries(m.sectionDims).filter(([, d]) => !hit(d.a) && !hit(d.b));
  return { ...m, sectionDims: Object.fromEntries(rest) };
}

/** Výškové kóty parapetu a nadpraží smazaných otvorů zaniknou (jako kóty k hranám prvků). */
function withoutOpeningLevels(m: Model, gone: ReadonlySet<Id>): Model {
  const ok = (d: { ref: { kind: string; openingId?: Id } }) =>
    d.ref.kind !== 'opening' || !gone.has(d.ref.openingId ?? '');
  const keep = <T extends { ref: { kind: string } }>(rec: Readonly<Record<Id, T>>) =>
    Object.fromEntries(Object.entries(rec).filter(([, d]) => ok(d)));
  const out = { ...m, levelDims: keep(m.levelDims), planLevelDims: keep(m.planLevelDims) };
  return withoutSectionDims(out, (r) => r.kind === 'opening' && gone.has(r.openingId));
}

/** Smaže otvory a s nimi kóty k jejich hranám (stěna se zacelí, protože se počítá z modelu). */
export function deleteOpenings(model: Model, ids: readonly Id[]): Model {
  const gone = new Set(ids);
  const m = withoutOpeningLevels(removeOpenings(model, gone), gone);
  if (!rulesFor('opening').onDelete.includes('dimensions')) return m;
  const dims = Object.values(m.dimensions).filter((d) => dimensionOpeningIds(d).some((o) => gone.has(o)));
  return removeDimensions(
    m,
    dims.map((d) => d.id),
  );
}

/** Otvory v deskách: smazaná deska zmizí z hostitelů; otvor bez hostitele zanikne. */
function unhostSlabOpenings(model: Model, gone: ReadonlySet<Id>): Model {
  const hit = Object.values(model.slabOpenings).filter((o) => o.hostIds.some((h) => gone.has(h)));
  const kept = hit.map((o) => ({ ...o, hostIds: o.hostIds.filter((h) => !gone.has(h)) }));
  const m = putSlabOpenings(
    model,
    kept.filter((o) => o.hostIds.length),
  );
  return removeSlabOpenings(
    m,
    kept.filter((o) => !o.hostIds.length).map((o) => o.id),
  );
}

/** Anotace navázané na smazané prvky zaniknou: výškové kóty k hranám, kóty v řezu, popisy skladby. */
function withoutAnnotationsOf(before: Model, gone: ReadonlySet<Id>): Model {
  // Kóta terénu u rohu mazané stěny zůstane jako volná na svém místě (RD-72).
  const input = settleAnchors(
    before,
    (_, a) => gone.has(a.wallId),
    () => null,
  );
  const keep = <T>(rec: Readonly<Record<Id, T>> | undefined, ok: (x: T) => boolean) =>
    Object.fromEntries(Object.entries(rec ?? {}).filter(([, x]) => ok(x)));
  // Hrana prvku i hranice vrstev jeho skladby (RD-51).
  const onGone = (r: LevelRef) => (r.kind === 'edge' || r.kind === 'layer') && gone.has(r.elementId);
  const model = withoutSectionDims(input, (r) => (r.kind === 'side' ? gone.has(r.elementId) : onGone(r)));
  return {
    ...model,
    levelDims: keep(input.levelDims, (d) => !onGone(d.ref)),
    planLevelDims: keep(input.planLevelDims, (d) => !onGone(d.ref)),
    compositionTags: keep(input.compositionTags, (t) => !gone.has(t.elementId)),
  };
}

/** Smaže prvky a vše, co s nimi podle tabulky zaniká. */
export function deleteElements(input: Model, ids: readonly Id[]): Model {
  const gone = new Set(ids);
  const model = withoutAnnotationsOf(input, gone);
  const cascade = new Set(
    ids.flatMap((id) => {
      const el = model.elements[id];
      return el ? rulesFor(el.category).onDelete : [];
    }),
  );
  // Stěny připojené vrškem k mazané desce se odpojí se stejnou výškou (desky D4, Revit).
  // Stěny připojené ke střeše se vrátí na svou výšku (střechy S3).
  let m = removeElements(
    unjoinFromRoofs(detachWallsFromRoofs(detachWallsFrom(model, gone), gone), gone),
    gone,
  );
  if (cascade.has('openings')) {
    const ops = Object.values(m.openings).filter((o) => gone.has(o.hostId));
    m = deleteOpenings(
      m,
      ops.map((o) => o.id),
    );
  }
  if (cascade.has('openings')) m = unhostSlabOpenings(m, gone);
  // Vpusti zaniknou se svou deskou (plocha-strecha P1).
  if (cascade.has('openings'))
    m = removeDrains(
      m,
      Object.values(m.drains)
        .filter((d) => gone.has(d.hostId))
        .map((d) => d.id),
    );
  if (cascade.has('connections')) {
    const rels = allConnections(m).filter((r) => gone.has(r.relating.wallId) || gone.has(r.related.wallId));
    m = removeRelations(
      m,
      rels.map((r) => r.id),
    );
  }
  if (cascade.has('dimensions')) {
    const dims = Object.values(m.dimensions).filter((d) => dimensionWallIds(d).some((w) => gone.has(w)));
    m = removeDimensions(
      m,
      dims.map((d) => d.id),
    );
  }
  if (cascade.has('tags')) {
    const wallTags = Object.fromEntries(Object.entries(m.wallTags).filter(([, t]) => !gone.has(t.wallId)));
    m = { ...m, wallTags };
  }
  // Povrchy místností na smazaných stěnách zaniknou (nález 27-4); kóty k hranám smazaných desek a otvorů
  // v deskách také (desky D4).
  return pruneOutlineDimensions(dropWallCoverings(m, gone));
}
