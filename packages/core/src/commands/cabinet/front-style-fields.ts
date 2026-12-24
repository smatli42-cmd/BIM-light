// Pole stylu čela v příkazech frontStyle.create / update (atyp A3c): ploché parametry → spec stylu.
// Neuvedené hodnoty z dosavadního stylu (nebo šablony), jinak výchozí.
import { GLASS_KINDS, GLASS_MATERIAL_KEYS, type GlassKind } from '../../cabinet/glazing.ts';
import {
  FRONT_JOINTS,
  FRONT_STYLE_KINDS,
  INFILL_KINDS,
  type FrameFrontSpec,
  type FrontInfill,
  type FrontJoint,
  type FrontStyleSpec,
} from '../../cabinet/front-style-types.ts';
import { frameCutoutProblem } from '../../cabinet/front-cutouts.ts';
import { frontCellOf } from '../../cabinet/front-grid.ts';
import { frameFitsBox } from '../../cabinet/front-style-pieces.ts';
import { isFront } from '../../cabinet/roles.ts';
import type { Board, CabinetBody } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';
import { ensureMaterial } from './shared.ts';

export interface StyleFields {
  name?: string;
  kind?: FrontStyleSpec['kind'];
  stile?: number;
  rail?: number;
  joint?: FrontJoint;
  tenon?: number;
  infill?: FrontInfill['kind'];
  infillThickness?: number;
  glass?: GlassKind;
  slatWidth?: number;
  slatGap?: number;
  thickness?: number;
  profileId?: Id | null;
  profileTemplate?: string;
  materialId?: Id | null;
  infillMaterialId?: Id | null;
}

const idOrNull = (d: string): JsonSchema => ({ oneOf: [S.id, { type: 'null' }], description: d });

export const STYLE_FIELDS: Record<string, JsonSchema> = {
  name: { type: 'string', description: 'název stylu' },
  kind: S.enumOf(FRONT_STYLE_KINDS, 'solid = hladké, frame = rámové (vlysy + výplň), glass = celoskleněné'),
  stile: S.number('šířka svislých vlysů (mm)', { minimum: 10, maximum: 300 }),
  rail: S.number('šířka vodorovných vlysů (mm; výchozí = stile)', { minimum: 10, maximum: 300 }),
  joint: S.enumOf(FRONT_JOINTS, 'spoj vlysů: miter = pokos 45°, butt = tupý (vodorovné mezi svislými)'),
  tenon: S.number('délka čepu vodorovného vlysu u spoje butt (mm, 0 = bez čepu)', {
    minimum: 0,
    maximum: 40,
  }),
  infill: S.enumOf(INFILL_KINDS, 'výplň rámu: panel = deska, glass = sklo, slats = svislé lamely'),
  infillThickness: S.number('tloušťka výplně (mm)', { minimum: 2, maximum: 30 }),
  glass: S.enumOf(GLASS_KINDS, 'druh skla (výplň glass i celoskleněné): clear, satin, smoked, reflective'),
  slatWidth: S.number('šířka lamely výplně (mm)', { minimum: 5, maximum: 200 }),
  slatGap: S.number('mezera mezi lamelami (mm)', { minimum: 0, maximum: 200 }),
  thickness: S.number('tloušťka celoskleněného čela (mm)', { minimum: 4, maximum: 12 }),
  profileId: idOrNull('profil vlysu z knihovny projektu (profile.list; null = bez profilu)'),
  profileTemplate: TEMPLATE_PARAM,
  materialId: idOrNull('materiál čela a vlysů (material.list; null = materiál role čela)'),
  infillMaterialId: idOrNull('materiál výplně desky / lamel (null = jako vlysy)'),
};

const pick = <T>(v: T | undefined, ...rest: (T | undefined)[]): T | undefined =>
  v !== undefined ? v : rest.find((x) => x !== undefined);

function infillFrom(p: StyleFields, was: FrontInfill | undefined): FrontInfill {
  const kind = p.infill ?? was?.kind ?? 'panel';
  const same = was?.kind === kind ? was : undefined;
  // Jiný druh skla = jiný materiál skla (není-li zadaný).
  const keep = kind === 'glass' && p.glass !== undefined ? undefined : same?.materialId;
  const materialId = pick(p.infillMaterialId, keep);
  const mat = materialId !== undefined ? { materialId } : {};
  const thick = (d: number) => p.infillThickness ?? same?.thickness ?? d;
  if (kind === 'glass') {
    const glass = p.glass ?? (same?.kind === 'glass' ? same.glass : 'clear');
    return { kind, glass, thickness: thick(4), ...mat };
  }
  if (kind === 'slats') {
    const s = same?.kind === 'slats' ? same : undefined;
    return {
      kind,
      width: p.slatWidth ?? s?.width ?? 30,
      gap: p.slatGap ?? s?.gap ?? 10,
      thickness: thick(10),
      ...mat,
    };
  }
  return { kind, thickness: thick(6), ...mat };
}

function frameFrom(p: StyleFields, was: FrameFrontSpec | undefined): FrameFrontSpec {
  const stile = Math.round(p.stile ?? was?.stile ?? 60);
  const profileId = pick(p.profileId, was?.profileId);
  return {
    kind: 'frame',
    stile,
    rail: Math.round(p.rail ?? was?.rail ?? stile),
    joint: p.joint ?? was?.joint ?? 'miter',
    tenon: p.tenon ?? was?.tenon ?? 0,
    ...(profileId ? { profileId } : {}),
    infill: infillFrom(p, was?.infill),
  };
}

