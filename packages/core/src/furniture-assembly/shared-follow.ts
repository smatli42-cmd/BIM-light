// Společné díly po příkazu (A5c, akceptační list 1, 2, Rozhodl Code A5c-4): díl se přepočte z kusů sestavy
// (širší kus = delší deska), díl zaniklé sestavy zmizí s upozorněním, kusy pod společným soklem skryjí
// vlastní sokl (po zrušení soklu se vrátí) a díly dostanou označení A05.S1, S2… v pořadí vzniku.
import { omitIds } from '../model/update.ts';
import { rebuildCabinet, spacesOf } from '../cabinet/spaces.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { placeShared } from './shared-place.ts';
import { followSideCuts } from './side-cuts.ts';
import { rangeMembers } from './shared-range.ts';

/** Společné díly sestavy (atypy s vazbou `shared`) v pořadí vzniku. */
export const sharedParts = (m: Model, assemblyId: Id): Cabinet[] =>
  Object.values(m.cabinets ?? {}).filter((c) => c.shared?.assemblyId === assemblyId);

export const isSharedPart = (m: Model, id: Id): boolean => !!m.cabinets?.[id]?.shared;

/** Krajní kus rozsahu, který už v sestavě není (smazaný, vyjmutý), se zapomene – díl vezme řadu od kraje. */
function withEnds(m: Model, c: Cabinet): Cabinet {
  const s = c.shared;
  const ids = s && m.furnitureAssemblies?.[s.assemblyId]?.memberIds;
  if (!s || !ids || ((!s.from || ids.includes(s.from)) && (!s.to || ids.includes(s.to)))) return c;
  const { from, to, ...rest } = s;
  const ends = { ...(from && ids.includes(from) && { from }), ...(to && ids.includes(to) && { to }) };
  return { ...c, shared: { ...rest, ...ends } };
}

function placed(m: Model, notes?: string[]): Model {
  let cabinets: Record<Id, Cabinet> | undefined;
  const gone: Id[] = [];
  for (const old of Object.values(m.cabinets)) {
    if (!old.shared) continue;
    const c = withEnds(m, old);
    const next = placeShared(m, c);
    if (next === old) continue;
    cabinets ??= { ...m.cabinets };
    if (next) cabinets[c.id] = next;
    else {
      gone.push(c.id);
      notes?.push(`${c.name} ${c.mark} zanikl – sestava nemá kusy, přes které vede.`);
    }
  }
  return cabinets ? { ...m, cabinets: omitIds(cabinets, gone) } : m;
}

/** Kusy pod společným soklem (jejich vlastní sokl se skryje). */
function plinthCovered(m: Model): Set<Id> {
  const out = new Set<Id>();
  for (const c of Object.values(m.cabinets)) {
    const s = c.shared;
    const a = s?.kind === 'plinth' ? m.furnitureAssemblies?.[s.assemblyId] : undefined;
    if (s && a) for (const x of rangeMembers(m, a, s)) out.add(x.id);
  }
  return out;
}

function withPlinth(c: Cabinet, hide: boolean): Cabinet {
  if (!c.corpus || !!c.plinthShared === hide) return c;
  const removed = c.removed ?? [];
  if (hide && (removed.includes('plinth') || !c.boards.some((b) => b.gen === 'plinth'))) return c;
  const next = hide
    ? { ...c, plinthShared: true, removed: [...removed, 'plinth'] }
    : { ...c, plinthShared: undefined, removed: removed.filter((k) => k !== 'plinth') };
  const { plinthShared, ...rest } = next;
  return rebuildCabinet(plinthShared ? next : rest, c.corpus, spacesOf(c));
}

/** Skříň vyňatá ze sestavy: místo společného soklu má zase svůj. */
export const withOwnPlinth = (c: Cabinet): Cabinet => withPlinth(c, false);

function plinths(m: Model): Model {
  const covered = plinthCovered(m);
  let cabinets = m.cabinets;
  for (const c of Object.values(m.cabinets)) {
    const next = withPlinth(c, covered.has(c.id));
    if (next !== c) cabinets = { ...cabinets, [c.id]: next };
  }
  return cabinets === m.cabinets ? m : { ...m, cabinets };
}

function marks(m: Model): Model {
  let cabinets = m.cabinets;
  for (const a of Object.values(m.furnitureAssemblies ?? {}))
    sharedParts(m, a.id).forEach((c, i) => {
      const mark = `${a.mark}.S${i + 1}`;
      if (c.mark !== mark) cabinets = { ...cabinets, [c.id]: { ...c, mark } };
    });
  return cabinets === m.cabinets ? m : { ...m, cabinets };
}

/** Společné díly srovnané s kusy sestav (běží v followAssemblies po označení členů). */
export const followSharedParts = (m: Model, notes?: string[]): Model =>
  marks(followSideCuts(placed(plinths(m), notes)));
