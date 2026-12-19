// Adaptér vlastní šablony na `ItemTemplate` (navrh-p2b-sablony PS2): ostatní kód (tělesa, značka, výkaz,
// příkazy) nerozlišuje vestavěnou a vlastní šablonu. Tělesa z dílů, výřezy z dílů role `výřez` (J6),
// půdorys z dílů ve 3 podrobnostech (4.5, PS4 – plan.ts).
import type { ItemBox, ItemCut, ItemParams, ItemShape } from '../item/types.ts';
import type { ItemTemplate, ParamSpec } from '../item/templates/spec.ts';
import { FUNCTION_INFO, type CustomTemplate } from './custom-types.ts';
import { evaluateTemplate, evaluationProblem } from './evaluate-template.ts';
import type { ParamDef } from './measures.ts';
import type { PartSolid } from './parts.ts';
import { templatePlan } from './plan.ts';
import type { TemplateProfiles } from './shapes.ts';

const specOf = (p: ParamDef): ParamSpec => ({
  key: p.key,
  label: p.label,
  default: p.default,
  unit: p.unit,
  ...(p.unit === 'ano/ne' ? { min: 0, max: 1 } : {}),
  ...(p.unit !== 'ano/ne' && p.min !== undefined && { min: p.min }),
  ...(p.unit !== 'ano/ne' && p.max !== undefined && { max: p.max }),
  ...(p.options && { options: p.options }),
});

const boxOf = (s: PartSolid): ItemBox => ({
  x: s.x,
  y: s.y,
  z: s.z,
  dx: s.dx,
  dy: s.dy,
  dz: s.dz,
  role: s.role,
  ...(s.name && { name: s.name }),
  ...(s.pieces && { pieces: s.pieces }),
});

/** Výřez: kvádr, válec s osou z = kruh (průměr = kratší strana, na středu), obrys s osou z = mnohoúhelník. */
function cutOf(s: PartSolid): ItemCut {
  const base = { z: s.z, dz: s.dz, radius: s.r };
  if (s.kind === 'cylinder') {
    const dia = Math.min(s.dx, s.dy);
    const [x, y] = [s.x + (s.dx - dia) / 2, s.y + (s.dy - dia) / 2];
    return { ...base, shape: 'circle', x, y, dx: dia, dy: dia, radius: 0 };
  }
  const box = { ...base, x: s.x, y: s.y, dx: s.dx, dy: s.dy };
  return s.kind === 'extrusion' && s.outline
    ? { ...box, shape: 'polygon', points: s.outline, radius: 0 }
    : { ...box, shape: 'rect' };
}

/** Tvar kusu z vlastní šablony; chybné díly se vynechají (kontrolu hlásí `check`). */
export function customShape(t: CustomTemplate, p: ItemParams, profiles: TemplateProfiles = {}): ItemShape {
  const e = evaluateTemplate(t, p, profiles);
  const { w, d, h } = e.envelope;
  const cuts = e.solids.filter((s) => s.cut).map(cutOf);
  return {
    width: w,
    depth: d,
    height: h,
    boxes: e.solids.filter((s) => !s.cut).map(boxOf),
    ...(cuts.length && { cuts }),
    plan: templatePlan(e.solids, t.mounts?.[0] ?? 'free', t.function === 'hardware'),
  };
}

/** Ano/ne jako 1 / 0, přichycení na krok míry. */
function normalize(t: CustomTemplate, p: ItemParams): ItemParams {
  return Object.fromEntries(
    Object.entries(p).map(([k, v]) => {
      const def = t.params.find((x) => x.key === k);
      if (typeof v === 'boolean') return [k, v ? 1 : 0];
      if (typeof v === 'number' && def?.step) return [k, Math.round(v / def.step) * def.step];
      return [k, v];
    }),
  );
}

const CACHE = new WeakMap<CustomTemplate, WeakMap<TemplateProfiles, ItemTemplate>>();
const NO_PROFILES: TemplateProfiles = {};

/** Vlastní šablona jako `ItemTemplate` (jedna instance na objekt šablony a profilů projektu). */
export function customItemTemplate(
  t: CustomTemplate,
  profiles: TemplateProfiles = NO_PROFILES,
): ItemTemplate {
  const byProfiles = CACHE.get(t) ?? new WeakMap<TemplateProfiles, ItemTemplate>();
  CACHE.set(t, byProfiles);
  const hit = byProfiles.get(profiles);
  if (hit) return hit;
  const info = FUNCTION_INFO[t.function ?? 'furniture'];
  const mounts = t.mounts?.length ? t.mounts : (['free'] as const);
  const shapes = new Map<string, ItemShape>();
  const out: ItemTemplate = {
    id: t.id,
    name: t.name,
    markPrefix: t.markPrefix,
    ifcPredefined: t.ifcPredefined ?? 'USERDEFINED',
    ifcClass: t.ifcClass ?? info.ifc,
    kind: info.kind,
    params: t.params.map(specOf),
    roles: t.roles,
    mounts,
    under: mounts.includes('faceBottom') && !mounts.includes('faceTop'),
    ...(mounts.includes('front') && { front: true }),
    custom: true,
    normalize: (p) => normalize(t, p),
    check: (p) => evaluationProblem(t.name, evaluateTemplate(t, p, profiles)),
    build: (p) => {
      const key = JSON.stringify(p);
      const old = shapes.get(key);
      if (old) return old;
      const s = customShape(t, p, profiles);
      if (shapes.size > 50) shapes.clear();
      shapes.set(key, s);
      return s;
    },
  };
  byProfiles.set(profiles, out);
  return out;
}
