// Atyp z knihovny Moje atypy do projektu a aktualizace z nové verze (A5b 4, 6): vložení cestou kopie mezi
// projekty (typy, profily a styly čel „Název (2)“, Rozhodl Code A5b-1), nové označení podle projektu.
// Aktualizace (Revit Reload Family): tělo a spotřebiče z knihovny; poloha, natočení, výška nad podlahou,
// podlaží, označení, stav, varianta, vazba společného dílu a pohledy výkresu zůstanou.
import { dimsOnUpdated } from '../cabinet/dim-keep.ts';
import { cabinetBox } from '../cabinet/frame.ts';
import { againstWall } from '../cabinet/place.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { pastePackage } from '../clipboard/paste.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import { fail, type CommandContext } from '../commands/types.ts';
import type { AtypLibraryLink } from '../furniture/library-link.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Item } from '../item/types.ts';
import type { Model, Status } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { entryCabinet, hostedIn, rehostItem } from './pack.ts';
import type { AtypEntryMeta } from './types.ts';

export const libraryLink = (e: Pick<AtypEntryMeta, 'id' | 'name' | 'version'>): AtypLibraryLink => ({
  itemId: e.id,
  version: e.version,
  name: e.name,
});

interface Pasted {
  readonly model: Model;
  readonly cabinet: Cabinet;
  readonly created: readonly Id[];
}

/** Vloží balíček atypu na podlaží bez posunu; vrací model a nový atyp. */
function paste(model: Model, pkg: ClipPackage, storeyId: Id, ctx: CommandContext, lift = 0): Pasted {
  const src = entryCabinet(pkg);
  const r = pastePackage(model, pkg, { storeyId, vector: { x: 0, y: 0, z: lift }, keepHidden: true }, ctx);
  const id = r.copies.get(src.id);
  const cabinet = id ? r.model.cabinets[id] : undefined;
  if (!cabinet) fail('invalid', `Atyp „${src.name}“ z knihovny nejde vložit`);
  return { model: r.model, cabinet, created: r.created };
}

export interface PlaceWhere {
  readonly storeyId: Id;
  readonly point: Vec2;
  /** Natočení ve stupních (mezerník po 90°). */
  readonly rotation?: number;
  /** Výška navíc nad uloženou (mm, info box Nad podlahou). */
  readonly lift?: number;
  readonly wall?: Wall;
  readonly status?: Status;
}

/** Spotřebiče atypu dostanou jeho stav a variantu. */
function withHosted(m: Model, c: Cabinet): Model {
  const items: Record<Id, Item> = { ...m.items };
  for (const id of hostedIn(m, new Set([c.id]))) {
    const it = items[id];
    if (it) items[id] = { ...it, status: c.status, variant: c.variant };
  }
  return { ...m, items, cabinets: { ...m.cabinets, [c.id]: c } };
}

/** Nový atyp z položky: volně levým předním rohem v bodě, nebo zády ke stěně (bod = střed šířky). */
export function placeAtyp(
  model: Model,
  pkg: ClipPackage,
  meta: Pick<AtypEntryMeta, 'id' | 'name' | 'version'>,
  w: PlaceWhere,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const p = paste(model, pkg, w.storeyId, ctx, w.lift ?? 0);
  const free = { position: { x: w.point.x, y: w.point.y }, angle: w.rotation ?? 0 };
  const box = cabinetBox(p.cabinet);
  const pose = w.wall ? againstWall(p.model, w.wall, w.point, box.dx, box.dy) : free;
  const status = w.status ?? 'new';
  const c: Cabinet = { ...p.cabinet, ...pose, status, variant: ctx.variant, library: libraryLink(meta) };
  return { model: withHosted(p.model, c), created: [c.id, ...p.created.filter((x) => x !== c.id)] };
}

/** Aktualizace atypu z nové verze položky (jeden krok Zpět v příkazu). */
export function updateAtyp(
  model: Model,
  cabinetId: Id,
  pkg: ClipPackage,
  meta: Pick<AtypEntryMeta, 'id' | 'name' | 'version'>,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const old = model.cabinets[cabinetId] ?? fail('not-found', `Atyp ${cabinetId} neexistuje`);
  const gone = new Set(hostedIn(model, new Set([old.id])));
  const p = paste(model, pkg, old.storeyId, ctx);
  const { drawing: _d, shared: _s, manualMark: _m, ...body } = p.cabinet;
  const c: Cabinet = {
    ...body,
    id: old.id,
    status: old.status,
    variant: old.variant,
    storeyId: old.storeyId,
    position: old.position,
    angle: old.angle,
    elevation: old.elevation,
    mark: old.mark,
    ...(old.manualMark && { manualMark: true }),
    ...(old.drawing && { drawing: old.drawing }),
    ...(old.shared && { shared: old.shared }),
    // Vlastní kóty a zobrazení nejsou obsah atypu (cabinet/body.ts) – v projektu zůstanou.
    ...(old.dims && { dims: dimsOnUpdated(old, p.cabinet) }),
    ...(old.hiddenDims && { hiddenDims: old.hiddenDims }),
    ...(old.graphicOverride && { graphicOverride: old.graphicOverride }),
    ...(old.planOrder && { planOrder: old.planOrder }),
    ...(old.editorCut && { editorCut: old.editorCut }),
    library: libraryLink(meta),
  };
  const items: Record<Id, Item> = {};
  for (const it of Object.values(p.model.items)) {
    if (gone.has(it.id)) continue;
    items[it.id] = rehostItem(it, p.cabinet.id, old.id);
  }
  const { [p.cabinet.id]: _new, ...cabinets } = p.model.cabinets;
  const out = withHosted({ ...p.model, items, cabinets }, c);
  return { model: out, created: p.created.filter((x) => x !== p.cabinet.id) };
}
