// Vzor a materiály čalounění v příkazech (STAV-calouneni 2, 6): bez zadání hladký vzor; nový vzor si nechá potah,
// pěnu i podklad předchozího a knoflíky s lemem jdou s potahem, dokud nemají vlastní materiál.
import type { CabinetFitting } from '../../cabinet/fittings.ts';
import type { Id } from '../../ids/index.ts';
import { cushionMaterial } from '../../item-template/cushion-types.ts';
import { typeTemplate } from '../../item/template-for.ts';
import type { ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { fail, type CommandContext } from '../types.ts';
import { partTypeFor, type PartParam } from './part-type.ts';

export const PLAIN_PATTERN = 'upholstery-plain';

/** Role potahu a role, které jdou s ním (knoflíky, lem). */
function fabricRoles(m: Model, t: ItemType): { cover: string | undefined; trims: string[] } {
  const def = 'custom' in t.source ? m.itemTemplates[t.source.custom] : undefined;
  if (!def) return { cover: undefined, trims: [] };
  const covers = def.parts.flatMap(({ shape: s }) => (s.kind === 'cushion' && s.cover ? [s.cover.role] : []));
  const fabric = def.roles.map((r) => r.key).filter((k) => cushionMaterial(def, k).material === 'fabric');
  // Vlastní tvar bez vrstvy potahu: potahuje se jeho první díl.
  const body = def.parts.find((p) => def.roles.some((r) => r.key === p.role))?.role;
  return { cover: covers[0] ?? body, trims: fabric.filter((k) => !covers.includes(k)) };
}

/** Materiály nového typu: zadané, z předchozího typu a doplňky podle potahu. */
function materialsFor(
  m: Model,
  type: ItemType,
  old: ItemType | undefined,
  given: PartParam['materials'],
): Record<string, Id> {
  const kept = Object.entries(old?.materials ?? {}).filter(
    (e): e is [string, Id] => !!e[1] && e[0] in type.materials,
  );
  const out: Record<string, Id> = { ...Object.fromEntries(kept), ...given };
  const { cover, trims } = fabricRoles(m, type);
  const before = old && fabricRoles(m, old).cover;
  const was = before && old.materials[before];
  if (cover && was && before !== cover && !given?.[cover]) out[cover] = was;
  const now = cover && out[cover];
  for (const k of trims)
    if (now && !given?.[k] && (!old?.materials[k] || old.materials[k] === was)) out[k] = now;
  return out;
}

/** Čalounění s typem podle `part`; bez zadání dosavadní nebo hladký vzor. */
export function withPattern(
  model: Model,
  ctx: CommandContext,
  f: CabinetFitting,
  part: PartParam | null | undefined,
): { model: Model; fitting: CabinetFitting } {
  const old = f.typeId ? model.itemTypes[f.typeId] : undefined;
  if (part === undefined && old) return { model, fitting: f };
  const p: PartParam = part ?? { template: PLAIN_PATTERN };
  const { materials: given, ...shape } = p;
  const got = partTypeFor(model, ctx, 'upholstery', shape, 'part');
  const type = got.model.itemTypes[got.typeId] as ItemType;
  // Zadaný typ platí celý; mění se na něm jen zadané materiály.
  const base = p.typeId ? type : old;
  const materials = materialsFor(got.model, type, base, given);
  const known = given ? { ...materials, ...given } : materials;
  const out = partTypeFor(got.model, ctx, 'upholstery', { typeId: got.typeId, materials: known }, 'part');
  return { model: out.model, fitting: { ...f, typeId: out.typeId } };
}

/** Zadaná míra kusu musí být mírou vzoru, kterou nepřebírá od desky – jinak by se tiše ztratila. */
export function checkPatternParams(
  m: Model,
  f: CabinetFitting,
  given: Readonly<Record<string, unknown>> | null | undefined,
): void {
  const type = f.typeId ? m.itemTypes[f.typeId] : undefined;
  if (!type || !given) return;
  const tpl = typeTemplate(m, type);
  const taken = new Set<string | undefined>(Object.values(tpl.part?.takes ?? {}));
  const free = tpl.params.map((p) => p.key).filter((k) => !taken.has(k));
  for (const [k, v] of Object.entries(given)) {
    if (v === null || v === undefined || free.includes(k)) continue;
    fail(
      'invalid-params',
      taken.has(k)
        ? `params: míru ${k} čalounění přebírá od desky – uprav odsazení inset, pole cols / rows nebo pěnu thickness`
        : `params: míru ${k} vzor ${type.name} nemá (${free.join(', ')})`,
    );
  }
}
