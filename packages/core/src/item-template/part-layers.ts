// Vrstvy měkkého povrchu jako tělesa dílu (STAV-calouneni 4): pěna, podklad, potah, knoflíky a lem mají vlastní roli
// materiálu, ale patří k jednomu dílu šablony. Údaje pro výpis nese první těleso (pěna).
import { pointsBox } from '../mesh/index.ts';
import type { PartSolid } from './parts.ts';
import type { ShapeGeometry } from './shapes.ts';

/** Těleso dílu a jeho vrstvy; odečítaný díl a díl bez vrstev je jen jedno těleso. */
export function withLayers(main: PartSolid, g: ShapeGeometry): readonly PartSolid[] {
  const all = g.cushion;
  if (!all || main.cut) return [main];
  const [soft, ...rest] = all.solids;
  const { mesh: _mesh, ...base } = main;
  return [
    { ...main, cushion: all.info, ...(soft?.inside && { inside: true as const }) },
    ...rest.map((x): PartSolid => ({
      ...base,
      layer: true,
      role: x.role ?? main.role,
      name: x.name ? `${main.name} – ${x.name}` : main.name,
      ...pointsBox(x.mesh?.points ?? [...(x.piece?.a ?? []), ...(x.piece?.b ?? [])]),
      ...(x.mesh ? { mesh: x.mesh } : { pieces: x.piece ? [x.piece] : [] }),
      ...(x.inside && { inside: true as const }),
    })),
  ];
}

/** Kusy dílu (kopie a zrcadlení) jako celky: vrstvy měkkého povrchu patří ke své pěně a dají jeden kvádr. */
export function wholeSolids(solids: readonly PartSolid[], part: string): PartSolid[] {
  const own = solids.filter((s) => s.part === part);
  if (!own.some((s) => s.cushion)) return own;
  const out: PartSolid[] = [];
  for (const s of own) {
    const last = out.at(-1);
    if (s.cushion || !last) out.push(s);
    else {
      const [x, y, z] = [Math.min(last.x, s.x), Math.min(last.y, s.y), Math.min(last.z, s.z)];
      const [dx, dy, dz] = [
        Math.max(last.x + last.dx, s.x + s.dx) - x,
        Math.max(last.y + last.dy, s.y + s.dy) - y,
        Math.max(last.z + last.dz, s.z + s.dz) - z,
      ];
      out[out.length - 1] = { ...last, x, y, z, dx, dy, dz };
    }
  }
  return out;
}