/** Spec stylu z parametrů a dosavadního stylu (bez materiálu čela – ten řeší `styleMaterial`). */
export function specFrom(p: StyleFields, was: FrontStyleSpec | undefined): FrontStyleSpec {
  const kind = p.kind ?? was?.kind ?? 'frame';
  if (kind === 'solid') return { kind };
  if (kind === 'glass') {
    const g = was?.kind === 'glass' ? was : undefined;
    return { kind, glass: p.glass ?? g?.glass ?? 'clear', thickness: p.thickness ?? g?.thickness ?? 6 };
  }
  return frameFrom(p, was?.kind === 'frame' ? was : undefined);
}

/** Odkazy stylu musí existovat; sklo bez materiálu dostane materiál podle druhu skla z knihovny. */
export function settleSpec(
  model: Model,
  spec: FrontStyleSpec,
  p: StyleFields,
  ctx: CommandContext,
): { model: Model; spec: FrontStyleSpec } {
  let m = model;
  let s = spec;
  if (s.kind === 'frame' && p.profileTemplate) {
    const r = pickProfile(m, { template: p.profileTemplate }, ctx);
    [m, s] = [r.model, { ...s, profileId: r.id }];
  }
  if (s.kind === 'frame' && s.profileId && !m.profiles[s.profileId])
    fail('not-found', `Profil ${s.profileId} v projektu není (profile.list)`);
  for (const id of [p.materialId, p.infillMaterialId])
    if (id && !m.materials[id]) fail('not-found', `Materiál ${id} v projektu není (material.list)`);
  if (s.kind === 'frame' && s.infill.kind === 'glass' && !s.infill.materialId) {
    const r = ensureMaterial(m, GLASS_MATERIAL_KEYS[s.infill.glass], ctx.newId);
    [m, s] = [r.model, { ...s, infill: { ...s.infill, materialId: r.id } }];
  }
  return { model: m, spec: s };
}

/** Materiál čela: zadaný, dosavadní; celoskleněné bez materiálu dostane sklo podle druhu. */
export function styleMaterial(
  model: Model,
  spec: FrontStyleSpec,
  given: Id | null | undefined,
  ctx: CommandContext,
): { model: Model; id: Id | null | undefined } {
  if (given || spec.kind !== 'glass') return { model, id: given };
  const r = ensureMaterial(model, GLASS_MATERIAL_KEYS[spec.glass], ctx.newId);
  return { model: r.model, id: r.id };
}

/**
 * Výřezy čel `on` nesmí zasahovat do rámu. Čelo, kterému výřez do rámu zasahoval už před úpravou (`was`; třeba po
 * zúžení skříně), se nehlídá – jinak by nešlo změnit ani název nebo materiál stylu.
 */
export function checkFrameCutouts(
  m: Model,
  body: CabinetBody,
  on: (b: Board) => boolean,
  was?: { readonly model: Model; readonly body: CabinetBody | undefined },
): void {
  const had = (id: Id): boolean => {
    const b = was?.body?.boards.find((x) => x.id === id);
    return !!was?.body && !!b && !!frameCutoutProblem(was.model, was.body, b);
  };
  for (const b of body.boards) {
    const why = isFront(b) && on(b) ? frameCutoutProblem(m, body, b) : null;
    if (why && !had(b.id)) fail('invalid', `${why} (smaž nebo zmenši výřez, nebo zúž vlysy)`);
  }
}

/** Vlysy rámového stylu se musí vejít do všech čel skříní i typů skříní, která ho mají (světlost aspoň 20 mm). */
export function checkStyleFits(model: Model, was: Model, styleId: Id, cabinetIds?: readonly Id[]): void {
  const s = model.frontStyles[styleId];
  if (s?.kind !== 'frame') return;
  const bodies: { name: string; body: CabinetBody; old: CabinetBody | undefined }[] = [
    ...Object.values(model.cabinets)
      .filter((c) => !cabinetIds || cabinetIds.includes(c.id))
      .map((c) => ({ name: `skříně ${c.name}`, body: c, old: was.cabinets[c.id] })),
    ...(cabinetIds
      ? []
      : Object.values(model.cabinetTypes).map((t) => ({
          name: `typu ${t.name}`,
          body: t.body,
          old: was.cabinetTypes[t.id]?.body,
        }))),
  ];
  for (const { name, body, old } of bodies) {
    const thin = body.boards.find(
      (b) =>
        isFront(b) &&
        frontCellOf(body, b)?.styleId === styleId &&
        !frameFitsBox({ dx: b.length, dz: b.width }, s),
    );
    if (thin)
      fail(
        'invalid',
        `Vlysy ${s.stile} / ${s.rail} mm stylu „${s.name}“ se do čela ${Math.round(thin.length)} × ` +
          `${Math.round(thin.width)} mm ${name} nevejdou`,
      );
    const styled = (b: Board) => frontCellOf(body, b)?.styleId === styleId;
    checkFrameCutouts(model, body, styled, { model: was, body: old });
  }
}
