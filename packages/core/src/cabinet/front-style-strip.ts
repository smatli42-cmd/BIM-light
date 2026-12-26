// Odebrání stylu čela všem čelům projektu (frontStyle.delete › detach): skříně i typy skříní dostanou hladká čela.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FrontNode } from './front-grid.ts';
import type { Cabinet, SpaceNode } from './types.ts';

function plain<N>(root: N, styleId: Id): N {
  const n = root as { kind?: string; styleId?: Id; children?: readonly unknown[] };
  if (n.children) return { ...n, children: n.children.map((x) => plain(x, styleId)) } as N;
  if (n.styleId !== styleId) return root;
  const { styleId: _s, ...rest } = n;
  return rest as N;
}

const body = <B extends Pick<Cabinet, 'spaces' | 'fronts'>>(b: B, id: Id): B => ({
  ...b,
  ...(b.spaces && { spaces: plain<SpaceNode>(b.spaces, id) }),
  ...(b.fronts && { fronts: plain<FrontNode>(b.fronts, id) }),
});

/** Model, kde styl nikdo nepoužívá; `users` = skříně a typy, které ho mají. */
export function withoutFrontStyle(m: Model, id: Id, users: readonly Id[]): Model {
  const cabinets = { ...m.cabinets };
  const cabinetTypes = { ...m.cabinetTypes };
  for (const u of users) {
    const [c, t] = [cabinets[u], cabinetTypes[u]];
    if (c) cabinets[u] = body(c, id);
    if (t) cabinetTypes[u] = { ...t, body: body(t.body, id) };
  }
  return { ...m, cabinets, cabinetTypes };
}
