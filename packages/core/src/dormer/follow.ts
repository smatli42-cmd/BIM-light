// Navázaný přepočet vikýřů po každém příkazu (základ 16, jako krov): změní-li se hlavní střecha, vikýř,
// typy nebo podlaží, díly se přepočítají. Díl, který příkaz změnil sám (ručně upravená stěna, střecha vikýře),
// se zamkne – generátor ho dál nepřepíše; smazaný díl si vikýř zapamatuje. Smazaná hlavní střecha zruší
// vikýř i jeho odemčené díly, zamčené zůstanou jako ruční prvky.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import {
  omitIds,
  putElements,
  putSlabOpenings,
  removeElements,
  removeOpenings,
  removeSlabOpenings,
} from '../model/update.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { dormerElements, dormerHoles, generateDormer } from './generate.ts';
import type { Dormer } from './types.ts';

const SHARED = ['roofTypes', 'wallTypes', 'compositions', 'storeys', 'roofFrames'] as const;

type Part = Element | SlabOpening;

const partsOf = (m: Model, id: Id): Part[] => [...dormerElements(m, id), ...dormerHoles(m, id)];
const current = (m: Model, id: Id): Part | undefined => m.elements[id] ?? m.slabOpenings[id];

function unlink<T extends Part>(p: T): T {
  const { generator: _g, ...rest } = p;
  return rest as T;
}

function putParts(m: Model, parts: readonly Part[]): Model {
  const els = parts.filter((p): p is Element => p.category !== 'opening');
  const holes = parts.filter((p): p is SlabOpening => p.category === 'opening');
  return putSlabOpenings(putElements(m, els), holes);
}

/** Zruší vikýř: odemčené díly zmizí, zamčené zůstanou bez vazby na generátor. */
export function dropDormer(m: Model, d: Dormer): Model {
  const parts = partsOf(m, d.id);
  const loose = parts.filter((p) => !p.generator?.locked).map((p) => p.id);
  const kept = parts.filter((p) => p.generator?.locked).map(unlink);
  const gone = new Set(loose);
  // Okna v mazaném čele zaniknou s ním (jako při smazání stěny).
  const hosted = Object.values(m.openings)
    .filter((o) => gone.has(o.hostId))
    .map((o) => o.id);
  const out = putParts(removeOpenings(removeSlabOpenings(removeElements(m, loose), loose), hosted), kept);
  return { ...out, dormers: omitIds(out.dormers, [d.id]) };
}

/** Díly, které příkaz změnil nebo smazal (vikýř ani hlavní střecha se nezměnily). */
function manualEdits(before: Model, after: Model, d: Dormer): { lock: Part[]; lost: string[] } {
  if (before.dormers?.[d.id] !== d || before.elements[d.roofId] !== after.elements[d.roofId])
    return { lock: [], lost: [] };
  const lock: Part[] = [];
  const lost: string[] = [];
  for (const p of partsOf(before, d.id)) {
    const now = current(after, p.id);
    if (!now) lost.push(p.generator?.key ?? '');
    else if (now !== p && now.generator && !now.generator.locked)
      lock.push({ ...now, generator: { ...now.generator, locked: true } });
  }
  return { lock, lost: lost.filter(Boolean) };
}

export function followDormers(before: Model, after: Model, newId: IdGenerator): Model {
  const dormers = Object.values(after.dormers ?? {});
  if (!dormers.length) return after;
  const shared = SHARED.some((k) => before[k] !== after[k]);
  if (!shared && before.elements === after.elements && before.dormers === after.dormers) return after;
  let m = after;
  for (const d0 of dormers) {
    if (!after.elements[d0.roofId]) {
      m = dropDormer(m, d0);
      continue;
    }
    const { lock, lost } = manualEdits(before, after, d0);
    if (lock.length) m = putParts(m, lock);
    const d = lost.length ? { ...d0, removed: [...new Set([...d0.removed, ...lost])] } : d0;
    if (d !== d0) m = { ...m, dormers: { ...m.dormers, [d.id]: d } };
    const changed = before.dormers?.[d.id] !== d0 || before.elements[d.roofId] !== after.elements[d.roofId];
    if (changed || shared || lost.length) m = generateDormer(m, d, newId);
  }
  return m;
}
