// Společný díl sestavy (A5, navrh-atyp-nabytek-2 kap. 5 bod 3): horní krycí deska přes horní hrany členů.
// Je to pracovní deska s `assemblyId` – obrys a výška se počítají ze členů, deska jde za nimi (výpis, 3D,
// řez, výkres zdarma). Výchozí členové = ti s nejvyšší horní hranou (horní skříňky linky; Rozhodl Code A5-3).
import { assemblyMembers, cabinetHeights } from '../../furniture-assembly/members.ts';
import { SHARED_PART_NAMES, TOP_COVER_THICKNESS } from '../../furniture-assembly/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { DEFAULT_OVERHANG, type Worktop, type WorktopOverhang } from '../../worktop/types.ts';
import { ensureMaterial } from '../cabinet/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkedCabinets,
  checkedThickness,
  FIELDS,
  nextWorktopMark,
  overhangOf,
  putWorktop,
} from '../worktop/shared.ts';
import { assemblyOf, GROUP } from './shared.ts';

/** Tolerance „stejně vysoko“ pro výchozí členy krycí desky (mm). */
const TOP_TOLERANCE = 50;

function coveredMembers(m: Model, assemblyId: Id, explicit: readonly Id[] | undefined): Id[] {
  const a = assemblyOf(m, assemblyId);
  if (explicit) {
    const bad = explicit.find((id) => !a.memberIds.includes(id));
    if (bad) fail('invalid-params', `memberIds: ${bad} není členem sestavy ${a.mark}`);
    return [...explicit];
  }
  const cabs = assemblyMembers(m, a);
  const top = Math.max(...cabs.map((c) => cabinetHeights(m, c).z1));
  return cabs.filter((c) => cabinetHeights(m, c).z1 >= top - TOP_TOLERANCE).map((c) => c.id);
}

/** Přidaní členové stejně vysocí jako skříně pod krycí deskou se k ní přidají – deska jde za šířkou sestavy. */
export function extendCovers(m: Model, assemblyId: Id, added: readonly Id[]): Model {
  const top = (id: Id) => {
    const c = m.cabinets[id];
    return c ? cabinetHeights(m, c).z1 : Number.NaN;
  };
  const worktops = Object.fromEntries(
    Object.values(m.worktops).map((w) => {
      if (w.assemblyId !== assemblyId || w.role !== 'topCover') return [w.id, w];
      const z = Math.max(...w.cabinetIds.map(top));
      const more = added.filter((id) => !w.cabinetIds.includes(id) && Math.abs(top(id) - z) <= TOP_TOLERANCE);
      return [w.id, more.length ? { ...w, cabinetIds: [...w.cabinetIds, ...more] } : w];
    }),
  );
  return { ...m, worktops };
}

interface Params {
  assemblyId: Id;
  kind?: 'topCover';
  memberIds?: Id[];
  thickness?: number;
  overhang?: Partial<WorktopOverhang>;
  materialId?: Id | null;
}

const pick = (r: Record<string, JsonSchema>, keys: readonly string[]) =>
  Object.fromEntries(keys.flatMap((k) => (r[k] ? [[k, r[k]]] : [])));

export const assemblyAddSharedPart = defineCommand<Params>({
  name: 'assembly.addSharedPart',
  label: 'Společný díl sestavy',
  description:
    'Přidá sestavě assemblyId společný díl kind (topCover = horní krycí deska přes horní hrany členů). ' +
    'Bez memberIds deska kryje členy s nejvyšší horní hranou (horní skříňky linky). Tloušťka výchozí 18 mm, ' +
    'přesah vpředu 20 mm; deska jde za členy a mění se worktop.update. Vrací id dílu.',
  group: GROUP,
  params: S.object(
    {
      assemblyId: S.id,
      kind: S.enumOf(['topCover'], 'druh dílu, zatím topCover'),
      memberIds: { type: 'array', items: S.id, minItems: 1, description: 'členové pod deskou' },
      ...pick(FIELDS, ['thickness', 'overhang', 'materialId']),
    },
    ['assemblyId'],
  ),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.assemblyId);
    const { ids } = checkedCabinets(model, coveredMembers(model, a.id, p.memberIds));
    if (p.materialId && !model.materials[p.materialId])
      fail('not-found', `Materiál ${p.materialId} neexistuje`);
    const mat = p.materialId === undefined ? ensureMaterial(model, 'ltd-oak', ctx.newId) : null;
    const m = mat?.model ?? model;
    const kind = p.kind ?? 'topCover';
    const w: Worktop = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: a.discipline,
      status: a.status,
      variant: a.variant,
      storeyId: a.storeyId,
      mark: nextWorktopMark(m),
      name: SHARED_PART_NAMES[kind],
      cabinetIds: ids,
      thickness: checkedThickness(p.thickness ?? TOP_COVER_THICKNESS),
      overhang: overhangOf(DEFAULT_OVERHANG, p.overhang),
      joints: [],
      materialId: mat ? mat.id : (p.materialId ?? null),
      assemblyId: a.id,
      role: kind,
    };
    return { model: putWorktop(m, w), created: [w.id] };
  },
});
