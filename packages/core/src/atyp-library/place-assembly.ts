// Sestava z knihovny Moje atypy do projektu (A5b 4) a aktualizace z nové verze (A5b 6, Rozhodl Code A5b-6).
// Balíček se vloží jako prosté atypy (vazby sestavy kopie mezi projekty nepřenáší) a sestava se pak složí
// znovu přes mapu id balíček → kopie: noví členové, společné díly s vazbou na novou sestavu, vlastní kóty.
// Vložení: střed obálky do bodu, otočení kolem bodu. Aktualizace: první člen nové verze dosedne na polohu
// a natočení prvního člena staré, staré kusy zmizí; id, označení, stav, varianta a výkres sestavy zůstanou.
import type { Cabinet } from '../cabinet/types.ts';
import { pastePackage } from '../clipboard/paste.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import { fail, type CommandContext } from '../commands/types.ts';
import { dimsOnCopies } from '../furniture-assembly/copy.ts';
import { withMemberMarks } from '../furniture-assembly/follow.ts';
import { followSharedParts } from '../furniture-assembly/shared-follow.ts';
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import { relinkPieces } from '../furniture/label.ts';
import { nextFurnitureMark } from '../furniture/marks.ts';
import type { Vec2 } from '../geometry/index.ts';
import { rotationAbout, type Similarity } from '../group/placement.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { transformSelection } from '../transform/shape-registry.ts';
import { isHostedBy } from '../item/host-id.ts';
import { assemblyPieces, entryAssembly } from './pack.ts';
import { pairPieces } from './pair.ts';
import { libraryLink } from './place-atyp.ts';
import type { AtypEntryMeta } from './types.ts';

type Meta = Pick<AtypEntryMeta, 'id' | 'name' | 'version'>;

interface Pasted {
  readonly model: Model;
  readonly created: readonly Id[];
  readonly copies: ReadonlyMap<Id, Id>;
}

/** Balíček bez sestavy a vazeb společných dílů – vloží se jako prosté atypy. */
function flat(pkg: ClipPackage): ClipPackage {
  const cabinets: Record<Id, Cabinet> = {};
  for (const c of Object.values(pkg.model.cabinets)) {
    const { shared: _s, ...rest } = c;
    cabinets[c.id] = rest;
  }
  return { ...pkg, model: { ...pkg.model, cabinets, furnitureAssemblies: {} } };
}

function pasteFlat(
  m: Model,
  pkg: ClipPackage,
  storeyId: Id,
  v: Vec2 & { z?: number },
  ctx: CommandContext,
): Pasted {
  const to = { storeyId, vector: { x: v.x, y: v.y, z: v.z ?? 0 }, keepHidden: true };
  const r = pastePackage(m, flat(pkg), to, ctx);
  return { model: r.model, created: r.created, copies: r.copies };
}

/** Kopie atypů balíčku otočené shodností `t` i s výřezy pracovních desek a s předměty (uložení nového kusu se bere z polohy). */
function turned(p: Pasted, t: Similarity, ctx: CommandContext): Model {
  if (!t.rotationDeg) return p.model;
  const cabinetIds = p.created.filter((id) => p.model.cabinets[id]);
  const worktopIds = p.created.filter((id) => p.model.worktops[id]);
  const itemIds = p.created.filter((id) => p.model.items[id]);
  return transformSelection(p.model, { cabinetIds, worktopIds, itemIds }, t, ctx);
}

interface Attach {
  readonly id: Id;
  readonly mark: string;
  readonly storeyId: Id;
  readonly status: Status;
  readonly variant: FurnitureAssembly['variant'];
  readonly drawing?: FurnitureAssembly['drawing'];
  /** Vlastní kóty staré sestavy na nových kusech (aktualizace). */
  readonly dims?: FurnitureAssembly['dims'];
}

type Dims = NonNullable<FurnitureAssembly['dims']>;

/** Kóty projektu navíc ke kótám z knihovny: stejná (číslo, pohled a konce) se neopakuje, jiná dostane volné číslo. */
function ownDims(lib: Dims, old: Dims): Dims {
  const ends = (d: Dims[number]) => JSON.stringify([d.view, d.refs?.some(Boolean) ? d.refs : d.points]);
  const taken = new Set([...lib, ...old].map((d) => d.id));
  return old.flatMap((d) => {
    const same = lib.find((x) => x.id === d.id);
    if (!same) return [d];
    if (ends(same) === ends(d)) return [];
    let n = 1;
    while (taken.has(`k${n}`)) n++;
    taken.add(`k${n}`);
    return [{ ...d, id: `k${n}` }];
  });
}

/** Složí sestavu z vložených kopií: členové, vazby společných dílů, stav a varianta všech kusů. */
function attach(m: Model, pkg: ClipPackage, p: Pasted, o: Attach, meta: Meta): Model {
  const src = entryAssembly(pkg);
  const map = p.copies;
  const cabinets = { ...m.cabinets };
  for (const c of Object.values(pkg.model.cabinets)) {
    const id = map.get(c.id);
    const copy = id ? cabinets[id] : undefined;
    if (!copy) continue;
    const s = c.shared;
    const ends = s && {
      ...(s.from && { from: map.get(s.from) ?? s.from }),
      ...(s.to && { to: map.get(s.to) ?? s.to }),
    };
    const shared = s && { shared: { ...s, assemblyId: o.id, ...ends } };
    cabinets[copy.id] = { ...copy, ...shared, ...(s && { mark: '' }), status: o.status, variant: o.variant };
  }
  const items = { ...m.items };
  const worktops = { ...m.worktops };
  for (const id of p.created) {
    const it = items[id];
    if (it) items[id] = { ...it, status: o.status, variant: o.variant };
    const w = worktops[id];
    if (w) worktops[id] = { ...w, status: o.status, variant: o.variant };
  }
  const lib = dimsOnCopies(src, map) ?? [];
  const dims = [...lib, ...ownDims(lib, o.dims ?? [])];
  const a: FurnitureAssembly = {
    ...src,
    id: o.id,
    mark: o.mark,
    storeyId: o.storeyId,
    status: o.status,
    variant: o.variant,
    memberIds: src.memberIds.map((x) => map.get(x) ?? '').filter(Boolean),
    ...((src.dims || dims.length > 0) && { dims }),
    ...(o.drawing && { drawing: o.drawing }),
    library: libraryLink(meta),
  };
  const out = { ...m, cabinets, items, worktops };
  const furnitureAssemblies = { ...m.furnitureAssemblies, [a.id]: a };
  return followSharedParts(withMemberMarks({ ...out, furnitureAssemblies }));
}

