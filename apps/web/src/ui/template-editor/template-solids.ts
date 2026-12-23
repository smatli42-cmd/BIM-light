// Tělesa šablony pro 3D editoru: díly rovnou ze vzorců (bez kusu v projektu), barva podle materiálu skupiny. Kus má
// čelo vpředu (y roste dopředu), 3D scéna osu y dozadu – proto se tělesa překlopí.
import {
  partFaces,
  sizeMeasure,
  solidEdges,
  stairTriangles,
  type ItemSolid,
  type PartSolid,
  type PreviewCounter,
  type Vec3,
} from '@bim-light/core';
import type { CustomTemplate, TemplateEvaluation } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { meshPart } from '../../view3d/item-mesh.ts';
import { materialOpacity, type Solid } from '../../view3d/solids.ts';
import { FURNITURE_FALLBACK_COLOR as FALLBACK_COLOR } from '@bim-light/core';
import { cssVar } from '../../view3d/use-viewer.ts';
import { roleColor, roleMaterial } from './role-color.ts';

const flip = (p: Vec3): Vec3 => ({ x: p.x, y: -p.y, z: p.z });
const PLACE = { key: 'template-editor', point: flip, dir: flip, mirror: true } as const;
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

/** Díl ze sítě jako těleso předmětu (jen pro výpočet hran a siluety). */
const meshSolid = (x: PartSolid): ItemSolid[] =>
  x.mesh && !x.cut
    ? [
        {
          ...{ faces: [], key: '', boardId: x.part, materialId: null, clipped: false, role: x.role },
          mesh: { local: x.mesh, place: PLACE },
        },
      ]
    : [];

/** Ostatní díly pro výběr hran jako v projektu: `same` = týž materiál (jeden kus), `hiding` = neprůhledné. */
interface Around {
  readonly same: readonly PartSolid[];
  readonly hiding: readonly PartSolid[];
}

function shape(x: PartSolid, o: Around): { mesh: number[]; edges: number[] } | null {
  if (x.mesh) {
    return meshPart(meshSolid(x), {
      same: o.same.flatMap(meshSolid),
      hiding: o.hiding.flatMap(meshSolid),
    });
  }
  const faces = partFaces(x).map((f) => [...f].reverse().map(flip));
  const solid = { faces, key: x.part };
  return { mesh: stairTriangles(solid).flatMap(flat), edges: solidEdges([solid]) };
}

const DASH = 40;

/** Prázdná šablona: čárkovaný kvádr výchozích měr (maketa A5). */
function emptyBox(t: CustomTemplate, e: TemplateEvaluation): Solid {
  const size = (['x', 'y', 'z'] as const).map((axis) => Number(e.values[sizeMeasure(t, axis) ?? ''] ?? 400));
  const corner = (i: number) => size.map((v, k) => (i & (1 << k) ? v : 0) * (k === 1 ? -1 : 1));
  const edges: number[] = [];
  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 3; k++) {
      if (i & (1 << k)) continue;
      const [a, b] = [corner(i), corner(i | (1 << k))];
      const n = Math.max(1, Math.round((size[k] ?? 0) / DASH));
      const at = (u: number) => a.map((v, j) => v + (((b[j] ?? 0) - v) * u) / n);
      for (let d = 0; d < n; d += 2) edges.push(...at(d), ...at(Math.min(n, d + 1.2)));
    }
  return { elementId: '', materialId: null, color: FALLBACK_COLOR, opacity: 0, slabs: [], mesh: [], edges };
}

/** Tělesa dílů; výřez se ve 3D nekreslí, díl `bad` (chyba vzorce, nález zkoušky) je červený. */
export function templateSolids3d(
  s: Session,
  t: CustomTemplate,
  e: TemplateEvaluation,
  bad: string | null,
): Solid[] {
  if (!t.parts.length) return [emptyBox(t, e)];
  const material = (x: PartSolid) => roleMaterial(s.model, t, x.role);
  const kind = (x: PartSolid) => material(x)?.id ?? `role:${x.role}`;
  const shown = e.solids.filter((x) => !x.inside);
  return shown.flatMap((x) => {
    const others = shown.filter((o) => o !== x);
    const own = x.cut
      ? null
      : shape(x, {
          same: others.filter((o) => kind(o) === kind(x)),
          hiding: others.filter((o) => materialOpacity(material(o)) >= 1),
        });
    if (!own) return [];
    const mat = material(x);
    return [
      {
        elementId: x.part,
        materialId: mat?.id ?? null,
        color: x.part === bad ? cssVar('--danger') : roleColor(s.model, t, x.role),
        opacity: materialOpacity(mat),
        slabs: [],
        ...own,
      },
    ];
  });
}

/** Kus desky v náhledu: poloprůhledný, aby byl vidět i předmět pod ní. */
export const counterSolids = (c: PreviewCounter | null): Solid[] =>
  c
    ? [
        {
          ...{ elementId: '', materialId: null, color: cssVar('--muted'), opacity: 0.35 },
          slabs: [
            {
              ...{ z0: c.z0, z1: c.z1 },
              shape: c.polygons.map((p) =>
                [p.outer, ...p.holes].map((r) => r.map((q): [number, number] => [q.x, -q.y])),
              ),
            },
          ],
        },
      ]
    : [];
