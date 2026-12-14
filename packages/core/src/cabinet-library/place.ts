// Skříň z knihovny do projektu a zpět (STAV-nabytek-knihovna): balíček skříně se spotřebiči v přihrádkách,
// vložení přes cestu kopie mezi projekty (typy a materiály „Název (2)“, Rozhodl Code 1) a aktualizace z nové
// verze (Revit Reload Family, Rozhodl Code 6): tělo a spotřebiče nové, umístění a označení instance zůstanou.
import { cabinetBox } from '../cabinet/frame.ts';
import { againstWall } from '../cabinet/place.ts';
import type { Cabinet, CabinetLibraryLink } from '../cabinet/types.ts';
import { packSelection } from '../clipboard/pack.ts';
import { pastePackage } from '../clipboard/paste.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import { fail, type CommandContext } from '../commands/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Item } from '../item/types.ts';
import type { Model, Status } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { entryCabinet } from './file.ts';
import { CABINET_LIBRARY_ID, type CabinetEntryMeta } from './types.ts';

/** Spotřebiče hostované ve skříni. */
const hostedIn = (m: Model, cabinetId: Id): Item[] =>
  Object.values(m.items).filter((it) => it.host?.cabinetId === cabinetId);

/** Balíček skříně `cabinetId` se spotřebiči v přihrádkách – bez pracovní desky a pohledů výkresu atypu. */
export function cabinetPackage(model: Model, cabinetId: Id): ClipPackage {
  const c = model.cabinets[cabinetId] ?? fail('not-found', `Skříň ${cabinetId} neexistuje`);
  const { library: _l, drawing: _d, ...plain } = c;
  // Pracovní deska je samostatný prvek přes víc skříněk (zadání SK 1) – do balíčku nejde.
  const source = { ...model, worktops: {}, cabinets: { ...model.cabinets, [c.id]: plain as Cabinet } };
  return packSelection(source, { cabinetIds: [c.id], itemIds: hostedIn(model, c.id).map((it) => it.id) });
}

export const libraryLink = (e: Pick<CabinetEntryMeta, 'id' | 'name' | 'version'>): CabinetLibraryLink => ({
  libraryId: CABINET_LIBRARY_ID,
  itemId: e.id,
  version: e.version,
  name: e.name,
});

interface Pasted {
  readonly model: Model;
  readonly cabinet: Cabinet;
  readonly created: readonly Id[];
}

/** Vloží balíček na podlaží beze posunu; vrací model a novou skříň. */
function paste(model: Model, pkg: ClipPackage, storeyId: Id, ctx: CommandContext): Pasted {
  const src = entryCabinet(pkg);
  const r = pastePackage(model, pkg, { storeyId, vector: { x: 0, y: 0, z: 0 } }, ctx);
  const id = r.created.find((x) => r.model.cabinets[x] && !model.cabinets[x]);
  const cabinet = id ? r.model.cabinets[id] : undefined;
  if (!cabinet) fail('invalid', `Skříň „${src.name}“ z knihovny nejde vložit`);
  return { model: r.model, cabinet, created: r.created };
}

export interface PlaceWhere {
  readonly storeyId: Id;
  readonly point: Vec2;
  readonly angle?: number;
  readonly wall?: Wall;
  readonly status?: Status;
}

/** Nová skříň z položky: volně levým předním rohem v bodě, nebo zády ke stěně (bod = střed šířky). */
export function placeEntry(
  model: Model,
  pkg: ClipPackage,
  meta: Pick<CabinetEntryMeta, 'id' | 'name' | 'version'>,
  w: PlaceWhere,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const p = paste(model, pkg, w.storeyId, ctx);
  const status = w.status ?? 'new';
  const free = { position: { x: w.point.x, y: w.point.y }, angle: w.angle ?? 0 };
  const box = cabinetBox(p.cabinet);
  const pose = w.wall ? againstWall(p.model, w.wall, w.point, box.dx, box.dy) : free;
  const c: Cabinet = {
    ...p.cabinet,
    ...pose,
    status,
    variant: ctx.variant,
    library: libraryLink(meta),
  };
  const items = { ...p.model.items };
  for (const it of hostedIn(p.model, c.id)) items[it.id] = { ...it, status, variant: ctx.variant };
  const out = { ...p.model, items, cabinets: { ...p.model.cabinets, [c.id]: c } };
  return { model: out, created: [c.id, ...p.created.filter((x) => x !== c.id)] };
}

/**
 * Aktualizace skříně z nové verze položky: tělo (korpus, dílce, přihrádky, role, kování) a spotřebiče
 * z knihovny; poloha, natočení, výška nad podlahou, podlaží, označení, stav, varianta a pohledy výkresu
 * atypu zůstanou (Rozhodl Code 6). Spotřebiče hostované ve skříni se nahradí.
 */
export function updateFromEntry(
  model: Model,
  cabinetId: Id,
  pkg: ClipPackage,
  meta: Pick<CabinetEntryMeta, 'id' | 'name' | 'version'>,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const old = model.cabinets[cabinetId] ?? fail('not-found', `Skříň ${cabinetId} neexistuje`);
  const gone = new Set(hostedIn(model, old.id).map((it) => it.id));
  const p = paste(model, pkg, old.storeyId, ctx);
  const { drawing: _d, ...body } = p.cabinet;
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
    ...(old.drawing && { drawing: old.drawing }),
    library: libraryLink(meta),
  };
  const items: Record<Id, Item> = {};
  for (const it of Object.values(p.model.items)) {
    if (gone.has(it.id)) continue;
    const mine = it.host?.cabinetId === p.cabinet.id;
    // Spotřebiče dostanou stav a variantu skříně (ne zdrojového projektu, kde se položka ukládala).
    const host = it.host && { ...it.host, cabinetId: old.id };
    items[it.id] = mine && host ? { ...it, host, status: old.status, variant: old.variant } : it;
  }
  const { [p.cabinet.id]: _new, ...cabinets } = p.model.cabinets;
  const out = { ...p.model, items, cabinets: { ...cabinets, [old.id]: c } };
  return { model: out, created: p.created.filter((x) => x !== p.cabinet.id) };
}
