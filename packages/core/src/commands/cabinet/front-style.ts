// Styly čel (navrh-atyp-nabytek-2, A3 bod 5 – A3c): frontStyle.create / update / delete – položky knihovny
// projektu `model.frontStyles` (kopie s odkazem na knihovnu, základ 21). Přiřazení: cabinet.setFrontStyle.
import {
  FRONT_STYLE_LIBRARY,
  FRONT_STYLE_TEMPLATES,
  frontStyleTemplate,
  frontStyleFieldCount,
} from '../../cabinet/front-style.ts';
import { withoutFrontStyle } from '../../cabinet/front-style-strip.ts';
import type { FrontStyle, FrontStyleSpec } from '../../cabinet/front-style-types.ts';
import type { Id } from '../../ids/index.ts';
import { uniqueName } from '../../model/unique-name.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  checkStyleFits,
  settleSpec,
  specFrom,
  STYLE_FIELDS,
  styleMaterial,
  type StyleFields,
} from './front-style-fields.ts';
import { ensureMaterial, GROUP } from './shared.ts';

const put = (m: Model, s: FrontStyle): Model => ({ ...m, frontStyles: { ...m.frontStyles, [s.id]: s } });

export const styleOf = (m: Model, id: Id): FrontStyle =>
  m.frontStyles[id] ?? fail('not-found', `Styl čela ${id} neexistuje (frontStyle.list)`);

/** Šablona → výchozí spec a materiály (ze šablony materiálů knihovny). */
function fromTemplate(m: Model, key: string, ctx: CommandContext) {
  const t = frontStyleTemplate(key) ?? fail('not-found', `Šablona stylu čela ${key} neexistuje`);
  let model = m;
  const mat = (k: string | undefined): Id | undefined => {
    if (!k) return undefined;
    const r = ensureMaterial(model, k, ctx.newId);
    model = r.model;
    return r.id ?? undefined;
  };
  const materialId = mat(t.material);
  const infillMat = mat(t.infillMaterial);
  let spec: FrontStyleSpec = t.spec;
  if (spec.kind === 'frame' && infillMat)
    spec = { ...spec, infill: { ...spec.infill, materialId: infillMat } };
  const source = { libraryId: FRONT_STYLE_LIBRARY, itemId: t.key, version: 1 };
  return { model, spec, materialId, name: t.name, source };
}

/** Celý styl z parametrů a výchozího stavu; ověří odkazy. */
function build(
  m: Model,
  p: StyleFields,
  was: FrontStyleSpec | undefined,
  mat: Id | null | undefined,
  ctx: CommandContext,
) {
  const a = settleSpec(m, specFrom(p, was), p, ctx);
  const b = styleMaterial(a.model, a.spec, mat, ctx);
  return { model: b.model, spec: a.spec, materialId: b.id };
}

const withMat = (id: Id | null | undefined) => (id ? { materialId: id } : {});

export const frontStyleCreate = defineCommand<StyleFields & { template?: string }>({
  name: 'frontStyle.create',
  label: 'Nový styl čela',
  description:
    'Založí styl čela v knihovně projektu (přiřadí ho cabinet.setFrontStyle dvířkům i čelům zásuvek). ' +
    'template = šablona (hladke, ramove-dub, ramove-cep, ramove-sklo, ramove-lamely, celosklenene); ' +
    'ostatní pole ji upraví. kind frame = rámové čelo: stile / rail = šířky vlysů, joint miter (pokos) ' +
    'nebo butt (tupý, tenon = čep), infill panel / glass / slats; kind glass = celoskleněné; solid = hladké.',
  group: GROUP,
  examples: [
    { template: 'ramove-dub' },
    {
      name: 'Rámová s lamelami 40',
      kind: 'frame',
      stile: 60,
      joint: 'miter',
      infill: 'slats',
      slatWidth: 40,
    },
  ],
  params: S.object(
    {
      template: S.enumOf(
        FRONT_STYLE_TEMPLATES.map((t) => t.key),
        'šablona stylu z knihovny',
      ),
      ...STYLE_FIELDS,
    },
    [],
  ),
  run(model, p, ctx) {
    const t = p.template ? fromTemplate(model, p.template, ctx) : null;
    const given = p.materialId !== undefined ? p.materialId : t?.materialId;
    // Šablona přepnutá na celoskleněné čelo nebere materiál dřeva, ale sklo podle druhu.
    const toGlass = p.materialId === undefined && p.kind === 'glass' && t?.spec.kind !== 'glass';
    const r = build(t?.model ?? model, p, t?.spec, toGlass ? undefined : given, ctx);
    const taken = Object.values(r.model.frontStyles).map((s) => s.name);
    const id = ctx.newId();
    const style = {
      ...r.spec,
      id,
      name: uniqueName(taken, p.name ?? t?.name ?? 'Styl čela'),
      ...withMat(r.materialId),
      ...(t ? { source: t.source } : {}),
    } as FrontStyle;
    return { model: put(r.model, style), created: [id] };
  },
});

