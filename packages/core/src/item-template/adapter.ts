// Adaptér vlastní šablony na `ItemTemplate` (navrh-p2b-sablony PS2): ostatní kód (tělesa, značka, výkaz,
// příkazy) nerozlišuje vestavěnou a vlastní šablonu. Tělesa z dílů, výřezy z dílů role `výřez` (J6),
// jednoduchý půdorys z dílů (4.5: hrubá obrys obálky, střední viditelné díly, jemná + skryté čárkovaně).
// PS3: válec a obrys s osou z kreslí v půdorysu svůj obrys, ostatní tvary obdélník obálky dílu (PS4 dokreslí).
import type { ItemBox, ItemCut, ItemParams, ItemShape, SymbolShape } from '../item/types.ts';
import type { ItemTemplate, ParamSpec } from '../item/templates/spec.ts';
import { rect } from '../item/templates/spec.ts';
import { FUNCTION_INFO, type CustomTemplate } from './custom-types.ts';
import { evaluateTemplate, evaluationProblem } from './evaluate-template.ts';
import type { ParamDef } from './measures.ts';
import type { PartSolid } from './parts.ts';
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

/** Díl je shora celý zakrytý vyšším dílem (noha pod deskou). */
function covered(s: PartSolid, all: readonly PartSolid[]): boolean {
  const top = s.z + s.dz;
  return all.some(
    (o) =>
      o !== s &&
      !o.cut &&
      o.z + o.dz > top &&
      o.x <= s.x &&
      o.y <= s.y &&
      o.x + o.dx >= s.x + s.dx &&
      o.y + o.dy >= s.y + s.dy,
  );
}

/** Půdorys dílu: obrys tvaru (válec, obrys s osou z), jinak obdélník. */
const footprint = (s: PartSolid, role: 'inner' | 'hidden'): SymbolShape =>
  s.outline ? { points: s.outline, closed: true, role } : rect(s.x, s.y, s.dx, s.dy, role);

function planOf(solids: readonly PartSolid[], w: number, d: number): ItemShape['plan'] {
  const body = solids.filter((s) => !s.cut);
  const outline: SymbolShape = rect(0, 0, w, d, 'outline');
  const seen = body.filter((s) => !covered(s, body)).map((s) => footprint(s, 'inner'));
  const hidden = body.filter((s) => covered(s, body)).map((s) => footprint(s, 'hidden'));
  return { coarse: [outline], medium: [outline, ...seen], fine: [outline, ...seen, ...hidden] };
}

const boxOf = (s: PartSolid): ItemBox => ({
  x: s.x,
  y: s.y,
  z: s.z,
  dx: s.dx,
  dy: s.dy,
  dz: s.dz,
  role: s.role,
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
    plan: planOf(e.solids, w, d),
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
