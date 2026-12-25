// Základy po příkazu (základ 4, návrh základů 3.4): pas jde za stěnou a patka za sloupkem sama (počítají se z nich),
// tady se řeší jen vztahy. Smazaná stěna nebo sloupek vezme svůj základ s sebou; ručně upravený zůstane samostatně
// na svém místě. Stěna ani sloupek se od základu nikdy nehnou.
import { dimensionOutlineIds } from '../dimension/outline-ref.ts';
import type { ElementBase, Model } from '../model/types.ts';
import { omitIds, removeDimensions } from '../model/update.ts';
import { withFoundationLayer } from '../style/presets/foundation-layer.ts';
import { withDetached } from './detach.ts';
import { solvedFooting } from './foundation.ts';
import { isFootingLabel } from './label-place.ts';
import { footingMark, foundationRelations } from './resolve.ts';
import type { Footing } from './types.ts';

const name = (m: Model, f: Footing) => `Základ ${footingMark(m, f)}`;

function lostHost(before: Model, m: Model, f: Footing, notes?: string[]): Model {
  const pad = m.footingTypes[f.typeId]?.shape === 'pad';
  const old = f.manual
    ? solvedFooting({ ...before, footings: { ...before.footings, [f.id]: f } }, f.id)
    : null;
  if (old) {
    notes?.push(`${name(m, f)} zůstal bez ${pad ? 'sloupku' : 'stěny'} – je ručně upravený.`);
    return withDetached(m, old);
  }
  const rel = foundationRelations(m).filter((r) => r.footingId === f.id);
  notes?.push(`${name(m, f)} zanikl ${pad ? 'se svým sloupkem' : 'se svou stěnou'}.`);
  return {
    ...m,
    footings: omitIds(m.footings, [f.id]),
    relations: omitIds(
      m.relations,
      rel.map((r) => r.id),
    ),
  };
}

/** Podlaží jde za hostitelem vždy, stav (bourání) dokud ho základ měl stejný jako hostitel. */
function withHost(before: Model, m: Model, f: Footing, host: ElementBase): Model {
  const was = before.elements[host.id];
  const status = was && was.status === f.status ? host.status : f.status;
  if (f.storeyId === host.storeyId && f.status === status) return m;
  return { ...m, footings: { ...m.footings, [f.id]: { ...f, storeyId: host.storeyId, status } } };
}

/** Kóty a popisky zaniklých základů zaniknou s nimi. */
function withoutGone(before: Model, model: Model): Model {
  const gone = new Set(Object.keys(before.footings).filter((id) => !model.footings[id]));
  if (!gone.size) return model;
  const labels = Object.values(model.drafts).filter(
    (d) => isFootingLabel(d) && d.shape.kind === 'label' && gone.has(d.shape.link?.elementId ?? ''),
  );
  const drafts = omitIds(
    model.drafts,
    labels.map((d) => d.id),
  );
  const m = labels.length ? { ...model, drafts } : model;
  const dims = Object.values(m.dimensions).filter((d) => dimensionOutlineIds(d).some((id) => gone.has(id)));
  return dims.length
    ? removeDimensions(
        m,
        dims.map((d) => d.id),
      )
    : m;
}

/** Skupina vrstev Základy přijde do projektu až s prvním základem (projekt bez základů se nemění). */
function withLayer(m: Model): Model {
  if (!Object.keys(m.footings).length) return m;
  const openings = Object.values(m.footings).some((f) => f.openings?.length);
  const earth = Object.values(m.footings).some((f) => m.footingTypes[f.typeId]?.earthStrip);
  const display = withFoundationLayer(m.display, { openings, earth });
  return display === m.display ? m : { ...m, display };
}

export function followFootings(before: Model, m: Model, notes?: string[]): Model {
  const same =
    before.elements === m.elements &&
    before.footings === m.footings &&
    before.footingTypes === m.footingTypes &&
    before.relations === m.relations;
  if (same) return m;
  let out = m;
  for (const r of foundationRelations(m)) {
    const f = out.footings[r.footingId];
    const host = out.elements[r.hostId];
    if (!f) out = { ...out, relations: omitIds(out.relations, [r.id]) };
    else if (host?.category !== 'wall' && host?.category !== 'beam') out = lostHost(before, out, f, notes);
    else out = withHost(before, out, f, host);
  }
  return withLayer(withoutGone(before, out));
}
