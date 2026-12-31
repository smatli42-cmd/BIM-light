// Registr posunovačů a společná služba přesunu a kopie výběru (pravidla-interakce: Přesun a kopie s pomocnou
// čarou). Pořadí registru je pořadí zpracování: nejdřív konstrukce (stěny s otvory, desky, střechy, trámy),
// pak prvky v hostitelích a nakonec kóty – ty se přepojí na kopie prvků z mapy původní → kopie.
import { copyAssemblies } from '../furniture-assembly/copy.ts';
import { renumberCopies } from '../furniture/marks.ts';
import { withAssemblyDecks } from '../furniture-assembly/deck-items.ts';
import { withFurnitureParts } from '../item/furniture-part.ts';
import { settleAnchors } from '../level-dim/anchor.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CommandContext } from '../commands/types.ts';
import { fail } from '../commands/types.ts';
import { withOwnWorktops } from '../worktop/transform.ts';
import { roofMover, slabMover, wallMover } from './movers-build.ts';
import { beamMover } from './movers-beam.ts';
import { stairMover } from './movers-stair.ts';
import { railingMover } from './movers-railing.ts';
import { cabinetMover } from './movers-cabinet.ts';
import { itemMover } from './movers-item.ts';
import { footingMover } from './movers-footing.ts';
import { beamBoxMover } from './movers-beam-box.ts';
import { ceilingMover } from './movers-ceiling.ts';
import { worktopMover } from './movers-worktop.ts';
import { electroMover, openingMover, roomMover, slabOpeningMover } from './movers-hosted.ts';
import { dimensionMover, planLevelDimMover, sectionMover } from './movers-annot.ts';
import { drainMover } from './movers-drain.ts';
import { draftMover } from './movers-draft.ts';
import { symbolMover } from './movers-symbol.ts';
import { relinkCopies } from './relink-copies.ts';
import { withManualBeams, withWholeDormers } from './with-frames.ts';
import type { CopyMaps, Mover, SelectionIds, SelectionKey, Vec3 } from './types.ts';

export const MOVERS: readonly Mover[] = [
  wallMover,
  slabMover,
  roofMover,
  beamMover,
  stairMover,
  railingMover,
  cabinetMover,
  itemMover,
  worktopMover,
  footingMover,
  openingMover,
  slabOpeningMover,
  drainMover,
  electroMover,
  roomMover,
  ceilingMover,
  beamBoxMover,
  dimensionMover,
  planLevelDimMover,
  sectionMover,
  draftMover,
  symbolMover,
];

const idsOf = (sel: SelectionIds, key: SelectionKey): readonly Id[] => [...new Set(sel[key] ?? [])];

export const selectionSize = (sel: SelectionIds): number =>
  MOVERS.reduce((n, mv) => n + idsOf(sel, mv.key).length, 0);

const isZero = (v: Vec3) => Math.hypot(v.x, v.y, v.z) < 1e-6;

/** Posune vybrané prvky o vektor 3D (jeden krok Undo zajistí editor – je to jeden příkaz). */
export function moveSelection(model: Model, picked: SelectionIds, v: Vec3, ctx: CommandContext): Model {
  if (!selectionSize(picked)) fail('invalid', 'Nic není vybráno');
  if (isZero(v)) fail('invalid', 'Vektor posunu je nulový');
  const sel = withManualBeams(model, withWholeDormers(model, picked, v));
  // Kóty terénu u rohu vycházejí z nakresleného místa, než se jejich stěna pohne (RD-72).
  const start = settleAnchors(model, (d) => !!sel.planLevelDimIds?.includes(d.id));
  return MOVERS.reduce((m, mv) => {
    const ids = idsOf(sel, mv.key);
    return ids.length ? mv.move(m, ids, v, ctx, sel) : m;
  }, start);
}

/** Kopie výběru pro každý vektor; vrací model, id všech kopií a mapy původní → kopie (po vektorech). */
export function copySelection(
  model: Model,
  picked: SelectionIds,
  vs: readonly Vec3[],
  ctx: CommandContext,
): { model: Model; created: Id[]; maps: CopyMaps } {
  const sel = withFurnitureParts(model, withAssemblyDecks(model, withOwnWorktops(model, picked)));
  if (!selectionSize(sel)) fail('invalid', 'Nic není vybráno');
  if (!vs.length || vs.some(isZero)) fail('invalid', 'Vektor kopie je nulový');
  const maps: CopyMaps = vs.map(() => new Map<Id, Id>());
  let m = model;
  const created: Id[] = [];
  for (const mv of MOVERS) {
    const ids = idsOf(sel, mv.key);
    if (!ids.length || !mv.copy) continue;
    const r = mv.copy(m, ids, vs, ctx, maps, sel);
    m = r.model;
    created.push(...r.created);
  }
  if (!created.length)
    fail(
      'invalid',
      idsOf(sel, 'dimensionIds').length
        ? 'Kóta se kopíruje jen spolu s prvky, které kótuje (vyber i je).'
        : 'Vybrané prvky se kopírovat nedají (řez se jen posouvá).',
    );
  // Kopie skříně a předmětu dostane nové označení (I1c, STAV-celistvost 8).
  return { model: copyAssemblies(renumberCopies(relinkCopies(m, maps), created), maps, ctx), created, maps };
}

export interface SelectionGrip {
  readonly id: Id;
  readonly kind: SelectionKey;
  readonly point: Vec3;
}

/** Úchyty vybraných prvků (body pro přichycení základního a cílového bodu; z nad podlažím). */
export function selectionGrips(model: Model, sel: SelectionIds): SelectionGrip[] {
  return MOVERS.flatMap((mv) =>
    idsOf(sel, mv.key).flatMap((id) => mv.grips(model, id).map((point) => ({ id, kind: mv.key, point }))),
  );
}
