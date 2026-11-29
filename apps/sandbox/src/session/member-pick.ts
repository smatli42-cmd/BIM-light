// Metody nástroje Trám klikem na existující prvky (pásek, párová kleština, výměna; sloupek k vaznici) – společné
// pro půdorys, okno řezu i 3D okno (připomínka uživatele 2026-11-29: „pásek zadávat i ve 3D“). Pod kurzorem
// má přednost prvek role, kterou krok metody čeká (první klik pásku sloupek, druhý vaznice), Tab projde
// ostatní. Výsledek je jen jméno příkazu a jeho parametry (stejně jako AI).
import type { BeamRole, Id, Model, Vec2 } from '@bim-light/core';
import { beamDefaults, beamTypeOfDefaults } from './beam-defaults.ts';
import { beamPlaceDefaults, type BeamMethod } from './beam-place-defaults.ts';
import type { Session } from './session.ts';

/** Metody, které se zadávají dvěma kliky na prvky (jdou i ve 3D). */
export const MEMBER_METHODS: readonly BeamMethod[] = ['brace', 'collar', 'trimmer'];

const PREFER: Partial<Record<BeamMethod, [BeamRole[], BeamRole[]]>> = {
  brace: [['post'], ['purlin']],
  collar: [
    ['rafter', 'hip', 'valley'],
    ['rafter', 'hip', 'valley'],
  ],
  trimmer: [['rafter'], ['rafter']],
  post: [[], ['purlin', 'collar', 'collarBeam', 'beam']],
};

/** Prvky pod kurzorem seřazené tak, aby první byl ten, kterého se krok metody týká (stabilně). */
export function preferRoles(m: Model, ids: readonly Id[], method: BeamMethod, second: boolean): Id[] {
  const roles = PREFER[method]?.[second ? 1 : 0] ?? [];
  const rank = (id: Id) => {
    const el = m.elements[id];
    return el?.category === 'beam' && roles.includes(el.role) ? 0 : 1;
  };
  return ids
    .map((id, i) => ({ id, i, r: rank(id) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.id);
}

/** Kliknutý prvek a bod kliku v půdorysu. */
export interface PickedMember {
  readonly id: Id;
  readonly at: Vec2;
}

/** Příkaz metody ze dvou kliknutých prvků; null = prvky nejsou trámy. */
export function memberCommand(
  s: Session,
  method: BeamMethod,
  first: PickedMember,
  second: PickedMember,
): { name: string; params: Record<string, unknown> } | null {
  const m = s.model;
  const common = { typeId: beamTypeOfDefaults(s), status: s.options.newStatus };
  const ids = [first.id, second.id];
  if (method === 'trimmer')
    return { name: 'beam.trimmer', params: { rafterIds: ids, at: first.at, ...common } };
  if (method === 'collar')
    return { name: 'beam.collarPair', params: { rafterIds: ids, z: beamDefaults(s).startZ, ...common } };
  if (method !== 'brace') return null;
  const [post, purlin] = [m.elements[first.id], m.elements[second.id]];
  if (post?.category !== 'beam' || purlin?.category !== 'beam') return null;
  const d = { x: purlin.end.x - purlin.start.x, y: purlin.end.y - purlin.start.y };
  const at = second.at;
  const side = (at.x - post.start.x) * d.x + (at.y - post.start.y) * d.y >= 0 ? 1 : -1;
  const pd = beamPlaceDefaults(s);
  return {
    name: 'beam.brace',
    params: { postId: post.id, purlinId: purlin.id, side, angle: pd.braceAngle, arm: pd.braceArm, ...common },
  };
}
