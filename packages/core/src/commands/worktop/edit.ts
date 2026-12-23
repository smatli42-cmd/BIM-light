// Příkazy pracovní desky (E4e, rozhodnutí uživatele 2026-12-13 „Samostatný prvek“): založení nad skříňkami,
// úprava (skříňky, přesahy, spoje, tloušťka, materiál) a smazání. Obrys a výška se počítají ze skříněk.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { withCabinets } from '../../worktop/transform.ts';
import {
  DEFAULT_OVERHANG,
  DEFAULT_WORKTOP_THICKNESS,
  type Worktop,
  type WorktopOverhang,
} from '../../worktop/types.ts';
import { ensureMaterial } from '../cabinet/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkedCabinets,
  checkedJoints,
  checkedThickness,
  FIELDS,
  GROUP,
  nextWorktopMark,
  overhangOf,
  putWorktop,
  worktopOf,
} from './shared.ts';

interface Fields {
  thickness?: number;
  overhang?: Partial<WorktopOverhang>;
  joints?: number[];
  materialId?: Id | null;
  name?: string;
  mark?: string;
}

function checkedMark(m: Model, mark: string, own?: Id): string {
  const v = mark.trim();
  if (!v) fail('invalid-params', 'mark: označení nesmí být prázdné');
  if (Object.values(m.worktops ?? {}).some((w) => w.mark === v && w.id !== own))
    fail('invalid-params', `mark: označení ${v} už má jiná pracovní deska`);
  return v;
}

function checkMaterial(m: Model, id: Id | null | undefined) {
  if (id && !m.materials[id]) fail('not-found', `Materiál ${id} neexistuje`);
}

export const worktopCreate = defineCommand<Fields & { cabinetIds: Id[] }>({
  name: 'worktop.create',
  label: 'Pracovní deska',
  description:
    'Nábytek: založí pracovní desku (deska pultu recepce, kuchyňská) přes skříňky cabinetIds (jedna deska přes celou řadu i přes mezery, kuchyň do L ' +
    'z řad různého natočení). Obrys a výška se berou ze skříněk a jdou za nimi; přesah vpředu výchozí 20 mm, ' +
    'tloušťka 38 mm, materiál LTD dub dekor. joints = spoje mezi kusy. Vrací id desky.',
  group: GROUP,
  examples: [{ cabinetIds: ['CABINET_1', 'CABINET_2'], overhang: { front: 30 } }],
  params: S.object(FIELDS, ['cabinetIds']),
  run(model, p, ctx) {
    const { ids, storeyId } = checkedCabinets(model, p.cabinetIds);
    checkMaterial(model, p.materialId);
    const mat = p.materialId === undefined ? ensureMaterial(model, 'ltd-oak', ctx.newId) : null;
    const m = mat?.model ?? model;
    const w: Worktop = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: 'architecture',
      status: 'new',
      variant: ctx.variant,
      storeyId,
      mark: p.mark !== undefined ? checkedMark(m, p.mark) : nextWorktopMark(m),
      name: p.name?.trim() || 'Pracovní deska',
      cabinetIds: ids,
      thickness: checkedThickness(p.thickness ?? DEFAULT_WORKTOP_THICKNESS),
      overhang: overhangOf(DEFAULT_OVERHANG, p.overhang),
      joints: checkedJoints(p.joints ?? []),
      materialId: mat ? mat.id : (p.materialId ?? null),
    };
    return { model: putWorktop(m, w), created: [w.id] };
  },
});

export const worktopUpdate = defineCommand<Fields & { worktopId: Id; cabinetIds?: Id[] }>({
  name: 'worktop.update',
  label: 'Upravit pracovní desku',
  description:
    'Změní pracovní desku worktopId: skříňky pod ní (cabinetIds, celý seznam), tloušťku, přesahy (overhang – ' +
    'jen zadané strany), spoje (joints, celý seznam), materiál, název nebo označení.',
  group: GROUP,
  params: S.object({ worktopId: S.id, ...FIELDS }, ['worktopId']),
  run(model, p) {
    const w = worktopOf(model, p.worktopId);
    checkMaterial(model, p.materialId);
    const ids = p.cabinetIds && checkedCabinets(model, p.cabinetIds, w.id).ids;
    const next: Worktop = {
      ...(ids ? withCabinets(model, w, ids) : w),
      ...(p.thickness !== undefined && { thickness: checkedThickness(p.thickness) }),
      ...(p.overhang && { overhang: overhangOf(w.overhang, p.overhang) }),
      ...(p.joints && { joints: checkedJoints(p.joints) }),
      ...(p.materialId !== undefined && { materialId: p.materialId }),
      ...(p.name !== undefined && { name: p.name.trim() || w.name }),
      ...(p.mark !== undefined && { mark: checkedMark(model, p.mark, w.id) }),
    };
    if (p.cabinetIds && model.cabinets[next.cabinetIds[0] as Id]?.storeyId !== w.storeyId)
      fail('invalid-params', 'cabinetIds: skříňky musí být na podlaží desky');
    return { model: putWorktop(model, next) };
  },
});

export const worktopDelete = defineCommand<{ worktopIds: Id[] }>({
  name: 'worktop.delete',
  label: 'Smazat pracovní desky',
  description:
    'Smaže pracovní desky worktopIds (skříňky zůstanou). Totéž selection.delete s klíčem worktopIds.',
  group: GROUP,
  params: S.object({ worktopIds: { type: 'array', items: S.id, minItems: 1 } }, ['worktopIds']),
  run(model, { worktopIds }) {
    for (const id of worktopIds) worktopOf(model, id);
    const worktops = Object.fromEntries(
      Object.entries(model.worktops).filter(([id]) => !worktopIds.includes(id)),
    );
    return { model: { ...model, worktops } };
  },
});