export interface PlaceAssemblyWhere {
  readonly storeyId: Id;
  /** Střed obálky sestavy v půdorysu. */
  readonly point: Vec2;
  readonly rotation?: number;
  /** Výška navíc nad uloženou (mm, info box Nad podlahou). */
  readonly lift?: number;
  readonly status?: Status;
}

/** Nová sestava z položky knihovny (jeden krok Zpět v příkazu). */
export function placeAssembly(
  model: Model,
  pkg: ClipPackage,
  meta: Meta,
  w: PlaceAssemblyWhere,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const v = { x: w.point.x - pkg.base.x, y: w.point.y - pkg.base.y, z: w.lift ?? 0 };
  const p = pasteFlat(model, pkg, w.storeyId, v, ctx);
  const rotated = turned(p, rotationAbout(w.point, w.rotation ?? 0), ctx);
  const id = ctx.newId();
  const o = {
    id,
    mark: nextFurnitureMark(model, 'cabinet'),
    storeyId: w.storeyId,
    status: w.status ?? 'new',
    variant: ctx.variant,
  };
  return { model: attach(rotated, pkg, p, o, meta), created: [id, ...p.created] };
}

/** Odebere kusy sestavy: členy, společné díly, desky jen na nich (jiným deskám je ubere), spotřebiče v nich. */
function removeAssembly(m: Model, a: FurnitureAssembly): Model {
  const pieces = new Set([
    ...a.memberIds,
    ...Object.values(m.cabinets)
      .filter((c) => c.shared?.assemblyId === a.id)
      .map((c) => c.id),
  ]);
  const tops = new Set(
    Object.values(m.worktops)
      .filter((w) => w.cabinetIds.length > 0 && w.cabinetIds.every((id) => pieces.has(id)))
      .map((w) => w.id),
  );
  const keep = <T extends { id: Id }>(rec: Record<Id, T>, gone: (x: T) => boolean) =>
    Object.fromEntries(Object.entries(rec).filter(([, x]) => !gone(x)));
  const { [a.id]: _a, ...furnitureAssemblies } = m.furnitureAssemblies;
  // Řezy starých kusů (výkres sestavy) zaniknou s nimi; kóty v nich smaže followAll jako u smazání.
  const cuts = new Set(Object.values(a.drawing?.sectionIds ?? {}));
  return {
    ...m,
    sections: keep(m.sections, (s) => cuts.has(s.id)),
    cabinets: keep(m.cabinets, (c) => pieces.has(c.id)),
    items: keep(m.items, (it) => {
      return isHostedBy(it, pieces) || isHostedBy(it, tops);
    }),
    worktops: Object.fromEntries(
      Object.values(m.worktops)
        .filter((w) => !tops.has(w.id))
        .map((w) => [w.id, { ...w, cabinetIds: w.cabinetIds.filter((id) => !pieces.has(id)) }]),
    ),
    furnitureAssemblies,
  };
}

/** Starý kus sestavy → jeho protějšek z nové verze. */
function replacedPieces(m: Model, old: FurnitureAssembly, pkg: ClipPackage, p: Pasted): Map<Id, Id> {
  const now = assemblyPieces(m, old).flatMap((id) => m.cabinets[id] ?? []);
  const pairs = pairPieces(now, Object.values(pkg.model.cabinets));
  return new Map([...pairs].map(([lib, was]) => [was.id, p.copies.get(lib.id) ?? '']));
}

/** Aktualizace sestavy z nové verze položky; vrací model a nové kusy. */
export function updateAssembly(
  model: Model,
  assemblyId: Id,
  pkg: ClipPackage,
  meta: Meta,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const old = model.furnitureAssemblies[assemblyId] ?? fail('not-found', `Sestava ${assemblyId} neexistuje`);
  const src = entryAssembly(pkg);
  const from = pkg.model.cabinets[src.memberIds[0] ?? ''];
  const to = model.cabinets[old.memberIds[0] ?? ''];
  if (!from || !to) fail('invalid', `Sestava „${old.name}“ nemá členy`);
  const v = {
    x: to.position.x - from.position.x,
    y: to.position.y - from.position.y,
    z: to.elevation - from.elevation,
  };
  const p = pasteFlat(removeAssembly(model, old), pkg, old.storeyId, v, ctx);
  const rotated = turned(p, rotationAbout(to.position, to.angle - from.angle), ctx);
  const drawing = old.drawing && { ...old.drawing, sectionIds: {} };
  const o = { ...old, ...(drawing && { drawing }) };
  // Popisky a kóty přidané v projektu přejdou na protějšky starých kusů (co knihovna neví, aktualizace nemaže).
  const map = replacedPieces(model, old, pkg, p);
  const out = attach(rotated, pkg, p, { ...o, dims: dimsOnCopies(old, map) }, meta);
  return { model: relinkPieces(out, map), created: [...p.created] };
}
