// Adaptér vlastní šablony na `ItemTemplate` (navrh-p2b-sablony PS2): ostatní kód (tělesa, značka, výkaz,
// příkazy) nerozlišuje vestavěnou a vlastní šablonu. Tělesa z dílů, výřezy z dílů role `výřez` (J6),
// půdorys z dílů ve 3 podrobnostech (4.5, PS4 – plan.ts).
import type { ItemBox, ItemCut, ItemParams, ItemShape } from '../item/types.ts';
import type { ItemTemplate, ParamSpec } from '../item/templates/spec.ts';
import type { CustomTemplate } from './custom-types.ts';
import { cushionMaterial } from './cushion-types.ts';
import { fitTakes, partMountOf, takesOf, type TakeSide } from './furniture-part.ts';
import { seatingSpec } from './seating.ts';
import { evaluateTemplate, evaluationProblem, type TemplateEvaluation } from './evaluate-template.ts';
import type { ParamDef } from './measures.ts';
import type { PartSolid } from './parts.ts';
import { solidKernelVersion } from '../mesh/index.ts';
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
  ...(s.mesh && { mesh: s.mesh }),
  ...(s.inside && { inside: s.inside }),
  ...(s.cushion && { cushion: s.cushion }),
  ...(s.layer && { layer: s.layer }),
  ...(s.cord && { cord: s.cord }),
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
  return shapeOf(t, evaluateTemplate(t, p, profiles));
}

function shapeOf(t: CustomTemplate, e: TemplateEvaluation): ItemShape {
  const { w, d, h } = e.envelope;
  const cuts = e.solids.filter((s) => s.cut && !s.void).map(cutOf);
  return {
    width: w,
    depth: d,
    height: h,
    boxes: e.solids
      .filter((s) => !s.cut)
      .map((s) => ({ ...boxOf(s), ...(s.skin && partMountOf(t) === 'upholstery' && { skin: s.skin }) })),
    ...(cuts.length && { cuts }),
    plan: templatePlan(e.solids, t.mounts?.[0] ?? 'free', t.function === 'hardware'),
  };
}

/** Hodnota na kroku míry; krok nesmí hodnotu v rozsahu vyhodit za mez (jako measures.ts), mimo rozsah zůstane. */
function onStep(v: number, def: ParamDef): number {
  const step = def.step ?? 1;
  const q = Number((Math.round(v / step) * step).toFixed(9));
  const [lo, hi] = [def.min ?? -Infinity, def.max ?? Infinity];
  return v < lo || v > hi ? q : Math.min(hi, Math.max(lo, q));
}

/** Ano/ne jako 1 / 0, přichycení na krok míry. */
function normalize(t: CustomTemplate, p: ItemParams): ItemParams {
  return Object.fromEntries(
    Object.entries(p).map(([k, v]) => {
      const def = t.params.find((x) => x.key === k);
      if (typeof v === 'boolean') return [k, v ? 1 : 0];
      if (typeof v === 'number' && def?.step) return [k, onStep(v, def)];
      return [k, v];
    }),
  );
}

let CACHE = new WeakMap<CustomTemplate, WeakMap<TemplateProfiles, ItemTemplate>>();
/** Knihovna odečítání, se kterou je mezipaměť spočítaná: po načtení knihovny se tvary počítají znovu. */
let cachedWith = solidKernelVersion();
const NO_PROFILES: TemplateProfiles = {};

/** Díl nábytku: k čemu slouží a jak převezme rozměry (STAV-tvary-3d D). */
function partFields(t: CustomTemplate): Pick<ItemTemplate, 'front' | 'part' | 'panel'> {
  const mount = partMountOf(t);
  if (!mount) return {};
  const part = {
    mount,
    takes: takesOf(t),
    fit: (p: ItemParams, want: Partial<Record<TakeSide, number>>) => fitTakes(t, p, want),
  };
  const { mount: _, ...panel } = part;
  return { ...(mount === 'front' && { front: true }), part, ...(mount === 'upholstery' && { panel }) };
}

/** Vlastní šablona jako `ItemTemplate` (jedna instance na objekt šablony a profilů projektu). */
export function customItemTemplate(
  t: CustomTemplate,
  profiles: TemplateProfiles = NO_PROFILES,
): ItemTemplate {
  if (cachedWith !== solidKernelVersion()) {
    CACHE = new WeakMap();
    cachedWith = solidKernelVersion();
  }
  const byProfiles = CACHE.get(t) ?? new WeakMap<TemplateProfiles, ItemTemplate>();
  CACHE.set(t, byProfiles);
  const hit = byProfiles.get(profiles);
  if (hit) return hit;
  const mounts = t.mounts?.length ? t.mounts : (['free'] as const);
  const shapes = new Map<string, ItemShape>();
  const seating = seatingSpec(t);
  // Kontrola a stavba kusu jdou po sobě se stejnými mírami – výpočet sítí se udělá jednou.
  let last: { readonly key: string; readonly e: TemplateEvaluation } | null = null;
  const evaluated = (p: ItemParams): TemplateEvaluation => {
    const key = JSON.stringify(p);
    if (last?.key !== key) last = { key, e: evaluateTemplate(t, p, profiles) };
    return last.e;
  };
  const out: ItemTemplate = {
    id: t.id,
    name: t.name,
    markPrefix: t.markPrefix,
    ifcPredefined: t.ifcPredefined ?? 'USERDEFINED',
    ...(t.ifcClass && { ifcClass: t.ifcClass }),
    function: t.function ?? 'furniture',
    params: t.params.map(specOf),
    roles: t.roles.map((r) => ({ ...r, ...cushionMaterial(t, r.key) })),
    mounts,
    under: mounts.includes('faceBottom') && !mounts.includes('faceTop'),
    ...partFields(t),
    ...(seating && { seating }),
    custom: true,
    normalize: (p) => normalize(t, p),
    check: (p) => evaluationProblem(t.name, evaluated(p)),
    build: (p) => {
      const key = JSON.stringify(p);
      const old = shapes.get(key);
      if (old) return old;
      const s = shapeOf(t, evaluated(p));
      if (shapes.size > 50) shapes.clear();
      shapes.set(key, s);
      return s;
    },
  };
  byProfiles.set(profiles, out);
  return out;
}
