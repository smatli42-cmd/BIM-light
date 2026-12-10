// Migrace projektu 84 → 85 (fronta-pripominek PR1209-2, 2026-12-10): typy střech už nemají výchozí podbití
// – kreslí se jen vrstvy skladby. Uložený projekt ztratí podbití, které je přesně výchozí (Dřevo projektu,
// 20 mm, rovnoběžně s krokvemi); podbití, které uživatel změnil, zůstane. Zmrazené hodnoty, ne z knihovny.
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Je podbití přesně výchozí z verze 65–84? */
const isDefault = (s: unknown, wood: unknown): boolean =>
  isObj(s) && s['materialId'] === wood && s['thickness'] === 20 && s['placement'] === 'parallel';

function withoutDefault(t: unknown, wood: unknown): unknown {
  if (!isObj(t) || !isObj(t['overhang'])) return t;
  const o = t['overhang'];
  if (!isDefault(o['eave'], wood) && !isDefault(o['gable'], wood)) return t;
  const eave = isDefault(o['eave'], wood) ? null : o['eave'];
  const gable = isDefault(o['gable'], wood) ? null : o['gable'];
  return { ...t, overhang: { ...o, eave, gable } };
}

export function projectV84toV85(data: Obj): Obj {
  const mats = isObj(data['materials']) ? Object.values(data['materials']) : [];
  const wood = mats.find((m) => isObj(m) && m['name'] === 'Dřevo');
  const types = data['roofTypes'];
  if (!isObj(wood) || !isObj(types)) return data;
  const out = Object.fromEntries(Object.entries(types).map(([id, t]) => [id, withoutDefault(t, wood['id'])]));
  return { ...data, roofTypes: out };
}
