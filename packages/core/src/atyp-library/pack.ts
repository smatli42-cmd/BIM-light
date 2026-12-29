// Balíček položky Moje atypy (A5b 1, 2; Rozhodl Code A5b-7): atyp jen se spotřebiči ve svých přihrádkách
// (pracovní deska přes víc skříněk do něj nejde), sestava i se společnými díly, pracovní deskou na členech
// a spotřebiči. Odkazy na pohledy výkresu atypu a odkaz na knihovnu se do balíčku nedávají.
import type { Cabinet } from '../cabinet/types.ts';
import { packSelection } from '../clipboard/pack.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import { fail } from '../commands/types.ts';
import { hoodsOver } from '../furniture-assembly/deck-items.ts';
import { withOwnPlinth } from '../furniture-assembly/shared-follow.ts';
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import type { Id } from '../ids/index.ts';
import { isHostedBy, mapMount, mountHostIds } from '../item/host-id.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import type { AtypKind } from './types.ts';

const NO_GEOREF = { sjtskY: 0, sjtskX: 0, rotationDeg: 0, elevationBpv: 0 } as const;
const NAME = 'Moje atypy';

/** Balíček bez údajů zakázky (název projektu, klient, poloha a terén): knihovna a šablona jdou do jiných projektů. */
export function withoutProjectData(pkg: ClipPackage): ClipPackage {
  const { site: _s, ...model } = pkg.model;
  const project = { id: model.project.id, name: NAME, georef: NO_GEOREF };
  return { ...pkg, source: { ...pkg.source, projectName: NAME }, model: { ...model, project } };
}

/** Kus přesunutý ze skříně `from` do skříně `to` (aktualizace atypu ponechá id skříně). */
export function rehostItem(it: Item, from: Id, to: Id): Item {
  const m = it.mount;
  return m && mountHostIds(m).includes(from)
    ? { ...it, mount: mapMount(m, (id) => (id === from ? to : id)) }
    : it;
}

/** Spotřebiče a kusy hostované ve skříních (nebo na pracovních deskách) `ids`; panel mezi skříněmi jen s oběma. */
export const hostedIn = (m: Model, ids: ReadonlySet<Id>): Id[] =>
  Object.values(m.items)
    .filter((it) => isHostedBy(it, ids))
    .map((it) => it.id);

/** Skříň bez čísla projektu, odkazu na pohledy výkresu a knihovnu (sama jde bez vazby společného dílu a se svým soklem). */
function plain(c: Cabinet, keepShared: boolean): Cabinet {
  const { library: _l, manualMark: _m, shared, ...body } = keepShared ? c : withOwnPlinth(c);
  const rest = { ...body, mark: '' };
  return keepShared && shared ? { ...rest, shared } : rest;
}

/** Předměty bez čísla projektu (N01) – do knihovny nepatří, nové dostanou při vložení. */
const unmarkedItems = (m: Model): Model['items'] =>
  Object.fromEntries(
    Object.values(m.items).map((it) => {
      const { mark: _n, manualMark: _m, ...rest } = it;
      return [it.id, rest];
    }),
  );

/** Druh položky atypu podle skříně. */
export const atypKindOf = (c: Cabinet): AtypKind => (c.kind === 'table' ? 'table' : 'cabinet');

/** Balíček atypu `cabinetId` se spotřebiči v přihrádkách – bez pracovní desky. */
export function atypPackage(model: Model, cabinetId: Id): ClipPackage {
  const c = model.cabinets[cabinetId] ?? fail('not-found', `Atyp ${cabinetId} neexistuje`);
  const cabinets = { ...model.cabinets, [c.id]: plain(c, false) };
  const source = { ...model, worktops: {}, furnitureAssemblies: {}, cabinets, items: unmarkedItems(model) };
  const itemIds = hostedIn(model, new Set([c.id]));
  return withoutProjectData(packSelection(source, { cabinetIds: [c.id], itemIds }));
}

/** Atypy sestavy: členové a společné díly. */
export function assemblyPieces(m: Model, a: FurnitureAssembly): Id[] {
  const shared = Object.values(m.cabinets).filter((c) => c.shared?.assemblyId === a.id);
  return [...a.memberIds, ...shared.map((c) => c.id)];
}

/** Pracovní desky ležící jen na atypech `ids`. */
export const worktopsOn = (m: Model, ids: ReadonlySet<Id>): Id[] =>
  Object.values(m.worktops)
    .filter((w) => w.cabinetIds.length && w.cabinetIds.every((id) => ids.has(id)))
    .map((w) => w.id);

/** Sestava v balíčku bez čísla projektu, pohledů výkresu a odkazu na knihovnu. */
function plainAssembly(a: FurnitureAssembly): FurnitureAssembly {
  const { library: _l, ...rest } = a;
  return { ...rest, mark: '' };
}

/** Digestoře nad deskami `tops` (stojí samy, hostitele nemají). */
export const hoodsAt = (m: Model, tops: readonly Id[]): Id[] => [
  ...new Set(tops.flatMap((id) => (m.worktops[id] ? hoodsOver(m, m.worktops[id]).map((it) => it.id) : []))),
];

/** Balíček sestavy: členové, společné díly, pracovní desky na nich, spotřebiče v přihrádkách a digestoř. */
export function assemblyPackage(model: Model, assemblyId: Id): ClipPackage {
  const a = model.furnitureAssemblies[assemblyId] ?? fail('not-found', `Sestava ${assemblyId} neexistuje`);
  const ids = assemblyPieces(model, a);
  const worktopIds = worktopsOn(model, new Set(ids));
  const set = new Set([...ids, ...worktopIds]);
  const cabinets = { ...model.cabinets };
  for (const id of ids) {
    const c = model.cabinets[id];
    if (c) cabinets[id] = plain(c, true);
  }
  const source = { ...model, cabinets, items: unmarkedItems(model) };
  const pkg = packSelection(source, {
    cabinetIds: ids,
    itemIds: [...hostedIn(model, set), ...hoodsAt(model, worktopIds)],
    worktopIds,
  });
  const furnitureAssemblies = { [a.id]: plainAssembly(a) };
  return withoutProjectData({ ...pkg, model: { ...pkg.model, furnitureAssemblies } });
}

/** Jediná sestava balíčku (položka druhu sestava). */
export function entryAssembly(pkg: ClipPackage): FurnitureAssembly {
  const list = Object.values(pkg.model.furnitureAssemblies ?? {});
  const a = list[0];
  if (list.length !== 1 || !a) fail('invalid-params', 'Sestava v knihovně nenese právě jednu sestavu');
  return a;
}

/** Jediný atyp balíčku (položka druhu skříň / stůl). */
export function entryCabinet(pkg: ClipPackage): Cabinet {
  const ids = pkg.selection.cabinetIds ?? [];
  const c = ids[0] ? pkg.model.cabinets?.[ids[0]] : undefined;
  if (!c || ids.length !== 1) fail('invalid-params', 'Atyp v knihovně nenese právě jeden atyp');
  return c;
}
