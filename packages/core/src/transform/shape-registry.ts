// Registr tvarovačů a společná služba otočení / zrcadlení výběru (shodnost) – na místě i kopií, pro všechny
// druhy prvků. Čistý posun jde přes posunovače (registry.ts: napojení kopie v cíli, přepojení trámů podle
// polohy). Pořadí jako u posunovačů: konstrukce, prvky v hostitelích, nakonec kóty (přepojí se na kopie).
import type { CommandContext } from '../commands/types.ts';
import { withAssemblyDecks } from '../furniture-assembly/deck-items.ts';
import { withFurnitureParts } from '../item/furniture-part.ts';
import { fail } from '../commands/types.ts';
import { withOwnWorktops } from '../worktop/transform.ts';
import { copyAssemblies } from '../furniture-assembly/copy.ts';
import { mirrorAssemblies } from '../furniture-assembly/mirror.ts';
import { renumberCopies } from '../furniture/marks.ts';
import { isTranslation } from '../group/placement.ts';
import { settleAnchors } from '../level-dim/anchor.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { copySelection, moveSelection, selectionSize } from './registry.ts';
import { beamShaper, roofShaper, slabShaper, wallShaper } from './shapers-build.ts';
import {
  dimensionShaper,
  electroShaper,
  openingShaper,
  planLevelDimShaper,
  roomShaper,
  sectionShaper,
  slabOpeningShaper,
} from './shapers-other.ts';
import type { Shaper, Similarity } from './similar.ts';
import { stairShaper } from './movers-stair.ts';
import { railingShaper } from './movers-railing.ts';
import { cabinetShaper } from './movers-cabinet.ts';
import { worktopShaper } from './movers-worktop.ts';
import { footingShaper } from './movers-footing.ts';
import { beamBoxShaper, mirroredBoxes } from './movers-beam-box.ts';
import { ceilingShaper, turnLevels } from './movers-ceiling.ts';
import { itemShaper } from './movers-item.ts';
import { drainShaper } from './movers-drain.ts';
import { draftShaper } from './movers-draft.ts';
import { symbolShaper } from './movers-symbol.ts';
import { relinkCopies } from './relink-copies.ts';
import { turnDivisions, type TurnedRoom } from './turn-divisions.ts';
import { markTurned } from './turned-outlines.ts';
import { turnOrigins } from './turn-origins.ts';
import { withManualBeams } from './with-frames.ts';
import { has, type CopyMaps, type SelectionIds, type SelectionKey } from './types.ts';

export const SHAPERS: readonly Shaper[] = [
  wallShaper,
  slabShaper,
  roofShaper,
  beamShaper,
  stairShaper,
  railingShaper,
  cabinetShaper,
  worktopShaper,
  footingShaper,
  itemShaper,
  openingShaper,
  slabOpeningShaper,
  drainShaper,
  electroShaper,
  roomShaper,
  ceilingShaper,
  beamBoxShaper,
  dimensionShaper,
  planLevelDimShaper,
  sectionShaper,
  draftShaper,
  symbolShaper,
];

const idsOf = (sel: SelectionIds, key: SelectionKey): readonly Id[] => [...new Set(sel[key] ?? [])];
const vec = (t: Similarity) => ({ x: t.x, y: t.y, z: t.z });

/** Zobrazí vybrané prvky shodností na místě (id zůstanou; napojené stěny se natáhnou). */
export function transformSelection(
  model: Model,
  picked: SelectionIds,
  t: Similarity,
  ctx: CommandContext,
): Model {
  if (!selectionSize(picked)) fail('invalid', 'Nic není vybráno');
  const sel = withManualBeams(model, withOwnWorktops(model, picked));
  if (isTranslation(t)) return moveSelection(model, sel, vec(t), ctx);
  // Kóty terénu u rohu vycházejí z nakresleného místa, než se jejich stěna pohne (RD-72).
  const start = settleAnchors(model, (d) => !!sel.planLevelDimIds?.includes(d.id));
  const out = SHAPERS.reduce((m, sh) => {
    const ids = idsOf(sel, sh.key);
    return ids.length ? sh.transform(m, ids, t, ctx, sel) : m;
  }, start);
  const wallOf = (id: Id) => (has(sel.wallIds, id) ? id : null);
  const rooms = idsOf(sel, 'roomIds').map((id) => ({ from: id, to: id, wallOf }));
  const boxes = mirroredBoxes(out, t, idsOf(sel, 'beamIds'));
  const turned = turnLevels(model, turnedSurfaces(model, boxes, t, rooms), t, sel);
  const done = mirrorAssemblies(model, turned, t, idsOf(sel, 'cabinetIds'));
  return t.mirrored ? done : markTurned(model, done);
}

/** Dělení ploch a počátky spárořezu zobrazených místností. */
const turnedSurfaces = (before: Model, after: Model, t: Similarity, rooms: readonly TurnedRoom[]): Model =>
  turnOrigins(before, turnDivisions(before, after, t, rooms), t, rooms);

/** Zkopírované místnosti a jejich stěny (kopie → originál). */
function copiedRooms(sel: SelectionIds, map: ReadonlyMap<Id, Id> = new Map()): TurnedRoom[] {
  const back = new Map([...map].map(([from, to]) => [to, from]));
  const wallOf = (id: Id) => back.get(id) ?? null;
  return idsOf(sel, 'roomIds').flatMap((from) => {
    const to = map.get(from);
    return to ? [{ from, to, wallOf }] : [];
  });
}

/** Kopie výběru pro každou shodnost; vrací model, id kopií a mapy původní → kopie (po shodnostech). */
export function copySelectionBy(
  model: Model,
  picked: SelectionIds,
  ts: readonly Similarity[],
  ctx: CommandContext,
): { model: Model; created: Id[]; maps: CopyMaps } {
  const sel = withFurnitureParts(model, withAssemblyDecks(model, withOwnWorktops(model, picked)));
  if (ts.every(isTranslation)) return copySelection(model, sel, ts.map(vec), ctx);
  if (!selectionSize(sel)) fail('invalid', 'Nic není vybráno');
  const maps: CopyMaps = ts.map(() => new Map<Id, Id>());
  let m = model;
  const created: Id[] = [];
  for (const sh of SHAPERS) {
    const ids = idsOf(sel, sh.key);
    if (!ids.length || !sh.copy) continue;
    const r = sh.copy(m, ids, ts, ctx, maps, sel);
    m = r.model;
    created.push(...r.created);
  }
  if (!created.length) fail('invalid', 'Vybrané prvky se kopírovat nedají (řez se jen otáčí na místě).');
  const linked = relinkCopies(
    m,
    maps,
    ts.map((t) => t.mirrored),
  );
  const turned = ts.reduce((x, t, i) => turnedSurfaces(model, x, t, copiedRooms(sel, maps[i])), linked);
  // Označení kopie stejně jako u posunuté kopie (registry.ts).
  return { model: copyAssemblies(renumberCopies(turned, created), maps, ctx, ts), created, maps };
}