export const frontStyleUpdate = defineCommand<StyleFields & { styleId: Id }>({
  name: 'frontStyle.update',
  label: 'Upravit styl čela',
  description:
    'Upraví styl čela styleId; změna platí pro všechna dvířka a čela zásuvek, která ho mají. Pole jako ' +
    'frontStyle.create; neuvedená zůstanou.',
  group: GROUP,
  examples: [{ styleId: '<id stylu>', joint: 'butt', tenon: 10 }],
  params: S.object({ styleId: S.id, ...STYLE_FIELDS }, ['styleId']),
  run(model, p, ctx) {
    const was = styleOf(model, p.styleId);
    // Materiál celoskleněného čela je sklo podle druhu: při změně druhu skla / druhu čela ho určí znovu.
    const kind = p.kind ?? was.kind;
    const glassMat = was.kind === 'glass' ? p.glass !== undefined || kind !== 'glass' : kind === 'glass';
    const given = p.materialId !== undefined ? p.materialId : glassMat ? undefined : was.materialId;
    const r = build(model, p, was, given, ctx);
    const style = {
      ...r.spec,
      id: was.id,
      name: p.name ?? was.name,
      ...withMat(r.materialId),
      ...(was.source ? { source: was.source } : {}),
    } as FrontStyle;
    const m = put(r.model, style);
    checkStyleFits(m, model, was.id);
    return { model: m };
  },
});

/** Skříně a typy skříní, které styl používají. */
export function frontStyleUsers(m: Model, id: Id): Id[] {
  return [
    ...Object.values(m.cabinets).filter((c) => frontStyleFieldCount(c, id) > 0),
    ...Object.values(m.cabinetTypes).filter((t) => frontStyleFieldCount(t.body, id) > 0),
  ].map((x) => x.id);
}

export const frontStyleDelete = defineCommand<{ styleId: Id; detach?: boolean }>({
  name: 'frontStyle.delete',
  label: 'Smazat styl čela',
  description:
    'Smaže styl čela. Má-li ho přiřazený nějaká skříň, nejde to; s detach: true ho smaže a jejím čelům dá hladké.',
  group: GROUP,
  examples: [{ styleId: '<id stylu>' }, { styleId: '<id stylu>', detach: true }],
  params: S.object(
    {
      styleId: S.id,
      detach: { type: 'boolean', description: 'true = čela, která styl mají, dostanou hladké' },
    },
    ['styleId'],
  ),
  run(model, p) {
    const s = styleOf(model, p.styleId);
    const users = frontStyleUsers(model, s.id);
    const names = users.map((id) => model.cabinets[id]?.name ?? model.cabinetTypes[id]?.name ?? id);
    if (users.length && !p.detach)
      fail('invalid', `Styl čela „${s.name}“ používá ${names.join(', ')} – nejde smazat`);
    const { [s.id]: _gone, ...rest } = model.frontStyles;
    return { model: { ...withoutFrontStyle(model, s.id, users), frontStyles: rest } };
  },
});
