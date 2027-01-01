// Navázaný přepočet vikýřů po každém příkazu (základ 16, jako krov): změní-li se hlavní střecha, vikýř,
// typy nebo podlaží, díly se přepočítají. Díl, který příkaz změnil sám (ručně upravená stěna, střecha vikýře),
// se zamkne – generátor ho dál nepřepíše; smazaný díl si vikýř zapamatuje. Smazaná hlavní střecha zruší
// vikýř i jeho odemčené díly, zamčené zůstanou jako ruční prvky. Vikýř s čelem v líci fasády se přepočítá
// i při změně stěn podlaží (přerušení nadezdívky sleduje stěnu).
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Ceiling } from '../ceiling/types.ts';
import type { Element, Model } from '../model/types.ts';
import {
  omitIds,
  putElements,
  putOpenings,
  putSlabOpenings,
  removeOpenings,
  removeSlabOpenings,
} from '../model/update.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Opening } from '../opening/types.ts';
import { deleteElements } from '../rules/delete.ts';
import { CEILING_KEY, dormerCeiling } from './ceiling-part.ts';
import { dormerElements, dormerHoles, generateDormer } from './generate.ts';
import { withoutJoinsOf } from './joins.ts';
import { dormerGaps } from './knee-gap.ts';
import type { Dormer } from './types.ts';

const SHARED = ['roofTypes', 'wallTypes', 'compositions', 'storeys', 'roofFrames', 'dormerTypes'] as const;

type Part = Element | SlabOpening | Opening | Ceiling;

const partsOf = (m: Model, id: Id): Part[] => [
  ...dormerElements(m, id),
  ...dormerHoles(m, id),
  ...dormerGaps(m, id),
  ...[dormerCeiling(m, id)].filter((c) => c !== undefined),
];
const current = (m: Model, id: Id): Part | undefined =>
  m.elements[id] ?? m.slabOpenings[id] ?? m.openings[id] ?? m.ceilings[id];
const isGap = (p: Part): p is Opening => 'hostId' in p;

function unlink<T extends Part>(p: T): T {
  const { generator: _g, ...rest } = p;
  return rest as T;
}

function putParts(m: Model, parts: readonly Part[]): Model {
  const els = parts.filter((p): p is Element => p.category !== 'opening' && p.category !== 'ceiling');
  const ceilings = parts.filter((p): p is Ceiling => p.category === 'ceiling');
  const own = ceilings.length
    ? { ...m, ceilings: { ...m.ceilings, ...Object.fromEntries(ceilings.map((c) => [c.id, c])) } }
    : m;
  const holes = parts.filter((p): p is SlabOpening => p.category === 'opening' && !isGap(p));
  return putOpenings(putSlabOpenings(putElements(own, els), holes), parts.filter(isGap));
}

/** Zruší vikýř: odemčené díly zmizí, zamčené zůstanou bez vazby na generátor. */
export function dropDormer(m: Model, d: Dormer): Model {
  const parts = partsOf(m, d.id);
  const loose = parts.filter((p) => !p.generator?.locked).map((p) => p.id);
  const gone = new Set(loose);
  // Okna v mazaném čele zaniknou s ním (jako při smazání stěny), napojení rohů také.
  const hosted = Object.values(m.openings)
    .filter((o) => gone.has(o.hostId) || gone.has(o.id))
    .map((o) => o.id);
  const unjoined = withoutJoinsOf(m, loose);
  const cut = removeOpenings(removeSlabOpenings(deleteElements(unjoined, loose), loose), hosted);
  const ceilings = loose.filter((id) => cut.ceilings[id]);
  const rest = ceilings.length ? { ...cut, ceilings: omitIds(cut.ceilings, ceilings) } : cut;
  // Ponechané díly ve stavu po smazání ostatních: stěna už není přichycená ke střeše, která zmizela (RD-49).
  const kept = parts.flatMap((p) => (p.generator?.locked ? (current(rest, p.id) ?? []) : []));
  const out = putParts(rest, kept.map(unlink));
  return { ...out, dormers: omitIds(out.dormers, [d.id]) };
}

/** Vzhled dílu: generátor ho nepočítá a přepočet ho nechává. */
const LOOK: readonly string[] = ['graphicOverride', 'surfaces', 'planDisplay'];

/**
 * Změnil příkaz na dílu něco jiného než vzhled? Jen to je ruční úprava (nález 23-2): přepis grafiky nebo
 * plochy přepočet přežije a díl se kvůli němu nezamyká; stejná hodnota v novém objektu také není úprava.
 */
function touched(was: Part, now: Part): boolean {
  const [a, b] = [was, now] as unknown as [Record<string, unknown>, Record<string, unknown>];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].some(
    (k) => !LOOK.includes(k) && a[k] !== b[k] && JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}

/** Díly, které příkaz změnil nebo smazal (vikýř ani hlavní střecha se nezměnily). */
function manualEdits(before: Model, after: Model, d: Dormer): { lock: Part[]; lost: string[] } {
  // Změna typu vikýře (dormerType.update) přestaví díly sama – nejsou to ruční úpravy.
  const typeChanged = before.dormerTypes?.[d.settings.typeId] !== after.dormerTypes?.[d.settings.typeId];
  if (typeChanged || before.dormers?.[d.id] !== d || before.elements[d.roofId] !== after.elements[d.roofId])
    return { lock: [], lost: [] };
  const lock: Part[] = [];
  const lost: string[] = [];
  for (const p of partsOf(before, d.id)) {
    const now = current(after, p.id);
    if (!now) lost.push(p.generator?.key ?? '');
    else if (now !== p && now.generator && !now.generator.locked && touched(p, now))
      lock.push({ ...now, generator: { ...now.generator, locked: true } });
  }
  return { lock, lost: lost.filter(Boolean) };
}

/** Změnila se stěna podlaží mimo díly vikýře (nadezdívka pod čelem v líci fasády)? */
function storeyWallsChanged(before: Model, after: Model, d: Dormer): boolean {
  if (d.settings.front !== 'facade' || before.elements === after.elements) return false;
  const storeyId = after.elements[d.roofId]?.storeyId;
  const changed = (a: Model, b: Model) =>
    Object.values(a.elements).some(
      (e) =>
        e.category === 'wall' &&
        e.storeyId === storeyId &&
        e.generator?.generatorId !== d.id &&
        b.elements[e.id] !== e,
    );
  return changed(after, before) || changed(before, after);
}

/** Vikýř si pamatuje smazané díly; smazaný podhled = rovný podhled vypnutý. */
function withoutParts(d: Dormer, lost: readonly string[]): Dormer {
  const parts = lost.filter((k) => k !== CEILING_KEY);
  return {
    ...d,
    removed: [...new Set([...d.removed, ...parts])],
    ...(parts.length < lost.length && { settings: { ...d.settings, flatCeiling: false } }),
  };
}

export function followDormers(before: Model, after: Model, newId: IdGenerator): Model {
  const dormers = Object.values(after.dormers ?? {});
  if (!dormers.length) return after;
  const shared = SHARED.some((k) => before[k] !== after[k]);
  const same =
    before.elements === after.elements &&
    before.openings === after.openings &&
    before.ceilings === after.ceilings;
  if (!shared && same && before.dormers === after.dormers) return after;
  let m = after;
  for (const d0 of dormers) {
    if (!after.elements[d0.roofId]) {
      m = dropDormer(m, d0);
      continue;
    }
    const { lock, lost } = manualEdits(before, after, d0);
    if (lock.length) m = putParts(m, lock);
    const d = lost.length ? withoutParts(d0, lost) : d0;
    if (d !== d0) m = { ...m, dormers: { ...m.dormers, [d.id]: d } };
    const changed =
      before.dormers?.[d.id] !== d0 ||
      before.elements[d.roofId] !== after.elements[d.roofId] ||
      storeyWallsChanged(before, after, d0);
    if (changed || shared || lost.length) m = generateDormer(m, d, newId);
  }
  return m;
}
